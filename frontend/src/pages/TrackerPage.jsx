import axios from "axios";

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PiggyBank, Plus, Target, Calendar, TrendingUp,
  Edit2, Trash2, Check, X, ChevronRight,
  MapPin, Clock, Users, DollarSign, RefreshCw,
  CheckCircle2, AlertTriangle
} from "lucide-react";
import { getGoals, logContribution, updateGoal } from "../api/goals";
import { useAuth } from "../context/AuthContext";
import { Button, Card, PageHeader, EmptyState } from "../components/ui";
import { formatKSH, timeAgo, clampProgress } from "../utils";

const PAYMENT_METHODS = [
  { label: "M-Pesa",        value: "mpesa"          },
  { label: "Bank Transfer", value: "bank"           },
  { label: "Cash",          value: "cash"           },
  { label: "Standing Order",value: "standing_order" },
];
const MPESA_METHOD = "M-Pesa";

const COST_LABELS = {
  cost_flights:       "Transport there",
  cost_return:        "Return transport",
  cost_accommodation: "Accommodation",
  cost_meals:         "Meals & food",
  cost_activities:    "Activities",
  cost_shopping:      "Shopping & souvenirs",
  cost_insurance:     "Travel insurance",
  cost_visa:          "Visa fees",
  cost_pocket_money:  "Pocket money",
};

export default function TrackerPage() {
  const navigate    = useNavigate();
  const { user }    = useAuth();
  const qc          = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["goals"],
    queryFn: getGoals,
    select: (res) => res.data?.results ?? res.data ?? [],
  });

  const goals = data ?? [];

  if (isLoading) return (
    <div style={styles.page}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {[1,2].map(i => <div key={i} style={{ height: 120, background: "#f0f4f8", borderRadius: 16 }} />)}
      </div>
    </div>
  );

  if (goals.length === 0) return (
    <div style={styles.page}>
      <PageHeader title="Savings Tracker" subtitle="Track your travel savings goals" />
      <Card style={{ padding: 48, textAlign: "center" }}>
        <PiggyBank size={48} style={{ color: "#94a3b8", marginBottom: 16 }} />
        <h3 style={{ fontFamily: "Fraunces, serif", fontSize: 20, marginBottom: 8 }}>No goals yet</h3>
        <p style={{ color: "#64748b", fontSize: 14, marginBottom: 24 }}>
          Create a saving goal in the AI Planner to start tracking your progress.
        </p>
        <Button onClick={() => navigate("/app/planner")}>
          <Plus size={16} /> Plan my first trip
        </Button>
      </Card>
    </div>
  );

  const tabs = ["Overview", ...goals.map(g => g.destination_detail?.name ?? `Goal ${g.id}`)];
  const totalSaved     = goals.reduce((s, g) => s + (g.amount_saved || 0), 0);
  const totalGoal      = goals.reduce((s, g) => s + (g.total_goal_ksh || 0), 0);
  const totalRemaining = goals.reduce((s, g) => s + (g.amount_remaining || 0), 0);
  const nearestGoal    = goals.reduce((a, b) => (a.days_remaining < b.days_remaining ? a : b), goals[0]);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Savings Tracker</h1>
          <p style={styles.subtitle}>{goals.length} active {goals.length === 1 ? "goal" : "goals"}</p>
        </div>
        <Button onClick={() => navigate("/app/planner")} variant="secondary">
          <Plus size={16} /> Add goal
        </Button>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        {tabs.map((tab, i) => (
          <button
            key={i}
            style={{ ...styles.tab, ...(activeTab === i ? styles.tabActive : {}) }}
            onClick={() => setActiveTab(i)}
          >
            {i > 0 && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block", marginRight: 6 }} />}
            {tab}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {activeTab === 0 && (
        <div>
          {/* Stats row */}
          <div style={styles.statsGrid}>
            <StatCard label="Total saved" value={formatKSH(totalSaved)} color="#16a34a" />
            <StatCard label="Total goal" value={formatKSH(totalGoal)} />
            <StatCard label="Remaining" value={formatKSH(totalRemaining)} color="#d97706" />
            <StatCard label="Next trip in" value={nearestGoal?.days_remaining ? `${nearestGoal.days_remaining} days` : "—"} color="#2563eb" />
          </div>

          {/* Progress by goal */}
          <Card style={{ padding: 24, marginBottom: 16 }}>
            <div style={styles.sectionLabel}>Progress by goal</div>
            {goals.map((g) => (
              <div key={g.id} style={{ marginTop: 16, cursor: "pointer" }} onClick={() => setActiveTab(goals.indexOf(g) + 1)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {g.destination_detail?.photo_url && (
                      <img src={g.destination_detail.photo_url} alt={g.destination_detail.name} style={{ width: 32, height: 32, borderRadius: 8, objectFit: "cover" }} />
                    )}
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>
                        {g.destination_detail?.name ?? "Trip goal"} {g.travellers > 1 ? `(${g.travellers} people)` : ""}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>{g.destination_detail?.country}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#16a34a" }}>{Math.round(g.progress_percent || 0)}%</span>
                    <div style={{ fontSize: 11, color: "#64748b" }}>{formatKSH(g.amount_saved)} / {formatKSH(g.total_goal_ksh)}</div>
                  </div>
                </div>
                <div style={{ height: 8, background: "#f0f4f8", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${clampProgress(g.progress_percent)}%`, background: "linear-gradient(90deg, #16a34a, #4ade80)", borderRadius: 4, transition: "width 0.5s" }} />
                </div>
              </div>
            ))}
          </Card>

          {/* Goal mini cards */}
          <div style={styles.goalGrid}>
            {goals.map((g) => (
              <GoalMiniCard key={g.id} goal={g} onClick={() => setActiveTab(goals.indexOf(g) + 1)} />
            ))}
            <div style={styles.addCard} onClick={() => navigate("/app/planner")}>
              <Plus size={20} style={{ color: "#94a3b8" }} />
              <span style={{ fontSize: 13, color: "#94a3b8" }}>Add new goal</span>
            </div>
          </div>
        </div>
      )}

      {/* Individual goal tab */}
      {activeTab > 0 && goals[activeTab - 1] && (
        <GoalDetail
          goal={goals[activeTab - 1]}
          user={user}
          onRevise={() => navigate(
            `/app/planner/${goals[activeTab - 1].destination_detail?.id}`,
            {
              state: {
                revising_goal_id: goals[activeTab - 1].id,
                travellers: goals[activeTab - 1].travellers,
                nights: goals[activeTab - 1].nights,
                target_date: goals[activeTab - 1].target_date,
                save_frequency: goals[activeTab - 1].save_frequency,
                cost_overrides: {
                  cost_flights:       goals[activeTab - 1].cost_flights,
                  cost_return:        goals[activeTab - 1].cost_return,
                  cost_accommodation: goals[activeTab - 1].cost_accommodation,
                  cost_meals:         goals[activeTab - 1].cost_meals,
                  cost_activities:    goals[activeTab - 1].cost_activities,
                  cost_shopping:      goals[activeTab - 1].cost_shopping,
                  cost_insurance:     goals[activeTab - 1].cost_insurance,
                  cost_visa:          goals[activeTab - 1].cost_visa,
                  cost_pocket_money:  goals[activeTab - 1].cost_pocket_money,
                }
              }
            }
          )}
          onDeleted={() => { setActiveTab(0); qc.invalidateQueries({ queryKey: ["goals"] }); }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <Card style={{ padding: 20, textAlign: "center" }}>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700, color: color || "#0f172a" }}>{value}</div>
      <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{label}</div>
    </Card>
  );
}

function GoalMiniCard({ goal: g, onClick }) {
  const dest = g.destination_detail;
  return (
    <Card style={{ padding: 16, cursor: "pointer", transition: "transform 0.15s" }} hover onClick={onClick}>
      {dest?.photo_url && (
        <img src={dest.photo_url} alt={dest.name} style={{ width: "100%", height: 80, objectFit: "cover", borderRadius: 10, marginBottom: 10 }} />
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 14, fontWeight: 600, flex: 1 }}>{dest?.name ?? "Trip goal"}</div>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#16a34a", background: "rgba(22,163,74,0.1)", padding: "2px 8px", borderRadius: 8 }}>
          {Math.round(g.progress_percent || 0)}%
        </span>
      </div>
      <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>{dest?.country} · {g.target_date}</div>
      <div style={{ height: 4, background: "#f0f4f8", borderRadius: 2, overflow: "hidden", marginBottom: 8 }}>
        <div style={{ height: "100%", width: `${clampProgress(g.progress_percent)}%`, background: "#16a34a", borderRadius: 2 }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span style={{ color: "#64748b" }}>{g.days_remaining} days left</span>
        <span style={{ color: "#16a34a", fontWeight: 700 }}>{formatKSH(g.per_period_target_ksh)}/{g.save_frequency?.slice(0, 2)}</span>
      </div>
    </Card>
  );
}

function GoalDetail({ goal: g, onRevise, onDeleted, user }) {
  const qc = useQueryClient();
  const dest = g.destination_detail;

  // ── State ─────────────────────────────────────────────────────────────────
  const [showLog, setShowLog]           = useState(false);
  const [showEdit, setShowEdit]         = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showContribs, setShowContribs] = useState(false);
  const [logAmount, setLogAmount] = useState(String(g.per_period_target_ksh || ""));
  const [logMethod, setLogMethod] = useState("mpesa");
  const [logDate, setLogDate]           = useState(new Date().toISOString().split("T")[0]);
  const [logNotes, setLogNotes]         = useState("");
  const [editDate, setEditDate]         = useState(g.target_date || "");
  const [editFreq, setEditFreq]         = useState(g.save_frequency || "monthly");

  // ── Mutations ─────────────────────────────────────────────────────────────
  const [mpesaPhone, setMpesaPhone]     = useState(user?.phone_number || "");
  const [mpesaLoading, setMpesaLoading] = useState(false);
  const [mpesaSent, setMpesaSent]       = useState(false);
  const [logSuccess, setLogSuccess]     = useState("");
  const [polling, setPolling]           = useState(false);
  const [pollCount, setPollCount]       = useState(0);

  const logMutation = useMutation({
    mutationFn: () => logContribution(g.id, {
      amount: Number(logAmount),
      method: logMethod,
      date: logDate,
      notes: logNotes,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      setLogSuccess(`ksh ${Number(logAmount).toLocaleString()} logged successfully! A receipt has been sent to your email.`);
      setTimeout(() => {
        setShowLog(false);
        setLogAmount(""); setLogNotes(""); setLogSuccess("");
      }, 3000);
    },
  });

  const handleMpesaSTK = async () => {
    if (!mpesaPhone || !logAmount) return;
    setMpesaLoading(true);
    setMpesaSent(false);
    setPolling(false);
    setPollCount(0);
    try {
      const token = localStorage.getItem("access_token");

      // Send STK push
      await axios.post(
        `/api/v1/goals/${g.id}/mpesa/stk/`,
        { amount: Number(logAmount), phone: mpesaPhone },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMpesaSent(true);
      setPolling(true);

      // Poll for payment confirmation every 5 seconds for up to 60 seconds
      const savedBefore = g.amount_saved;
      let attempts = 0;
      const maxAttempts = 12;

      const pollInterval = setInterval(async () => {
        attempts++;
        setPollCount(attempts);
        try {
          const goalResp = await axios.get(
            `/api/v1/goals/${g.id}/`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const updatedSaved = goalResp.data.amount_saved;

          if (updatedSaved > savedBefore) {
            // Payment confirmed by callback!
            clearInterval(pollInterval);
            setPolling(false);
            qc.invalidateQueries({ queryKey: ["goals"] });
            setLogSuccess(`✅ ksh ${Number(logAmount).toLocaleString()} M-Pesa payment confirmed! Receipt sent to your email.`);
            setTimeout(() => {
              setShowLog(false);
              setLogAmount("");
              setLogNotes("");
              setMpesaSent(false);
              setLogSuccess("");
              setPollCount(0);
            }, 3500);
          } else if (attempts >= maxAttempts) {
            // Timeout — ask user to check
            clearInterval(pollInterval);
            setPolling(false);
            setLogSuccess("⏳ Payment not confirmed yet. If you paid successfully, it will reflect shortly. You can close this.");
          }
        } catch {}
      }, 5000);

    } catch (err) {
      alert(err.response?.data?.detail || "M-Pesa request failed. Please try again.");
    } finally {
      setMpesaLoading(false);
    }
  };

  const editMutation = useMutation({
    mutationFn: () => updateGoal(g.id, {
      target_date: editDate,
      save_frequency: editFreq,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      setShowEdit(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => updateGoal(g.id, { status: "cancelled" }),
    onSuccess: () => { onDeleted(); },
  });

  const progress = clampProgress(g.progress_percent);

  return (
    <div>
      {/* Destination hero */}
      <Card style={{ overflow: "hidden", marginBottom: 16 }}>
        {dest?.photo_url ? (
          <div style={{ position: "relative", height: 160 }}>
            <img src={dest.photo_url} alt={dest.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.7), transparent)" }} />
            <div style={{ position: "absolute", bottom: 16, left: 16, color: "#fff" }}>
              <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700 }}>{dest?.name}</h2>
              <div style={{ fontSize: 13, opacity: 0.85 }}><MapPin size={12} style={{ marginRight: 4 }} />{dest?.country}</div>
            </div>
          </div>
        ) : (
          <div style={{ padding: "20px 24px", background: "linear-gradient(135deg, #1e293b, #0f172a)" }}>
            <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 20, fontWeight: 700, color: "#fff" }}>{dest?.name ?? "Trip goal"}</h2>
            <div style={{ fontSize: 13, color: "#94a3b8" }}>{dest?.country}</div>
          </div>
        )}

        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 0, borderTop: "1px solid #f0f4f8" }}>
          {[
            { label: "Total goal", value: formatKSH(g.total_goal_ksh), color: "#0f172a" },
            { label: "Saved so far", value: formatKSH(g.amount_saved), color: "#16a34a" },
            { label: "Remaining", value: formatKSH(g.amount_remaining), color: "#d97706" },
          ].map((s, i) => (
            <div key={i} style={{ padding: "14px 16px", textAlign: "center", borderRight: i < 2 ? "1px solid #f0f4f8" : "none" }}>
              <div style={{ fontFamily: "Fraunces, serif", fontSize: 16, fontWeight: 700, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Progress */}
      <Card style={{ padding: 20, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={styles.sectionLabel}>{dest?.name} progress</div>
          <span style={{ fontSize: 20, fontWeight: 700, color: "#16a34a" }}>{Math.round(progress)}%</span>
        </div>
        <div style={{ height: 12, background: "#f0f4f8", borderRadius: 6, overflow: "hidden", marginBottom: 14 }}>
          <div style={{ height: "100%", width: `${progress}%`, background: "linear-gradient(90deg, #16a34a, #4ade80)", borderRadius: 6, transition: "width 0.5s" }} />
        </div>

        {/* Saving target */}
        <div style={{ padding: 16, background: "rgba(22,163,74,0.06)", borderLeft: "4px solid #16a34a", borderRadius: "0 10px 10px 0", marginBottom: 14 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#16a34a", fontFamily: "Fraunces, serif" }}>
            {formatKSH(g.per_period_target_ksh)} / {g.save_frequency}
          </div>
          <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
            Save this {g.save_frequency} to stay on schedule. Missing? The system adjusts your target next period.
          </div>
        </div>

        {/* Meta info */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          {[
            { icon: Clock,     label: "Days left",   value: `${g.days_remaining ?? "—"} days` },
            { icon: Users,     label: "Travellers",  value: `${g.travellers} people` },
            { icon: TrendingUp,label: "Frequency",   value: g.save_frequency },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#64748b", marginBottom: 4 }}>
                <Icon size={11} />{label}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{value}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Edit goal */}
      {showEdit && (
        <Card style={{ padding: 20, marginBottom: 16, border: "1px solid #16a34a" }}>
          <div style={styles.sectionLabel}>Edit goal</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
            <div>
              <label style={styles.fieldLabel}><Calendar size={12} style={{ marginRight: 4 }} />New travel date</label>
              <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} style={styles.formInput} min={new Date().toISOString().split("T")[0]} />
            </div>
            <div>
              <label style={styles.fieldLabel}><TrendingUp size={12} style={{ marginRight: 4 }} />Save frequency</label>
              <select value={editFreq} onChange={(e) => setEditFreq(e.target.value)} style={styles.formInput}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <Button variant="secondary" size="sm" onClick={() => setShowEdit(false)}>Cancel</Button>
            <Button size="sm" style={{ flex: 1 }} loading={editMutation.isPending} onClick={() => editMutation.mutate()}>
              <Check size={14} /> Save changes
            </Button>
          </div>
        </Card>
      )}

      {/* Log saving modal */}
      {showLog && (
        <Card style={{ padding: 20, marginBottom: 16, border: "1px solid #16a34a" }}>
          <div style={styles.sectionLabel}>Log a saving</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
            <div>
              <label style={styles.fieldLabel}>Amount (ksh)</label>
              <input type="number" min={1} placeholder="e.g. 5000" value={logAmount} onChange={(e) => setLogAmount(e.target.value)} style={styles.formInput} autoFocus />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={styles.fieldLabel}>Payment method</label>
                <select value={logMethod} onChange={(e) => setLogMethod(e.target.value)} style={styles.formInput}>
                  {PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label style={styles.fieldLabel}>Date</label>
                <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} style={styles.formInput} />
              </div>
            </div>
            {/* M-Pesa STK Push section */}
            {logMethod === "mpesa" && (
              <div style={{ background: "rgba(22,163,74,0.04)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#16a34a", marginBottom: 10 }}>
                  📱 Pay via M-Pesa STK Push
                </div>
                <label style={styles.fieldLabel}>Phone number</label>
                <input
                  type="tel"
                  placeholder="+254712345678"
                  value={mpesaPhone}
                  onChange={(e) => setMpesaPhone(e.target.value)}
                  style={{ ...styles.formInput, marginBottom: 8 }}
                />
                <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 12 }}>
                  You will receive an M-Pesa prompt — enter your PIN to confirm
                </div>
                <Button
                  size="sm"
                  style={{ width: "100%" }}
                  loading={mpesaLoading}
                  disabled={!logAmount || !mpesaPhone || mpesaSent}
                  onClick={handleMpesaSTK}
                >
                  {mpesaSent ? "✓ M-Pesa prompt sent!" : `Send M-Pesa prompt — ${logAmount ? formatKSH(Number(logAmount)) : "ksh 0"}`}
                </Button>
                {mpesaSent && !polling && !logSuccess && (
                  <div style={{ fontSize: 12, color: "#16a34a", marginTop: 8, textAlign: "center", fontWeight: 600 }}>
                    ✓ Prompt sent! Enter your M-Pesa PIN on your phone.
                  </div>
                )}
                {polling && (
                  <div style={{ fontSize: 12, color: "#2563eb", marginTop: 8, textAlign: "center" }}>
                    ⏳ Waiting for payment confirmation... ({pollCount * 5}s)
                  </div>
                )}
              </div>
            )}

            <div>
              <label style={styles.fieldLabel}>Notes (optional)</label>
              <input type="text" placeholder="e.g. January salary savings" value={logNotes} onChange={(e) => setLogNotes(e.target.value)} style={styles.formInput} />
            </div>
          </div>

          {logSuccess && (
            <div style={{ background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#16a34a", marginTop: 12 }}>
              ✅ {logSuccess}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <Button variant="secondary" size="sm" onClick={() => { setShowLog(false); setMpesaSent(false); setLogSuccess(""); }}>Cancel</Button>
            {logMethod !== "mpesa" && (
              <Button size="sm" style={{ flex: 1 }} loading={logMutation.isPending} disabled={!logAmount} onClick={() => logMutation.mutate()}>
                <CheckCircle2 size={14} /> Log {logAmount ? formatKSH(Number(logAmount)) : "saving"}
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Cost breakdown */}
      <Card style={{ padding: 20, marginBottom: 16 }}>
        <div style={styles.sectionLabel}>Cost breakdown</div>
        {Object.entries(COST_LABELS).map(([key, label]) => {
          const val = g[key];
          if (!val) return null;
          return (
            <div key={key} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f8fafc", fontSize: 13 }}>
              <span style={{ color: "#64748b" }}>{label}</span>
              <span style={{ fontWeight: 600 }}>{formatKSH(val)}</span>
            </div>
          );
        })}
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", fontWeight: 700, fontSize: 14 }}>
          <span>Total savings goal</span>
          <span style={{ color: "#16a34a" }}>{formatKSH(g.total_goal_ksh)}</span>
        </div>
      </Card>

      {/* Contributions history */}
      {g.recent_contributions?.length > 0 && (
        <Card style={{ padding: 20, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={styles.sectionLabel}>Contributions history</div>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              Total: {formatKSH(g.amount_saved)}
            </span>
          </div>
          {g.recent_contributions.map((c, i) => (
            <div key={c.id || i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: i < g.recent_contributions.length - 1 ? "1px solid #f8fafc" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <DollarSign size={16} color="#16a34a" />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{formatKSH(c.amount)}</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>{c.method} · {c.date}</div>
                  {c.notes && <div style={{ fontSize: 11, color: "#94a3b8" }}>{c.notes}</div>}
                </div>
              </div>
              <span style={{ fontSize: 11, color: "#94a3b8" }}>{timeAgo(c.created_at)}</span>
            </div>
          ))}
        </Card>
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <Card style={{ padding: 20, marginBottom: 16, border: "1px solid #dc2626", background: "rgba(220,38,38,0.04)" }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, color: "#dc2626", marginBottom: 4 }}>Delete this goal?</div>
              <div style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
                This will cancel your {dest?.name} saving goal. This action cannot be undone.
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <Button variant="secondary" size="sm" onClick={() => setShowDeleteConfirm(false)}>Keep goal</Button>
                <button
                  style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "#dc2626", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "DM Sans, sans-serif" }}
                  onClick={() => deleteMutation.mutate()}
                >
                  {deleteMutation.isPending ? "Deleting..." : "Yes, delete"}
                </button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Button style={{ flex: 1 }} onClick={() => { setShowLog(!showLog); setShowEdit(false); }}>
          <Plus size={16} /> {showLog ? "Cancel" : "Log saving"}
        </Button>
        <Button variant="secondary" onClick={() => { setShowEdit(!showEdit); setShowLog(false); }}>
          <Edit2 size={14} /> Edit goal
        </Button>
        <Button variant="secondary" onClick={onRevise}>
          <RefreshCw size={14} /> Revise plan
        </Button>
        <button
          style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #fecaca", background: "rgba(220,38,38,0.05)", color: "#dc2626", cursor: "pointer", fontSize: 13, fontFamily: "DM Sans, sans-serif", display: "flex", alignItems: "center", gap: 6 }}
          onClick={() => { setShowDeleteConfirm(!showDeleteConfirm); setShowLog(false); setShowEdit(false); }}
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>
    </div>
  );
}

const styles = {
  page:         { padding: "28px 32px", maxWidth: 1000, margin: "0 auto" },
  header:       { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  title:        { fontFamily: "Fraunces, serif", fontSize: 28, fontWeight: 700, color: "#0f172a" },
  subtitle:     { fontSize: 14, color: "#64748b", marginTop: 4 },
  tabs:         { display: "flex", gap: 0, borderBottom: "2px solid #f0f4f8", marginBottom: 24, overflowX: "auto" },
  tab:          { display: "flex", alignItems: "center", padding: "10px 20px", border: "none", background: "transparent", cursor: "pointer", fontSize: 14, fontWeight: 500, color: "#64748b", fontFamily: "DM Sans, sans-serif", borderBottom: "2px solid transparent", marginBottom: -2, whiteSpace: "nowrap", transition: "all 0.15s" },
  tabActive:    { color: "#16a34a", borderBottomColor: "#16a34a", fontWeight: 700 },
  statsGrid:    { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 16 },
  goalGrid:     { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14, marginTop: 16 },
  addCard:      { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: 20, borderRadius: 16, border: "2px dashed #e2e8f0", cursor: "pointer", minHeight: 120 },
  sectionLabel: { fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b" },
  fieldLabel:   { display: "flex", alignItems: "center", fontSize: 12, color: "#64748b", marginBottom: 5, fontWeight: 600 },
  formInput:    { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#0f172a", fontFamily: "DM Sans, sans-serif", fontSize: 13, outline: "none", boxSizing: "border-box" },
};



















