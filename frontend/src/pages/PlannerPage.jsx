import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BrainCircuit, Send, CheckCircle2, Circle,
  Calendar, Users, TrendingUp, ArrowRight,
  MapPin, RefreshCw, Sparkles, Edit2, Check, X, Moon
} from "lucide-react";
import { getDestination } from "../api/destinations";
import { generatePlan, createGoal } from "../api/goals";
import { useAuth } from "../context/AuthContext";
import { Button, Card, PageHeader } from "../components/ui";
import { formatKSH } from "../utils";
import axios from "axios";

const COST_ITEMS = [
  { key: "cost_flights",       label: "Transport there",      hint: "Enter price per person — multiplied by no. of travellers"          },
  { key: "cost_return",        label: "Return transport",     hint: "Enter price per person — multiplied by no. of travellers"          },
  { key: "cost_accommodation", label: "Accommodation",        hint: "Enter price per night — multiplied by no. of nights"               },
  { key: "cost_meals",         label: "Meals & food",         hint: "Enter price per person per day — multiplied by travellers x nights" },
  { key: "cost_activities",    label: "Activities",           hint: "Enter total amount for all activities"                             },
  { key: "cost_shopping",      label: "Shopping & souvenirs", hint: "Enter total shopping budget for the trip"                          },
  { key: "cost_insurance",     label: "Travel insurance",     hint: "Enter price per person — multiplied by no. of travellers"          },
  { key: "cost_visa",          label: "Visa fees",            hint: "Enter price per person — multiplied by no. of travellers"          },
  { key: "cost_pocket_money",  label: "Pocket money",         hint: "Enter total pocket money for the entire trip"                      },
];

const SEASON_COLOR = {
  best_price:   { bg: "rgba(22,163,74,0.12)",  color: "#16a34a" },
  best_weather: { bg: "rgba(37,99,235,0.12)",  color: "#2563eb" },
  short_rains:  { bg: "rgba(217,119,6,0.12)",  color: "#d97706" },
  avoid:        { bg: "rgba(220,38,38,0.12)",  color: "#dc2626" },
};

export default function PlannerPage() {
  const { id: destId } = useParams();
  const { user }        = useAuth();
  const navigate        = useNavigate();
  const location        = useLocation();
  const queryClient     = useQueryClient();

  // ── Revising mode — check if coming from tracker ───────────────────────────
  const revisingGoalId = location.state?.revising_goal_id ?? null;
  const revisingState  = location.state ?? {};

  // ── Core state ─────────────────────────────────────────────────────────────
  const [selectedDest, setSelectedDest]     = useState(null);
  const [travellers, setTravellers]         = useState(revisingState.travellers ?? 2);
  const [nights, setNights]                 = useState(revisingState.nights ?? 5);
  const [travelDate, setTravelDate]         = useState(revisingState.target_date ?? "");
  const [frequency, setFrequency]           = useState(revisingState.save_frequency ?? "monthly");
  const [optedOut, setOptedOut]             = useState([]);
  const [originCity, setOriginCity]         = useState(user?.home_city ?? 'Nairobi');
  const [customPrices, setCustomPrices]     = useState(revisingState.cost_overrides ?? {});
  const [editingKey, setEditingKey]         = useState(null);
  const [editValue, setEditValue]           = useState("");

  // ── Plan state ─────────────────────────────────────────────────────────────
  const [savingOptions, setSavingOptions]   = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [plan, setPlan]                     = useState(null);

  // ── Chat state ─────────────────────────────────────────────────────────────
  const [chatMessages, setChatMessages]     = useState(() => {
    // Only restore chat if no specific destination in URL (discovery mode)
    if (!window.location.pathname.includes("/planner/")) {
      try {
        const saved = localStorage.getItem("planner_chat");
        return saved ? JSON.parse(saved) : [];
      } catch { return []; }
    }
    return [];
  });
  const [chatInput, setChatInput]           = useState("");
  const [chatLoading, setChatLoading]       = useState(false);
  const chatRef = useRef(null);

  // ── Fetch destination if id in URL ─────────────────────────────────────────
  const { data: destData } = useQuery({
    queryKey: ["destination", destId],
    queryFn: () => getDestination(destId),
    enabled: !!destId,
  });

  const pendingDestRef = useRef(null);

  // Clear everything when navigating to /app/planner (no destId in URL)
  useEffect(() => {
    if (!destId) {
      setSelectedDest(null);
      setPlan(null);
      setSavingOptions(null);
      setSelectedOption(null);
      setCustomPrices({});
      localStorage.removeItem("planner_chat");
      setChatMessages([{
        role: "ai",
        text: `Hi ${user?.first_name || "there"}! I am Sawa, your personal travel advisor.\n\nWhat kind of trip are you dreaming of? Beach, safari, city, or adventure?`,
      }]);
    }
  }, [destId]);

  useEffect(() => {
    if (destData?.data) {
      pendingDestRef.current = destData.data;
    }
  }, [destData?.data?.id]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [chatMessages]);

  // Save chat to localStorage whenever it changes
  useEffect(() => {
    if (chatMessages.length > 0) {
      try {
        // Only save last 50 messages to avoid storage limits
        const toSave = chatMessages.slice(-50).map(m => ({
          role: m.role,
          text: m.text,
          destinationSuggestions: m.destinationSuggestions || null,
        }));
        localStorage.setItem("planner_chat", JSON.stringify(toSave));
      } catch {}
    }
  }, [chatMessages]);

  useEffect(() => {
    // Only set generic greeting in discovery mode with no destination
    if (chatMessages.length === 0 && !selectedDest && !destId && !pendingDestRef.current) {
      setChatMessages([{
        role: "ai",
        text: `Hi ${user?.first_name || "there"}! I am Sawa, your personal travel advisor.\n\nWhat kind of trip are you dreaming of? Beach, safari, city, or adventure?`,
      }]);
    }
    // Handle revising mode
    if (chatMessages.length === 0 && revisingGoalId && selectedDest) {
      setChatMessages([{
        role: "ai",
        text: `You are revising your ${selectedDest.name} saving plan.\n\nAll your current costs, dates and travellers are pre-loaded. Adjust any items and generate new saving plans. When you accept it will update your existing goal.`,
      }]);
    }
  }, [selectedDest, revisingGoalId]);

  // ── Chat handler ───────────────────────────────────────────────────────────
  const handleChat = async (e) => {
    e?.preventDefault();
    const msgToSend = chatInput.trim();
    if (!msgToSend || chatLoading) return;
    setChatInput("");
    const newMessages = [...chatMessages, { role: "user", text: msgToSend }];
    setChatMessages(newMessages);
    setChatLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      const history = newMessages.map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }));
      const resp = await axios.post(
        "/api/v1/goals/ai-chat/",
        {
          message: msgToSend,
          history,
          context: {
            source: selectedDest ? "planner_focused" : "planner_discovery",
            user_city: user?.home_city || "Nairobi",
            selected_destination: selectedDest ? {
              name: selectedDest.name,
              country: selectedDest.country,
              city: selectedDest.city || "",
              trip_type: selectedDest.trip_type || "",
              best_season: selectedDest.best_season || "",
              description: selectedDest.description || "",
              ai_insight: selectedDest.ai_insight || "",
            } : null,
          },
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const reply = resp.data.reply;
      const matchedDestinations = resp.data.matched_destinations || [];
      setChatMessages((prev) => [...prev, { role: "ai", text: reply }]);
      if (!selectedDest && matchedDestinations.length > 0) {
        setTimeout(() => {
          setChatMessages((prev) => [...prev, {
            role: "ai",
            text: matchedDestinations.length === 1
              ? "I found this destination — click to load it:"
              : "Here are matching destinations — click one to build your plan:",
            destinationSuggestions: matchedDestinations,
          }]);
        }, 400);
      } else if (!selectedDest) {
        checkAndLoadDestination(reply);
      }
    } catch {
      setChatMessages((prev) => [...prev, { role: "ai", text: "Sorry, I had trouble connecting. Please try again." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const checkAndLoadDestination = async (reply) => {
    try {
      const token = localStorage.getItem("access_token");
      const resp = await axios.get("/api/v1/destinations/", { headers: { Authorization: `Bearer ${token}` } });
      const destinations = resp.data?.results ?? resp.data ?? [];
      const matched = destinations.find((d) => reply.toLowerCase().includes(d.name.toLowerCase()));
      if (matched) {
        setTimeout(() => {
          setChatMessages((prev) => [...prev, {
            role: "ai",
            text: `I found ${matched.name} in our system! Click below to build your saving plan:`,
            destinationSuggestions: [matched],
          }]);
        }, 600);
      }
    } catch {}
  };

  const loadDestination = async (dest) => {
    setSelectedDest(dest);
    setPlan(null);
    setSavingOptions(null);
    setSelectedOption(null);
    setCustomPrices({});
    localStorage.removeItem("planner_chat");

    // Show loading message first
    const loadingMsg = {
      role: "ai",
      text: `Thank you for choosing to plan your trip to ${dest.name}, ${dest.country} with us! Give me a moment while I gather information about this destination...`,
    };
    setChatMessages([loadingMsg]);

    // Fetch Wikipedia summary
    let wikiSummary = "";
    try {
      const wikiResp = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(dest.name)}`,
        { headers: { "User-Agent": "SaveToTravel/1.0" } }
      );
      if (wikiResp.ok) {
        const wikiData = await wikiResp.json();
        if (wikiData.extract) {
          // Take first 2 sentences
          const sentences = wikiData.extract.split(". ").slice(0, 2).join(". ");
          wikiSummary = sentences + ".";
        }
      }
    } catch {}

    const tripType = dest.trip_type ? `🗺️ Type: ${dest.trip_type} destination` : "";
    const bestSeason = dest.best_season ? `📅 Best time to visit: ${dest.best_season}` : "";
    const estimatedCost = dest.estimated_total_kes
      ? ` Estimated cost: ksh ${dest.estimated_total_kes.toLocaleString()} for 2 people`
      : "";
    const insight = dest.ai_insight ? `💡 Local tip: ${dest.ai_insight}` : "";

    const lines = [
      ` Welcome! You are planning a trip to ${dest.name}, ${dest.country}.`,
      "",
    ];

    if (wikiSummary) lines.push(wikiSummary, "");
    if (tripType) lines.push(tripType);
    if (bestSeason) lines.push(bestSeason);
    if (estimatedCost) lines.push(estimatedCost);
    if (insight) lines.push(insight);

    lines.push(
      "",
      "Fill in your trip details on the right and I will generate personalised saving plans for you. You can also ask me anything about this destination!"
    );

    setChatMessages([{ role: "ai", text: lines.filter(Boolean).join("\n") }]);
  };

  // Process pending destination from URL (after loadDestination is defined)
  useEffect(() => {
    if (pendingDestRef.current) {
      const dest = pendingDestRef.current;
      pendingDestRef.current = null;
      loadDestination(dest);
    }
  }, [pendingDestRef.current]);

  // ── Cost item helpers ──────────────────────────────────────────────────────
  const startEdit = (key, currentValue) => { setEditingKey(key); setEditValue(String(currentValue || "")); };
  const saveEdit  = (key) => {
    const val = parseInt(editValue);
    if (!isNaN(val) && val >= 0) { setCustomPrices((prev) => ({ ...prev, [key]: val })); setPlan(null); setSavingOptions(null); }
    setEditingKey(null); setEditValue("");
  };
  const resetPrice = (key) => { setCustomPrices((prev) => { const next = { ...prev }; delete next[key]; return next; }); setPlan(null); setSavingOptions(null); };
  const toggleItem = (key) => { setOptedOut((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]); setPlan(null); setSavingOptions(null); };

  // ── Generate saving options ────────────────────────────────────────────────
  const optionsMutation = useMutation({
    mutationFn: () => axios.post(
      "/api/v1/goals/saving-options/",
      {
        destination_id: Number(selectedDest.id),
        travellers,
        nights,
        travel_date: travelDate,
        save_frequency: "monthly",
        origin_city: originCity,
        opted_out_items: optedOut,
        cost_overrides: customPrices,
      },
      { headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` } }
    ),
    onSuccess: ({ data }) => {
      setSavingOptions(data);
      setPlan(null);
      setSelectedOption(null);
      setChatMessages((m) => [...m, {
        role: "ai",
        text: data.ai_commentary || `I have generated ${data.options?.length} saving plans for your ${selectedDest?.name} trip totalling ${formatKSH(data.total_ksh)}. Choose the plan that works best for you!`,
      }]);
    },
    onError: () => {
      setChatMessages((m) => [...m, { role: "ai", text: "Sorry, there was an error generating plans. Please try again." }]);
    },
  });

  // ── Accept plan ────────────────────────────────────────────────────────────
  const planMutation = useMutation({
    mutationFn: () => generatePlan({
      destination_id: Number(selectedDest.id),
      travellers,
      nights,
      travel_date: travelDate,
      save_frequency: selectedOption?.frequency || frequency,
      origin_city: originCity,
      opted_out_items: optedOut,
      cost_overrides: customPrices,
    }),
    onSuccess: ({ data }) => {
      setPlan(data);
      setChatMessages((m) => [...m, {
        role: "ai",
        text: data.ai_commentary || `Your ${selectedDest?.name} saving plan is ready! Total: ${formatKSH(data.total_ksh)}. Save ${formatKSH(data.schedule?.per_period_target)} ${selectedOption?.frequency || frequency} to get there.`,
      }]);
    },
    onError: () => {
      setChatMessages((m) => [...m, { role: "ai", text: "Sorry, there was an error. Please try again." }]);
    },
  });

  // ── Accept/Update goal ─────────────────────────────────────────────────────
  const acceptMutation = useMutation({
    mutationFn: () => {
      const goalData = {
        destination: Number(selectedDest.id),
        travellers,
        nights,
        target_date: travelDate,
        origin_city: originCity,
        save_frequency: selectedOption?.frequency || frequency,
        opted_out_items: optedOut,
        ...plan.cost_breakdown,
      };
      if (revisingGoalId) {
        // UPDATE existing goal
        return axios.patch(
          `/api/v1/goals/${revisingGoalId}/`,
          goalData,
          { headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` } }
        );
      }
      // CREATE new goal
      return createGoal(goalData);
    },
    onSuccess: (resp) => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      if (revisingGoalId) {
        const updated = resp.data;
        setChatMessages((m) => [...m, {
          role: "ai",
          text: `Your ${selectedDest?.name} plan has been updated successfully!\n\nNew saving target: ${formatKSH(updated?.per_period_target_ksh)} ${selectedOption?.frequency || frequency}.\n\nReturning to your tracker in a moment...`,
        }]);
        setTimeout(() => navigate("/app/tracker"), 2500);
      } else {
        navigate("/app/tracker");
      }
    },
    onError: () => {
      setChatMessages((m) => [...m, { role: "ai", text: "Sorry, there was an error saving your plan. Please try again." }]);
    },
  });

  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 1);
  const minDateStr = minDate.toISOString().split("T")[0];

  const QUICK_SUGGESTIONS = selectedDest
    ? [`Top attractions near ${selectedDest.name}`, "What should I pack?", "Best local foods", "How to get around"]
    : ["Beach trip under ksh 80,000", "Best safari for 2 people", "Family trip with kids", "Romantic getaway"];

  return (
    <div style={styles.page}>
      <PageHeader
        title={revisingGoalId ? "Revise Saving Plan" : "AI Travel Planner"}
        subtitle={
          revisingGoalId
            ? `Updating your ${selectedDest?.name || "existing"} goal`
            : selectedDest
            ? `Planning: ${selectedDest.name}, ${selectedDest.country}`
            : "Chat with Sawa AI to find your perfect destination"
        }
      />

      {/* Revising banner */}
      {revisingGoalId && (
        <div style={styles.revisingBanner}>
          <RefreshCw size={16} />
          <span>
            You are revising an existing goal. When you accept a new plan it will
            <strong> update your existing goal</strong> — recalculated from your remaining balance.
          </span>
          <button style={styles.backToTrackerBtn} onClick={() => navigate("/app/tracker")}>
            Cancel — back to tracker
          </button>
        </div>
      )}

      {revisingGoalId && (
        <div style={{ background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.2)", borderRadius: 12, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "#2563eb" }}>
          <RefreshCw size={16} />
          <span>You are revising an existing goal. When you accept the new plan it will <strong>update your existing goal</strong> and recalculate your saving targets.</span>
        </div>
      )}
      <div style={styles.layout}>

        {/* ── Left: Chat ── */}
        <div style={styles.leftCol}>
          {selectedDest?.best_months_detail?.length > 0 && (
            <Card style={{ padding: 14, marginBottom: 14 }}>
              <div style={styles.sectionLabel}>Best time to visit {selectedDest.name}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {selectedDest.best_months_detail.map((chip, i) => {
                  const c = SEASON_COLOR[chip.type] ?? SEASON_COLOR.best_price;
                  return <span key={i} style={{ padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: c.bg, color: c.color }}>{chip.month} · {chip.label}</span>;
                })}
              </div>
            </Card>
          )}

          <Card style={{ display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 420 }}>
            <div ref={chatRef} style={styles.chatBox}>
              {chatMessages.map((m, i) => (
                <div key={i}>
                  <div style={{ ...styles.bubble, ...(m.role === "user" ? styles.bubbleUser : styles.bubbleAI) }}>
                    {m.role === "ai" && <div style={styles.aiAvatar}><BrainCircuit size={12} color="#16a34a" /></div>}
                    <span style={{ whiteSpace: "pre-line" }}>{m.text}</span>
                  </div>
                  {m.destinationSuggestions && m.destinationSuggestions.length > 0 && (
                    <div style={{ marginLeft: 30, marginTop: 6, display: "flex", flexDirection: "column", gap: 8 }}>
                      {m.destinationSuggestions.map((dest) => (
                        <div key={dest.id} style={styles.destSuggestion}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                            {dest.photo_url && <img src={dest.photo_url} alt={dest.name} style={styles.destSuggestionPhoto} />}
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{dest.name}</div>
                              <div style={{ fontSize: 11, color: "#64748b" }}>{dest.country} · {formatKSH(dest.estimated_total_kes)} · {dest.best_season}</div>
                            </div>
                          </div>
                          <button style={styles.loadDestBtn} onClick={() => loadDestination(dest)}>Select →</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {chatLoading && (
                <div style={{ ...styles.bubble, ...styles.bubbleAI }}>
                  <div style={styles.aiAvatar}><BrainCircuit size={12} color="#16a34a" /></div>
                  <span style={{ color: "#94a3b8" }}>Sawa is thinking...</span>
                </div>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 12px 0" }}>
              <div style={styles.suggestions}>
                {QUICK_SUGGESTIONS.map((s) => <button key={s} style={styles.suggestion} onClick={() => setChatInput(s)}>{s}</button>)}
              </div>
              {chatMessages.length > 1 && (
                <button
                  style={{ fontSize: 11, color: "#94a3b8", background: "none", border: "none", cursor: "pointer", whiteSpace: "nowrap", padding: "4px 8px", fontFamily: "DM Sans, sans-serif" }}
                  onClick={() => {
                    setChatMessages([]);
                    localStorage.removeItem("planner_chat");
                  }}
                >
                  Clear chat
                </button>
              )}
            </div>
            <form onSubmit={handleChat} style={styles.chatInputWrap}>
              <input
                style={styles.chatInput}
                placeholder={selectedDest ? `Ask about ${selectedDest.name}...` : "Tell me what kind of trip you want..."}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={chatLoading}
              />
              <button type="submit" style={{ ...styles.chatSend, opacity: chatInput.trim() && !chatLoading ? 1 : 0.5 }} disabled={!chatInput.trim() || chatLoading}>
                <Send size={15} color="#fff" />
              </button>
            </form>
          </Card>
        </div>

        {/* ── Right: Plan builder ── */}
        <div style={styles.rightCol}>
          {!selectedDest && (
            <Card style={styles.emptyPlan}>
              <Sparkles size={36} style={{ color: "#16a34a", marginBottom: 16 }} />
              <h3 style={{ fontFamily: "Fraunces, serif", fontSize: 18, marginBottom: 8 }}>Start with the chat</h3>
              <p style={{ color: "#64748b", fontSize: 14, lineHeight: 1.6 }}>Tell Sawa AI what kind of trip you want. She will recommend the perfect destination.</p>
              <Button variant="secondary" style={{ marginTop: 20 }} onClick={() => navigate("/app/destinations")}>
                <MapPin size={14} /> Browse destinations
              </Button>
            </Card>
          )}

          {selectedDest && (
            <>
              {/* Destination header */}
              <Card style={{ padding: 16, marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {selectedDest.photo_url && <img src={selectedDest.photo_url} alt={selectedDest.name} style={styles.destPhoto} />}
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontFamily: "Fraunces, serif", fontSize: 16, fontWeight: 600 }}>{selectedDest.name}</h3>
                    <div style={{ fontSize: 12, color: "#64748b" }}><MapPin size={11} style={{ marginRight: 3 }} />{selectedDest.country}</div>
                    {revisingGoalId && (
                      <div style={{ fontSize: 11, color: "#2563eb", marginTop: 3, fontWeight: 600 }}>✏️ Revising existing goal</div>
                    )}
                  </div>
                  {!revisingGoalId && (
                    <button style={styles.changeDest} onClick={() => { setSelectedDest(null); setPlan(null); setSavingOptions(null); setSelectedOption(null); setCustomPrices({}); setChatMessages([]); }}>
                      <RefreshCw size={13} /> Change
                    </button>
                  )}
                </div>
              </Card>

              {/* Trip details */}
              <Card style={{ padding: 18, marginBottom: 14 }}>
                <div style={styles.sectionLabel}>Trip details {revisingGoalId && <span style={{ color: "#2563eb", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>— edit to revise</span>}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
                  <div>
                    <label style={styles.fieldLabel}><Users size={12} style={{ marginRight: 4 }} />Number of travellers</label>
                    <input type="number" min={1} max={20} value={travellers}
                      onChange={(e) => { setTravellers(Number(e.target.value)); setPlan(null); setSavingOptions(null); }}
                      style={styles.formInput} />
                    <div style={styles.fieldHint}>Affects transport, accommodation, meals</div>
                  </div>
                  <div>
                    <label style={styles.fieldLabel}><Moon size={12} style={{ marginRight: 4 }} />Number of nights</label>
                    <input type="number" min={1} max={30} value={nights}
                      onChange={(e) => { setNights(Number(e.target.value)); setPlan(null); setSavingOptions(null); }}
                      style={styles.formInput} />
                    <div style={styles.fieldHint}>Affects accommodation and meals</div>
                  </div>
                  <div>
                    <label style={styles.fieldLabel}><Calendar size={12} style={{ marginRight: 4 }} />Travel date</label>
                    <input type="date" min={minDateStr} value={travelDate}
                      onChange={(e) => { setTravelDate(e.target.value); setPlan(null); setSavingOptions(null); }}
                      style={styles.formInput} />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}><TrendingUp size={12} style={{ marginRight: 4 }} />Preferred frequency</label>
                    <select value={frequency} onChange={(e) => { setFrequency(e.target.value); setPlan(null); }} style={styles.formInput}>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={styles.fieldLabel}>
                      <MapPin size={12} style={{ marginRight: 4 }} />
                      Travelling from (origin city)
                    </label>
                    <select
                      value={originCity}
                      onChange={(e) => { setOriginCity(e.target.value); setPlan(null); setSavingOptions(null); }}
                      style={styles.formInput}
                    >
                      <option value="Nairobi">Nairobi</option>
                      <option value="Mombasa">Mombasa</option>
                      <option value="Kisumu">Kisumu</option>
                      <option value="Nakuru">Nakuru</option>
                      <option value="Eldoret">Eldoret</option>
                      <option value="Meru">Meru</option>
                      <option value="Thika">Thika</option>
                      <option value="Nyeri">Nyeri</option>
                      <option value="Dar es Salaam">Dar es Salaam</option>
                      <option value="Kampala">Kampala</option>
                      <option value="Kigali">Kigali</option>
                      <option value="Addis Ababa">Addis Ababa</option>
                      <option value="Other">Other city</option>
                    </select>
                    <div style={styles.fieldHint}>Used to calculate transport costs from your location</div>
                  </div>
                <div style={styles.tripSummary}>
                  <span> {travellers} {travellers === 1 ? "person" : "people"}</span>
                  <span> {nights} nights</span>
                  {travelDate && <span>✈️ {new Date(travelDate).toLocaleDateString("en-KE", { month: "short", year: "numeric" })}</span>}
                  <span> From {originCity}</span>
                </div>
              </Card>

              {/* Cost items */}
              <Card style={{ padding: 18, marginBottom: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={styles.sectionLabel}>
                    Cost items {revisingGoalId && <span style={{ color: "#2563eb", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>— pre-loaded from your goal</span>}
                  </div>
                  <span style={{ fontSize: 11, color: "#94a3b8" }}>Click ✏️ to set your own price</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {COST_ITEMS.map((item) => {
                    const on = !optedOut.includes(item.key);
                    const isEditing = editingKey === item.key;
                    const hasCustom = item.key in customPrices;
                    const displayPrice = plan?.cost_breakdown?.[item.key] ?? savingOptions?.cost_breakdown?.[item.key];
                    return (
                      <div key={item.key} style={{ ...styles.costRow, opacity: on ? 1 : 0.45 }}>
                        <span style={{ flexShrink: 0, cursor: "pointer" }} onClick={() => toggleItem(item.key)}>
                          {on ? <CheckCircle2 size={16} color="#16a34a" /> : <Circle size={16} color="#94a3b8" />}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{item.label}</div>
                          <div style={{ fontSize: 11, color: "#94a3b8" }}>{item.hint}</div>
                        </div>
                        {on && (
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                            {isEditing ? (
                              <>
                                <input type="number" value={editValue} onChange={(e) => setEditValue(e.target.value)} style={styles.priceInput} autoFocus placeholder="ksh total"
                                  onKeyDown={(e) => { if (e.key === "Enter") saveEdit(item.key); if (e.key === "Escape") setEditingKey(null); }} />
                                <button style={styles.iconBtn} onClick={() => saveEdit(item.key)}><Check size={13} color="#16a34a" /></button>
                                <button style={styles.iconBtn} onClick={() => setEditingKey(null)}><X size={13} color="#dc2626" /></button>
                              </>
                            ) : (
                              <>
                                <div style={{ textAlign: "right" }}>
                                  {displayPrice != null ? (
                                    <div style={{ fontSize: 12, fontWeight: 600, color: hasCustom ? "#2563eb" : "#64748b" }}>{formatKSH(displayPrice)}</div>
                                  ) : hasCustom ? (
                                    <div style={{ fontSize: 12, fontWeight: 600, color: "#2563eb" }}>{formatKSH(customPrices[item.key])}</div>
                                  ) : (
                                    <div style={{ fontSize: 11, color: "#94a3b8" }}>AI estimated</div>
                                  )}
                                  {hasCustom && <button style={{ fontSize: 10, color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }} onClick={() => resetPrice(item.key)}>Reset to AI</button>}
                                </div>
                                <button style={{ ...styles.iconBtn, background: hasCustom ? "rgba(37,99,235,0.1)" : "#f0f4f8" }} onClick={() => startEdit(item.key, customPrices[item.key] || displayPrice || "")} title="Set your own price">
                                  <Edit2 size={12} color={hasCustom ? "#2563eb" : "#64748b"} />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                        {!on && <span style={{ fontSize: 11, color: "#94a3b8", fontStyle: "italic" }}>cover separately</span>}
                      </div>
                    );
                  })}
                </div>
                {Object.keys(customPrices).length > 0 && (
                  <div style={{ marginTop: 10, padding: "8px 10px", background: "rgba(37,99,235,0.06)", borderRadius: 8, fontSize: 12, color: "#2563eb" }}>
                    ✏️ {Object.keys(customPrices).length} item(s) using your custom prices
                    <button style={{ marginLeft: 8, color: "#94a3b8", background: "none", border: "none", cursor: "pointer", fontSize: 11 }} onClick={() => { setCustomPrices({}); setPlan(null); setSavingOptions(null); }}>Reset all</button>
                  </div>
                )}
              </Card>

              {/* Step 1 — Generate options */}
              {!savingOptions && !plan && (
                <Button onClick={() => optionsMutation.mutate()} loading={optionsMutation.isPending}
                  disabled={!travelDate} style={{ width: "100%", marginBottom: 14 }} size="lg">
                  <BrainCircuit size={16} />
                  {optionsMutation.isPending
                    ? "AI is generating your plans..."
                    : revisingGoalId
                    ? "Generate revised saving plans"
                    : "Generate saving plans"}
                </Button>
              )}

              {/* Step 2 — Show saving options */}
              {savingOptions && !plan && (
                <Card style={{ padding: 18, marginBottom: 14 }}>
                  <div style={styles.sectionLabel}>
                    {revisingGoalId ? "Choose your revised plan" : "Choose your saving plan"} — Total: {formatKSH(savingOptions.total_ksh)}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                    {savingOptions.options?.map((opt) => (
                      <div
                        key={opt.id}
                        style={{
                          padding: "14px 16px",
                          borderRadius: 14,
                          border: `2px solid ${selectedOption?.id === opt.id ? opt.color || "#16a34a" : "#e2e8f0"}`,
                          background: selectedOption?.id === opt.id ? `${opt.color || "#16a34a"}10` : "#fff",
                          cursor: "pointer",
                          transition: "all 0.15s",
                          position: "relative",
                        }}
                        onClick={() => setSelectedOption(opt)}
                      >
                        {opt.recommended && (
                          <span style={{ position: "absolute", top: -10, right: 12, background: opt.color || "#2563eb", color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 10px", borderRadius: 10 }}>
                            RECOMMENDED
                          </span>
                        )}
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                          <span style={{ fontSize: 22, flexShrink: 0 }}>{opt.emoji}</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                              <span style={{ fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: 15, color: "#0f172a" }}>{opt.label}</span>
                              <span style={{ fontWeight: 700, fontSize: 16, color: opt.color || "#16a34a" }}>
                                {formatKSH(opt.per_period)}
                                <span style={{ fontSize: 11, color: "#64748b", fontWeight: 400 }}>
                                  /{opt.frequency === "daily" ? "day" : opt.frequency === "weekly" ? "week" : "month"}
                                </span>
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>{opt.description}</div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                              <span style={{ fontSize: 11, color: "#94a3b8" }}>📅 {opt.timeline_label}</span>
                              {opt.tip && <span style={{ fontSize: 11, color: "#94a3b8" }}>💡 {opt.tip}</span>}
                            </div>
                          </div>
                          <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${selectedOption?.id === opt.id ? opt.color || "#16a34a" : "#e2e8f0"}`, background: selectedOption?.id === opt.id ? opt.color || "#16a34a" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 }}>
                            {selectedOption?.id === opt.id && <span style={{ color: "#fff", fontSize: 12 }}>✓</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                    <Button variant="secondary" size="sm" onClick={() => { setSavingOptions(null); setSelectedOption(null); }}>
                      Recalculate
                    </Button>
                    <Button
                      size="sm"
                      style={{ flex: 1 }}
                      disabled={!selectedOption}
                      loading={planMutation.isPending}
                      onClick={() => planMutation.mutate()}
                    >
                      <CheckCircle2 size={14} />
                      {selectedOption ? `Accept — ${selectedOption.label}` : "Select a plan above"}
                    </Button>
                  </div>
                </Card>
              )}

              {/* Step 3 — Plan summary */}
              {plan && (
                <Card style={{ padding: 18 }}>
                  <div style={styles.sectionLabel}>
                    {revisingGoalId ? "Revised plan" : "Your saving plan"} — {selectedOption?.label}
                  </div>
                  <div style={styles.planSummary}>
                    <div style={styles.planStat}>
                      <div style={styles.planStatVal}>{formatKSH(plan.total_ksh)}</div>
                      <div style={styles.planStatLabel}>Total goal</div>
                    </div>
                    <div style={styles.planDivider} />
                    <div style={styles.planStat}>
                      <div style={{ ...styles.planStatVal, color: "#16a34a" }}>{formatKSH(plan.schedule?.per_period_target)}</div>
                      <div style={styles.planStatLabel}>Per {selectedOption?.frequency || frequency}</div>
                    </div>
                    <div style={styles.planDivider} />
                    <div style={styles.planStat}>
                      <div style={styles.planStatVal}>{plan.schedule?.months_remaining ?? "—"}</div>
                      <div style={styles.planStatLabel}>Months</div>
                    </div>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    {COST_ITEMS.map((item) => {
                      const val = plan.cost_breakdown?.[item.key];
                      const active = !optedOut.includes(item.key);
                      const isCustom = item.key in customPrices;
                      return (
                        <div key={item.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid #f0f4f8", fontSize: 13, opacity: active ? 1 : 0.4, textDecoration: active ? "none" : "line-through" }}>
                          <span>{item.label}</span>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontWeight: 600 }}>{formatKSH(val)}</span>
                            {isCustom && active && <span style={{ fontSize: 10, background: "rgba(37,99,235,0.1)", color: "#2563eb", padding: "1px 6px", borderRadius: 4 }}>custom</span>}
                          </div>
                        </div>
                      );
                    })}
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", fontWeight: 700 }}>
                      <span>Total for {travellers} {travellers === 1 ? "person" : "people"}, {nights} nights</span>
                      <span style={{ color: "#16a34a" }}>{formatKSH(plan.total_ksh)}</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                    <Button variant="secondary" size="sm" onClick={() => { setPlan(null); setSavingOptions(null); setSelectedOption(null); }}>
                      Change plan
                    </Button>
                    <Button size="sm" style={{ flex: 1 }} loading={acceptMutation.isPending} onClick={() => acceptMutation.mutate()}>
                      <CheckCircle2 size={14} />
                      {revisingGoalId ? "Update existing goal" : "Accept & start saving"}
                      <ArrowRight size={14} />
                    </Button>
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page:          { padding: "28px 32px", maxWidth: 1100, margin: "0 auto" },
  layout:        { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, alignItems: "start" },
  leftCol:       { display: "flex", flexDirection: "column", gap: 14 },
  rightCol:      { display: "flex", flexDirection: "column", gap: 0 },
  revisingBanner:{ display: "flex", alignItems: "center", gap: 10, background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.2)", borderRadius: 12, padding: "12px 16px", marginBottom: 16, fontSize: 13, color: "#2563eb" },
  backToTrackerBtn: { marginLeft: "auto", padding: "6px 14px", borderRadius: 8, border: "1px solid rgba(37,99,235,0.3)", background: "transparent", color: "#2563eb", fontSize: 12, cursor: "pointer", fontFamily: "DM Sans, sans-serif", whiteSpace: "nowrap" },
  sectionLabel:  { fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" },
  chatBox:       { flex: 1, maxHeight: 320, overflowY: "auto", padding: "14px 14px 0", display: "flex", flexDirection: "column", gap: 10 },
  bubble:        { display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, lineHeight: 1.55, maxWidth: "88%" },
  bubbleAI:      { alignSelf: "flex-start" },
  bubbleUser:    { alignSelf: "flex-end", flexDirection: "row-reverse", color: "#16a34a", fontWeight: 500 },
  aiAvatar:      { width: 22, height: 22, borderRadius: 6, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 },
  destSuggestion:      { background: "#f0f9f4", border: "1px solid #bbf7d0", borderRadius: 12, padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  destSuggestionPhoto: { width: 44, height: 44, borderRadius: 8, objectFit: "cover", flexShrink: 0 },
  loadDestBtn:   { padding: "6px 14px", borderRadius: 8, border: "none", background: "#16a34a", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "DM Sans, sans-serif", flexShrink: 0 },
  suggestions:   { padding: "8px 12px", display: "flex", flexWrap: "wrap", gap: 6 },
  suggestion:    { padding: "5px 12px", borderRadius: 20, border: "1px solid #e2e8f0", background: "#fff", fontSize: 12, color: "#16a34a", cursor: "pointer", fontFamily: "DM Sans, sans-serif" },
  chatInputWrap: { display: "flex", gap: 8, padding: "10px 12px", borderTop: "1px solid #f0f4f8" },
  chatInput:     { flex: 1, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 12px", color: "#0f172a", fontFamily: "DM Sans, sans-serif", fontSize: 13, outline: "none" },
  chatSend:      { width: 34, height: 34, borderRadius: 8, border: "none", background: "#16a34a", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  emptyPlan:     { padding: 32, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" },
  destPhoto:     { width: 52, height: 52, borderRadius: 10, objectFit: "cover", flexShrink: 0 },
  changeDest:    { display: "flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 8, border: "1px solid #e2e8f0", background: "transparent", fontSize: 12, cursor: "pointer", color: "#64748b", fontFamily: "DM Sans, sans-serif" },
  fieldLabel:    { display: "flex", alignItems: "center", fontSize: 12, color: "#64748b", marginBottom: 5, fontWeight: 600 },
  fieldHint:     { fontSize: 11, color: "#94a3b8", marginTop: 4 },
  formInput:     { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#0f172a", fontFamily: "DM Sans, sans-serif", fontSize: 13, outline: "none" },
  tripSummary:   { display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12, padding: "10px 12px", background: "rgba(22,163,74,0.06)", borderRadius: 10, fontSize: 12, color: "#16a34a", fontWeight: 600 },
  costRow:       { display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 8, background: "#f8fafc" },
  priceInput:    { width: 110, padding: "5px 8px", borderRadius: 6, border: "1px solid #2563eb", background: "#fff", color: "#0f172a", fontFamily: "DM Sans, sans-serif", fontSize: 12, outline: "none" },
  iconBtn:       { width: 26, height: 26, borderRadius: 6, border: "none", background: "#f0f4f8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  planSummary:   { display: "flex", gap: 12, marginTop: 12 },
  planStat:      { flex: 1, textAlign: "center" },
  planStatVal:   { fontSize: 16, fontWeight: 700, fontFamily: "Fraunces, serif" },
  planStatLabel: { fontSize: 11, color: "#64748b", marginTop: 2 },
  planDivider:   { width: 1, background: "#e2e8f0", alignSelf: "stretch" },
};









