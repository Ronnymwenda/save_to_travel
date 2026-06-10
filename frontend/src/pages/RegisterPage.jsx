/**
 * RegisterPage - with Email 2FA OTP verification
 */
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Plane, Mail, Shield, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import axios from "axios";

const CITIES = [
  "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret",
  "Meru", "Thika", "Nyeri", "Dar es Salaam", "Kampala",
  "Kigali", "Addis Ababa", "Other",
];

export default function RegisterPage() {
  const navigate  = useNavigate();
  const { login } = useAuth();

  const [step, setStep]       = useState("details");
  const [form, setForm]       = useState({
    first_name: "", last_name: "", email: "",
    password: "", home_city: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [userId, setUserId]   = useState(null);
  const [otp, setOtp]         = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [resending, setResending] = useState(false);
  const [resent, setResent]   = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const resp = await axios.post("/api/v1/auth/register/", {
        ...form,
        username: form.email,
        otp_method: "email",
      });
      setUserId(resp.data.user_id);
      setStep("otp");
    } catch (err) {
      const data = err.response?.data;
      if (typeof data === "object") {
        const msg = Object.values(data).flat().join(" ");
        setError(msg);
      } else {
        setError("Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const resp = await axios.post("/api/v1/auth/verify-registration/", {
        user_id: userId,
        code: otp,
      });
      login(resp.data.access, resp.data.refresh, resp.data.user);
      navigate("/app/destinations", { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setResent(false);
    try {
      await axios.post("/api/v1/auth/resend-otp/", {
        user_id: userId,
        purpose: "registration",
        method: "email",
      });
      setResent(true);
    } catch {
      setError("Failed to resend. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.brand}>
          <div style={styles.brandIcon}><Plane size={20} color="#fff" /></div>
          <div>
            <div style={styles.brandName}>Save to Travel</div>
            <div style={styles.brandSub}>Start saving for your dream trip</div>
          </div>
        </div>

        {step === "details" ? (
          <>
            <h2 style={styles.title}>Create your account</h2>
            <p style={styles.subtitle}>Free forever — start saving in minutes</p>

            {error && <div style={styles.errorBox}>{error}</div>}

            <form onSubmit={handleRegister}>
              <div style={styles.row}>
                <div style={styles.field}>
                  <label style={styles.label}>First name</label>
                  <input style={styles.input} placeholder="John" value={form.first_name} onChange={update("first_name")} required />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Last name</label>
                  <input style={styles.input} placeholder="Doe" value={form.last_name} onChange={update("last_name")} required />
                </div>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Email address</label>
                <input style={styles.input} type="email" placeholder="you@example.com" value={form.email} onChange={update("email")} required />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    style={{ ...styles.input, paddingRight: 44 }}
                    type={showPass ? "text" : "password"}
                    placeholder="Min 8 characters"
                    value={form.password}
                    onChange={update("password")}
                    required
                  />
                  <button type="button" style={styles.eyeBtn} onClick={() => setShowPass(!showPass)}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Home city</label>
                <select style={styles.input} value={form.home_city} onChange={update("home_city")} required>
                  <option value="">Select your city...</option>
                  {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <div style={styles.hint}>Used to calculate personalised trip prices</div>
              </div>

              <div style={styles.secureNote}>
                <Shield size={13} color="#16a34a" />
                <span>A verification code will be sent to your email to confirm your account</span>
              </div>

              <button style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }} disabled={loading}>
                {loading ? "Creating account..." : "Create account"}
              </button>
            </form>

            <p style={styles.switchText}>
              Already have an account?{" "}
              <Link to="/login" style={styles.link}>Sign in</Link>
            </p>
          </>
        ) : (
          <>
            <div style={styles.otpIcon}>
              <Mail size={28} color="#16a34a" />
            </div>
            <h2 style={styles.title}>Verify your email</h2>
            <p style={styles.subtitle}>
              We sent a 6-digit code to <strong>{form.email}</strong>
            </p>

            {error && <div style={styles.errorBox}>{error}</div>}
            {resent && <div style={styles.infoBox}>✓ New code sent to {form.email}</div>}

            <form onSubmit={handleOtp}>
              <div style={styles.field}>
                <label style={styles.label}>6-digit verification code</label>
                <input
                  style={{
                    ...styles.input,
                    textAlign: "center",
                    fontSize: 28,
                    fontWeight: 700,
                    letterSpacing: 14,
                    padding: "14px",
                  }}
                  type="text"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  maxLength={6}
                  autoFocus
                  required
                />
              </div>

              <button
                style={{ ...styles.submitBtn, opacity: (loading || otp.length < 6) ? 0.6 : 1 }}
                disabled={loading || otp.length < 6}
              >
                {loading ? "Verifying..." : "Verify & Get started"}
              </button>
            </form>

            <div style={styles.resendRow}>
              <span style={{ fontSize: 13, color: "#64748b" }}>Did not receive the code?</span>
              <button style={styles.resendBtn} onClick={handleResend} disabled={resending}>
                <RefreshCw size={13} />
                {resending ? "Sending..." : "Resend code"}
              </button>
            </div>

            <button
              style={styles.backBtn}
              onClick={() => { setStep("details"); setOtp(""); setError(""); }}
            >
              ← Back to registration
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page:      { minHeight: "100vh", background: "var(--color-bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 },
  card:      { background: "#fff", borderRadius: 20, padding: 40, width: "100%", maxWidth: 440, boxShadow: "0 4px 24px rgba(0,0,0,0.08)", border: "1px solid #e2e8f0" },
  brand:     { display: "flex", alignItems: "center", gap: 12, marginBottom: 28 },
  brandIcon: { width: 44, height: 44, borderRadius: 12, background: "#16a34a", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  brandName: { fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: "#0f172a" },
  brandSub:  { fontSize: 12, color: "#64748b" },
  title:     { fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700, color: "#0f172a", marginBottom: 6 },
  subtitle:  { fontSize: 14, color: "#64748b", marginBottom: 24, lineHeight: 1.5 },
  otpIcon:   { width: 64, height: 64, borderRadius: 20, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" },
  row:       { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  field:     { marginBottom: 16 },
  label:     { display: "flex", alignItems: "center", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 },
  input:     { width: "100%", padding: "11px 14px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", fontFamily: "DM Sans, sans-serif", fontSize: 14, color: "#0f172a", outline: "none", boxSizing: "border-box" },
  hint:      { fontSize: 11, color: "#94a3b8", marginTop: 4 },
  eyeBtn:    { position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#64748b", display: "flex" },
  secureNote:{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b", background: "rgba(22,163,74,0.06)", borderRadius: 8, padding: "8px 12px", marginBottom: 16 },
  submitBtn: { width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "#16a34a", color: "#fff", fontFamily: "DM Sans, sans-serif", fontWeight: 700, fontSize: 15, cursor: "pointer", transition: "opacity 0.15s" },
  errorBox:  { background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#dc2626", marginBottom: 16 },
  infoBox:   { background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#16a34a", marginBottom: 16 },
  switchText:{ textAlign: "center", fontSize: 13, color: "#64748b", marginTop: 20 },
  link:      { color: "#16a34a", fontWeight: 600, textDecoration: "none" },
  resendRow: { display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 16 },
  resendBtn: { display: "flex", alignItems: "center", gap: 5, background: "none", border: "none", color: "#16a34a", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "DM Sans, sans-serif" },
  backBtn:   { display: "block", width: "100%", marginTop: 12, padding: "10px", borderRadius: 10, border: "1px solid #e2e8f0", background: "transparent", color: "#64748b", fontFamily: "DM Sans, sans-serif", fontSize: 13, cursor: "pointer" },
};
