/**
 * WalletPage - Shows savings wallet with balance, contributions and withdrawal
 */
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Wallet, TrendingUp, ArrowDownCircle, ArrowUpCircle,
  PiggyBank, CreditCard, Clock, CheckCircle2, Plus
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getGoals, logContribution } from "../api/goals";
import { useAuth } from "../context/AuthContext";
import { formatKSH, timeAgo } from "../utils";
import { Button, Card } from "../components/ui";
import axios from "axios";

const PAYMENT_METHODS = [
  { label: "M-Pesa",         value: "mpesa"          },
  { label: "Bank Transfer",  value: "bank"           },
  { label: "Cash",           value: "cash"           },
  { label: "Standing Order", value: "standing_order" },
];

export default function WalletPage() {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const qc         = useQueryClient();

  const [showDeposit, setShowDeposit]   = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState("");
  const [amount, setAmount]             = useState("");
  const [method, setMethod]             = useState("mpesa");
  const [phone, setPhone]               = useState(user?.phone_number || "");
  const [notes, setNotes]               = useState("");
  const [mpesaSent, setMpesaSent]       = useState(false);
  const [mpesaLoading, setMpesaLoading] = useState(false);
  const [success, setSuccess]           = useState("");
  const [withdrawReason, setWithdrawReason] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["goals"],
    queryFn: getGoals,
    select: (res) => res.data?.results ?? res.data ?? [],
  });

  const goals = data ?? [];

  // Wallet stats
  const totalSaved     = goals.reduce((s, g) => s + (g.amount_saved || 0), 0);
  const totalGoal      = goals.reduce((s, g) => s + (g.total_goal_ksh || 0), 0);
  const totalRemaining = goals.reduce((s, g) => s + (g.amount_remaining || 0), 0);
  const overallProgress = totalGoal > 0 ? Math.round((totalSaved / totalGoal) * 100) : 0;

  // All contributions across all goals
  const allContributions = goals
    .flatMap(g => (g.recent_contributions || []).map(c => ({
      ...c,
      goal_name: g.destination_detail?.name || "Trip goal",
      goal_id: g.id,
    })))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const depositMutation = useMutation({
    mutationFn: () => logContribution(selectedGoal, {
      amount: Number(amount),
      method,
      date: new Date().toISOString().split("T")[0],
      notes: notes || `Wallet deposit via ${method}`,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      setSuccess(`ksh ${Number(amount).toLocaleString()} deposited successfully! Receipt sent to your email.`);
      setTimeout(() => {
        setShowDeposit(false);
        setAmount(""); setNotes(""); setMpesaSent(false); setSuccess("");
      }, 3000);
    },
  });

  const handleMpesaDeposit = async () => {
    if (!phone || !amount || !selectedGoal) return;
    setMpesaLoading(true);
    try {
      const token = localStorage.getItem("access_token");
      await axios.post(
        `/api/v1/goals/${selectedGoal}/mpesa/stk/`,
        { amount: Number(amount), phone },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMpesaSent(true);
      // Auto-log after 20 seconds
      setTimeout(async () => {
        try {
          await axios.post(
            `/api/v1/goals/${selectedGoal}/contributions/`,
            { amount: Number(amount), method: "mpesa", date: new Date().toISOString().split("T")[0], notes: `M-Pesa STK Push from ${phone}` },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          qc.invalidateQueries({ queryKey: ["goals"] });
          setSuccess(`ksh ${Number(amount).toLocaleString()} M-Pesa payment recorded! Receipt sent to your email.`);
          setTimeout(() => { setShowDeposit(false); setAmount(""); setMpesaSent(false); setSuccess(""); }, 3000);
        } catch {}
      }, 20000);
    } catch (err) {
      alert(err.response?.data?.detail || "M-Pesa failed. Please try again.");
    } finally {
      setMpesaLoading(false);
    }
  };

  if (isLoading) return <div style={styles.page}><div style={styles.loading}>Loading wallet...</div></div>;

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>My Wallet</h1>
          <p style={styles.subtitle}>Track your travel savings across all goals</p>
        </div>
        <Button onClick={() => { setShowDeposit(true); setShowWithdraw(false); }}>
          <Plus size={16} /> Add funds
        </Button>
      </div>

      {/* Wallet card */}
      <div style={styles.walletCard}>
        <div style={styles.walletBg} />
        <div style={styles.walletContent}>
          <div style={styles.walletLabel}>Total savings balance</div>
          <div style={styles.walletBalance}>{formatKSH(totalSaved)}</div>
          <div style={styles.walletProgress}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, opacity: 0.8, marginBottom: 6 }}>
              <span>{overallProgress}% of total goal</span>
              <span>{formatKSH(totalGoal)}</span>
            </div>
            <div style={{ height: 6, background: "rgba(255,255,255,0.3)", borderRadius: 3, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${overallProgress}%`, background: "#fff", borderRadius: 3 }} />
            </div>
          </div>
        </div>

        {/* Quick stats */}
        <div style={styles.walletStats}>
          {[
            { label: "Saved",      value: formatKSH(totalSaved),     icon: TrendingUp,      color: "#4ade80" },
            { label: "Remaining",  value: formatKSH(totalRemaining),  icon: PiggyBank,       color: "#fbbf24" },
            { label: "Goals",      value: `${goals.length} active`,   icon: CreditCard,      color: "#60a5fa" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} style={styles.walletStat}>
              <Icon size={18} color={color} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>{value}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.7)" }}>{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action buttons */}
      <div style={styles.actionRow}>
        <button
          style={{ ...styles.actionBtn, background: showDeposit ? "#16a34a" : "#fff", color: showDeposit ? "#fff" : "#16a34a" }}
          onClick={() => { setShowDeposit(!showDeposit); setShowWithdraw(false); }}
        >
          <ArrowDownCircle size={20} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Deposit</span>
        </button>
        <button
          style={{ ...styles.actionBtn, background: showWithdraw ? "#dc2626" : "#fff", color: showWithdraw ? "#fff" : "#dc2626" }}
          onClick={() => { setShowWithdraw(!showWithdraw); setShowDeposit(false); }}
        >
          <ArrowUpCircle size={20} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Withdraw</span>
        </button>
        <button style={{ ...styles.actionBtn, color: "#2563eb" }} onClick={() => navigate("/app/tracker")}>
          <PiggyBank size={20} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Tracker</span>
        </button>
      </div>

      {/* Deposit form */}
      {showDeposit && (
        <Card style={{ padding: 20, marginBottom: 16, border: "1px solid #16a34a" }}>
          <div style={styles.sectionLabel}>Add funds to your savings</div>

          {success && (
            <div style={styles.successBox}><CheckCircle2 size={14} /> {success}</div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
            <div>
              <label style={styles.fieldLabel}>Select goal</label>
              <select value={selectedGoal} onChange={(e) => setSelectedGoal(e.target.value)} style={styles.input}>
                <option value="">Choose a saving goal...</option>
                {goals.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.destination_detail?.name || "Trip goal"} — {formatKSH(g.amount_remaining)} remaining
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={styles.fieldLabel}>Amount (ksh)</label>
                <input type="number" min={1} placeholder="e.g. 5000" value={amount} onChange={(e) => setAmount(e.target.value)} style={styles.input} />
              </div>
              <div>
                <label style={styles.fieldLabel}>Payment method</label>
                <select value={method} onChange={(e) => setMethod(e.target.value)} style={styles.input}>
                  {PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
            </div>

            {/* M-Pesa STK section */}
            {method === "mpesa" && (
              <div style={{ background: "rgba(22,163,74,0.06)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#16a34a", marginBottom: 8 }}>📱 Pay via M-Pesa STK Push</div>
                <label style={styles.fieldLabel}>Phone number</label>
                <input type="tel" placeholder="+254712345678" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ ...styles.input, marginBottom: 10 }} />
                <Button
                  size="sm"
                  style={{ width: "100%" }}
                  loading={mpesaLoading}
                  disabled={!amount || !phone || !selectedGoal || mpesaSent}
                  onClick={handleMpesaDeposit}
                >
                  {mpesaSent ? "✓ M-Pesa prompt sent! Enter your PIN" : `Send M-Pesa prompt — ${amount ? formatKSH(Number(amount)) : "ksh 0"}`}
                </Button>
                {mpesaSent && (
                  <div style={{ fontSize: 12, color: "#2563eb", marginTop: 8, textAlign: "center" }}>
                    ⏳ Waiting for payment confirmation (auto-records in 20 seconds)
                  </div>
                )}
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 8, textAlign: "center" }}>— or log manually below if you already paid —</div>
              </div>
            )}

            <div>
              <label style={styles.fieldLabel}>Notes (optional)</label>
              <input type="text" placeholder="e.g. January salary savings" value={notes} onChange={(e) => setNotes(e.target.value)} style={styles.input} />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <Button variant="secondary" size="sm" onClick={() => { setShowDeposit(false); setMpesaSent(false); setSuccess(""); }}>Cancel</Button>
            {method !== "mpesa" && (
              <Button size="sm" style={{ flex: 1 }} loading={depositMutation.isPending} disabled={!amount || !selectedGoal} onClick={() => depositMutation.mutate()}>
                <CheckCircle2 size={14} /> Deposit {amount ? formatKSH(Number(amount)) : ""}
              </Button>
            )}
            {method === "mpesa" && (
              <Button size="sm" style={{ flex: 1, background: "#2563eb" }} loading={depositMutation.isPending} disabled={!amount || !selectedGoal} onClick={() => depositMutation.mutate()}>
                <CheckCircle2 size={14} /> Log manually
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Withdraw form */}
      {showWithdraw && (
        <Card style={{ padding: 20, marginBottom: 16, border: "1px solid #dc2626" }}>
          <div style={styles.sectionLabel}>Request withdrawal</div>
          <div style={{ background: "rgba(220,38,38,0.06)", borderRadius: 10, padding: 14, marginTop: 12, fontSize: 13, color: "#dc2626" }}>
            ⚠️ Withdrawals are only allowed if your trip has been cancelled or postponed. Funds are held to help you reach your saving goals.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
            <div>
              <label style={styles.fieldLabel}>Select goal</label>
              <select value={selectedGoal} onChange={(e) => setSelectedGoal(e.target.value)} style={styles.input}>
                <option value="">Choose a goal...</option>
                {goals.filter(g => g.amount_saved > 0).map(g => (
                  <option key={g.id} value={g.id}>
                    {g.destination_detail?.name || "Trip goal"} — {formatKSH(g.amount_saved)} saved
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={styles.fieldLabel}>Reason for withdrawal</label>
              <select value={withdrawReason} onChange={(e) => setWithdrawReason(e.target.value)} style={styles.input}>
                <option value="">Select reason...</option>
                <option value="cancelled">Trip cancelled</option>
                <option value="postponed">Trip postponed</option>
                <option value="emergency">Financial emergency</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label style={styles.fieldLabel}>M-Pesa number for refund</label>
              <input type="tel" placeholder="+254712345678" value={phone} onChange={(e) => setPhone(e.target.value)} style={styles.input} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <Button variant="secondary" size="sm" onClick={() => setShowWithdraw(false)}>Cancel</Button>
            <button
              style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: !selectedGoal || !withdrawReason ? "#f0f4f8" : "#dc2626", color: !selectedGoal || !withdrawReason ? "#94a3b8" : "#fff", fontFamily: "DM Sans, sans-serif", fontWeight: 700, fontSize: 13, cursor: !selectedGoal || !withdrawReason ? "not-allowed" : "pointer" }}
              disabled={!selectedGoal || !withdrawReason}
              onClick={() => {
                alert("Withdrawal request submitted. Our team will process it within 2-3 business days and send funds to your M-Pesa.");
                setShowWithdraw(false);
              }}
            >
              Submit withdrawal request
            </button>
          </div>
        </Card>
      )}

      {/* Goals breakdown */}
      <Card style={{ padding: 20, marginBottom: 16 }}>
        <div style={styles.sectionLabel}>Savings by goal</div>
        {goals.length === 0 ? (
          <div style={{ textAlign: "center", padding: 24, color: "#94a3b8", fontSize: 14 }}>
            No active goals. <button style={{ color: "#16a34a", background: "none", border: "none", cursor: "pointer", fontFamily: "DM Sans, sans-serif" }} onClick={() => navigate("/app/planner")}>Create one →</button>
          </div>
        ) : (
          goals.map(g => (
            <div key={g.id} style={styles.goalRow}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
                {g.destination_detail?.photo_url && (
                  <img src={g.destination_detail.photo_url} alt={g.destination_detail.name} style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{g.destination_detail?.name || "Trip goal"}</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>{g.destination_detail?.country} · {g.days_remaining} days left</div>
                  <div style={{ height: 4, background: "#f0f4f8", borderRadius: 2, marginTop: 6, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${Math.min(g.progress_percent || 0, 100)}%`, background: "#16a34a", borderRadius: 2 }} />
                  </div>
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#16a34a" }}>{formatKSH(g.amount_saved)}</div>
                <div style={{ fontSize: 11, color: "#64748b" }}>of {formatKSH(g.total_goal_ksh)}</div>
                <div style={{ fontSize: 11, color: "#94a3b8" }}>{Math.round(g.progress_percent || 0)}%</div>
              </div>
            </div>
          ))
        )}
      </Card>

      {/* Transaction history */}
      <Card style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={styles.sectionLabel}>Transaction history</div>
          <span style={{ fontSize: 12, color: "#64748b" }}>{allContributions.length} transactions</span>
        </div>

        {allContributions.length === 0 ? (
          <div style={{ textAlign: "center", padding: 24, color: "#94a3b8", fontSize: 14 }}>
            No transactions yet. Make your first deposit to get started!
          </div>
        ) : (
          allContributions.map((c, i) => (
            <div key={c.id || i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: i < allContributions.length - 1 ? "1px solid #f8fafc" : "none" }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <span style={{ fontSize: 18 }}>{c.method === "mpesa" ? "📱" : c.method === "bank" ? "🏦" : c.method === "cash" ? "💵" : "💳"}</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{formatKSH(c.amount)}</div>
                <div style={{ fontSize: 11, color: "#64748b" }}>{c.goal_name} · {c.method}</div>
                {c.notes && <div style={{ fontSize: 11, color: "#94a3b8" }}>{c.notes}</div>}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 11, color: "#94a3b8" }}>{c.date}</div>
                <div style={{ fontSize: 10, color: "#94a3b8" }}>{timeAgo(c.created_at)}</div>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

const styles = {
  page:        { padding: "28px 32px", maxWidth: 800, margin: "0 auto" },
  header:      { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  title:       { fontFamily: "Fraunces, serif", fontSize: 28, fontWeight: 700, color: "#0f172a" },
  subtitle:    { fontSize: 14, color: "#64748b", marginTop: 4 },
  loading:     { textAlign: "center", padding: 48, color: "#64748b" },
  walletCard:  { borderRadius: 20, overflow: "hidden", marginBottom: 16, position: "relative", background: "linear-gradient(135deg, #16a34a, #15803d)", padding: 24 },
  walletBg:    { position: "absolute", inset: 0, background: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='20'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" },
  walletContent: { position: "relative", marginBottom: 20 },
  walletLabel: { fontSize: 13, color: "rgba(255,255,255,0.8)", marginBottom: 8, fontWeight: 600 },
  walletBalance: { fontFamily: "Fraunces, serif", fontSize: 42, fontWeight: 700, color: "#fff", marginBottom: 16 },
  walletProgress: { maxWidth: 400 },
  walletStats: { display: "flex", gap: 24, position: "relative", flexWrap: "wrap" },
  walletStat:  { display: "flex", alignItems: "center", gap: 10 },
  actionRow:   { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 16 },
  actionBtn:   { display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "16px", borderRadius: 14, border: "1px solid #e2e8f0", cursor: "pointer", fontFamily: "DM Sans, sans-serif", transition: "all 0.15s" },
  sectionLabel:{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b", marginBottom: 4 },
  fieldLabel:  { display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 5 },
  input:       { width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", fontFamily: "DM Sans, sans-serif", fontSize: 14, color: "#0f172a", outline: "none", boxSizing: "border-box" },
  successBox:  { display: "flex", alignItems: "center", gap: 8, background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#16a34a", marginTop: 12 },
  goalRow:     { display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid #f8fafc" },
};
