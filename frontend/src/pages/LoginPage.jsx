/**
 * LoginPage - with Email 2FA OTP verification
 */
import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Plane, Mail, Shield, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import axios from "axios";

export default function LoginPage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { login } = useAuth();
  const message   = location.state?.message;

  const [step, setStep]         = useState("credentials");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [userId, setUserId]     = useState(null);
  const [otp, setOtp]           = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [resending, setResending] = useState(false);
  const [resent, setResent]     = useState(false);

  const handleCredentials = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const resp = await axios.post("/api/v1/auth/login/", {
        email,
        password,
        otp_method: "email",
      });
      setUserId(resp.data.user_id);
      setStep("otp");
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const resp = await axios.post("/api/v1/auth/verify-login/", {
        user_id: userId,
        code: otp,
      });
      const userData = resp.data.user;
      login(resp.data.access, resp.data.refresh, userData);
      // Redirect admins to admin dashboard
      if (userData.is_staff || userData.is_superuser) {
        navigate("/app/admin", { replace: true });
      } else {
        navigate("/app/destinations", { replace: true });
      }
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
        purpose: "login",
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
            <div style={styles.brandSub}>Save. Plan. Travel East Africa.</div>
          </div>
        </div>

        {step === "credentials" ? (
          <>
            <h2 style={styles.title}>Welcome back</h2>
            <p style={styles.subtitle}>Sign in to your savings account</p>

            {message && <div style={styles.infoBox}>{message}</div>}
            {error && <div style={styles.errorBox}>{error}</div>}

            <form onSubmit={handleCredentials}>
              <div style={styles.field}>
                <label style={styles.label}>Email address</label>
                <input
                  style={styles.input}
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    style={{ ...styles.input, paddingRight: 44 }}
                    type={showPass ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    style={styles.eyeBtn}
                    onClick={() => setShowPass(!showPass)}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={styles.secureNote}>
                <Shield size={13} color="#16a34a" />
                <span>A verification code will be sent to your email</span>
              </div>

              <button
                style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }}
                disabled={loading}
              >
                {loading ? "Sending code..." : "Send verification code"}
              </button>
            </form>

            <p style={styles.switchText}>
              <Link to="/forgot-password" style={{ ...styles.link, display: "block", textAlign: "right", marginBottom: 4, fontSize: 13 }}>Forgot password?</Link>`n            No account?{" "}
              <Link to="/register" style={styles.link}>Create one free</Link>
            </p>
          </>
        ) : (
          <>
            <div style={styles.otpIcon}>
              <Mail size={28} color="#16a34a" />
            </div>
            <h2 style={styles.title}>Check your email</h2>
            <p style={styles.subtitle}>
              We sent a 6-digit verification code to <strong>{email}</strong>
            </p>

            {error && <div style={styles.errorBox}>{error}</div>}
            {resent && <div style={styles.infoBox}>✓ New code sent to {email}</div>}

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
                style={{
                  ...styles.submitBtn,
                  opacity: (loading || otp.length < 6) ? 0.6 : 1,
                }}
                disabled={loading || otp.length < 6}
              >
                {loading ? "Verifying..." : "Verify & Sign in"}
              </button>
            </form>

            <div style={styles.resendRow}>
              <span style={{ fontSize: 13, color: "#64748b" }}>
                Did not receive the code?
              </span>
              <button
                style={styles.resendBtn}
                onClick={handleResend}
                disabled={resending}
              >
                <RefreshCw size={13} />
                {resending ? "Sending..." : "Resend code"}
              </button>
            </div>

            <button
              style={styles.backBtn}
              onClick={() => { setStep("credentials"); setOtp(""); setError(""); }}
            >
              ← Back to sign in
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page:      { minHeight: "100vh", background: "var(--color-bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 },
  card:      { background: "#fff", borderRadius: 20, padding: 40, width: "100%", maxWidth: 420, boxShadow: "0 4px 24px rgba(0,0,0,0.08)", border: "1px solid #e2e8f0" },
  brand:     { display: "flex", alignItems: "center", gap: 12, marginBottom: 28 },
  brandIcon: { width: 44, height: 44, borderRadius: 12, background: "#16a34a", display: "flex", alignItems: "center", justifyContent: "center" },
  brandName: { fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: "#0f172a" },
  brandSub:  { fontSize: 12, color: "#64748b" },
  title:     { fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700, color: "#0f172a", marginBottom: 6 },
  subtitle:  { fontSize: 14, color: "#64748b", marginBottom: 24, lineHeight: 1.5 },
  otpIcon:   { width: 64, height: 64, borderRadius: 20, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" },
  field:     { marginBottom: 16 },
  label:     { display: "flex", alignItems: "center", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 },
  input:     { width: "100%", padding: "11px 14px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", fontFamily: "DM Sans, sans-serif", fontSize: 14, color: "#0f172a", outline: "none", boxSizing: "border-box" },
  eyeBtn:    { position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#64748b", display: "flex" },
  secureNote:{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b", background: "rgba(22,163,74,0.06)", borderRadius: 8, padding: "8px 12px", marginBottom: 16 },
  submitBtn: { width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "#16a34a", color: "#fff", fontFamily: "DM Sans, sans-serif", fontWeight: 700, fontSize: 15, cursor: "pointer", transition: "opacity 0.15s" },
  infoBox:   { background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#16a34a", marginBottom: 16 },
  errorBox:  { background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#dc2626", marginBottom: 16 },
  switchText:{ textAlign: "center", fontSize: 13, color: "#64748b", marginTop: 20 },
  link:      { color: "#16a34a", fontWeight: 600, textDecoration: "none" },
  resendRow: { display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 16 },
  resendBtn: { display: "flex", alignItems: "center", gap: 5, background: "none", border: "none", color: "#16a34a", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "DM Sans, sans-serif" },
  backBtn:   { display: "block", width: "100%", marginTop: 12, padding: "10px", borderRadius: 10, border: "1px solid #e2e8f0", background: "transparent", color: "#64748b", fontFamily: "DM Sans, sans-serif", fontSize: 13, cursor: "pointer" },
};

