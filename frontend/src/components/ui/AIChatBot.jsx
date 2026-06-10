/**
 * AIChatBot - Floating AI assistant
 * Works on landing page (logged out) and inside the app (logged in).
 */
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageCircle, X, Send, BrainCircuit } from "lucide-react";
import axios from "axios";

const WELCOME_MESSAGE = {
  role: "ai",
  text: "Hi! I am Sawa, your AI travel assistant.\n\nI can help you:\n- Discover destinations in East Africa\n- Find trips within your budget\n- Recommend the best time to travel\n- Answer any travel questions\n\nWhat would you like to explore today?",
};

export default function AIChatBot({ isLoggedIn = false }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatRef = useRef(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");

    const newMessages = [...messages, { role: "user", text: userMessage }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const history = newMessages.map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }));

      let reply = "";

      if (isLoggedIn) {
        const token = localStorage.getItem("access_token");
        const resp = await axios.post(
          "/api/v1/goals/ai-chat/",
          { message: userMessage, history, context: { source: "chatbot" } },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        reply = resp.data.reply;
      } else {
        const resp = await axios.post("/api/v1/destinations/chat/", {
          message: userMessage,
          history,
        });
        reply = resp.data.reply;
      }

      setMessages((prev) => [...prev, { role: "ai", text: reply }]);

      const keywords = [
        "zanzibar", "mombasa", "nairobi", "masai mara", "kampala",
        "kigali", "serengeti", "kilimanjaro", "diani", "lamu",
        "amboseli", "nakuru", "samburu", "tsavo",
      ];
      const mentioned = keywords.find((k) =>
        reply.toLowerCase().includes(k)
      );
      if (mentioned && !isLoggedIn) {
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            {
              role: "ai",
              text: "Would you like to plan and save for this trip? Create a free account to get started!",
              action: { label: "Get started free", path: "/register" },
            },
          ]);
        }, 800);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: "Sorry, I am having trouble connecting right now. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const SUGGESTIONS = [
    "Beach trips under ksh 80,000",
    "Best safari destinations",
    "When to visit Zanzibar",
    "Family trip ideas",
  ];

  return (
    <>
      {open && (
        <div style={styles.window}>
          <div style={styles.header}>
            <div style={styles.headerLeft}>
              <div style={styles.headerIcon}>
                <BrainCircuit size={16} color="#fff" />
              </div>
              <div>
                <div style={styles.headerName}>Sawa AI</div>
                <div style={styles.headerStatus}>
                  <span style={styles.onlineDot} />
                  Online
                </div>
              </div>
            </div>
            <button style={styles.closeBtn} onClick={() => setOpen(false)}>
              <X size={18} color="#94a3b8" />
            </button>
          </div>

          <div ref={chatRef} style={styles.messages}>
            {messages.map((msg, i) => (
              <div
                key={i}
                style={msg.role === "user" ? styles.userBubbleWrap : styles.aiBubbleWrap}
              >
                {msg.role === "ai" && (
                  <div style={styles.aiDot}>
                    <BrainCircuit size={11} color="#16a34a" />
                  </div>
                )}
                <div style={msg.role === "user" ? styles.userBubble : styles.aiBubble}>
                  <p style={{ margin: 0, whiteSpace: "pre-line" }}>{msg.text}</p>
                  {msg.action && (
                    <button
                      style={styles.actionBtn}
                      onClick={() => { setOpen(false); navigate(msg.action.path); }}
                    >
                      {msg.action.label}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div style={styles.aiBubbleWrap}>
                <div style={styles.aiDot}>
                  <BrainCircuit size={11} color="#16a34a" />
                </div>
                <div style={styles.aiBubble}>
                  <p style={{ margin: 0, color: "#94a3b8" }}>Sawa is thinking...</p>
                </div>
              </div>
            )}
          </div>

          {messages.length === 1 && (
            <div style={styles.suggestions}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  style={styles.suggestion}
                  onClick={() => {
                    setInput(s);
                    setTimeout(() => sendMessage(), 50);
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div style={styles.inputWrap}>
            <input
              style={styles.input}
              placeholder="Ask me anything about travel..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
            />
            <button
              style={{ ...styles.sendBtn, opacity: input.trim() && !loading ? 1 : 0.5 }}
              onClick={sendMessage}
              disabled={!input.trim() || loading}
            >
              <Send size={15} color="#fff" />
            </button>
          </div>
        </div>
      )}

      <button style={styles.fab} onClick={() => setOpen((o) => !o)} title="Chat with Sawa AI">
        {open ? <X size={22} color="#fff" /> : <MessageCircle size={22} color="#fff" />}
      </button>
    </>
  );
}

const styles = {
  fab: {
    position: "fixed", bottom: 28, right: 28, width: 56, height: 56,
    borderRadius: "50%", background: "#16a34a", border: "none",
    cursor: "pointer", display: "flex", alignItems: "center",
    justifyContent: "center", boxShadow: "0 4px 20px rgba(22,163,74,0.4)", zIndex: 1000,
  },
  window: {
    position: "fixed", bottom: 96, right: 28, width: 360, height: 500,
    background: "#fff", borderRadius: 20, boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
    display: "flex", flexDirection: "column", zIndex: 999,
    overflow: "hidden", border: "1px solid #e2e8f0",
  },
  header: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "14px 16px", background: "#1e293b", flexShrink: 0,
  },
  headerLeft: { display: "flex", alignItems: "center", gap: 10 },
  headerIcon: {
    width: 34, height: 34, borderRadius: 10, background: "#16a34a",
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  headerName: { fontWeight: 600, fontSize: 14, color: "#fff" },
  headerStatus: { display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#94a3b8" },
  onlineDot: { width: 6, height: 6, borderRadius: "50%", background: "#4ade80", display: "inline-block" },
  closeBtn: { background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", padding: 4 },
  messages: {
    flex: 1, overflowY: "auto", padding: "12px 12px 8px",
    display: "flex", flexDirection: "column", gap: 10,
  },
  aiBubbleWrap: { display: "flex", alignItems: "flex-start", gap: 8, alignSelf: "flex-start", maxWidth: "88%" },
  userBubbleWrap: { display: "flex", alignItems: "flex-start", alignSelf: "flex-end", maxWidth: "88%" },
  aiDot: {
    width: 24, height: 24, borderRadius: 8, background: "rgba(22,163,74,0.1)",
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2,
  },
  aiBubble: {
    background: "#f0f4f8", borderRadius: "0 12px 12px 12px",
    padding: "8px 12px", fontSize: 13, lineHeight: 1.55, color: "#0f172a",
  },
  userBubble: {
    background: "#16a34a", borderRadius: "12px 0 12px 12px",
    padding: "8px 12px", fontSize: 13, lineHeight: 1.55, color: "#fff",
  },
  actionBtn: {
    marginTop: 8, padding: "6px 14px", borderRadius: 8, border: "none",
    background: "#16a34a", color: "#fff", fontSize: 12, fontWeight: 600,
    cursor: "pointer", width: "100%", fontFamily: "DM Sans, sans-serif",
  },
  suggestions: { padding: "0 12px 10px", display: "flex", flexWrap: "wrap", gap: 6, flexShrink: 0 },
  suggestion: {
    padding: "5px 12px", borderRadius: 20, border: "1px solid #e2e8f0",
    background: "#fff", fontSize: 12, color: "#16a34a", cursor: "pointer",
    fontFamily: "DM Sans, sans-serif",
  },
  inputWrap: { display: "flex", gap: 8, padding: "10px 12px", borderTop: "1px solid #e2e8f0", flexShrink: 0 },
  input: {
    flex: 1, padding: "9px 12px", borderRadius: 10, border: "1px solid #e2e8f0",
    fontFamily: "DM Sans, sans-serif", fontSize: 13, outline: "none",
    color: "#0f172a", background: "#f8fafc",
  },
  sendBtn: {
    width: 36, height: 36, borderRadius: 10, border: "none", background: "#16a34a",
    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
};
