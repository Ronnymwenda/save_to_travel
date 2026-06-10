/**
 * ForgotPasswordPage - 3 step password reset
 * Step 1: Enter email
 * Step 2: Enter OTP
 * Step 3: Set new password
 */
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Plane, Mail, Eye, EyeOff, RefreshCw, Lock } from "lucide-react";
import axios from "axios";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep]         = useState("email");
  const [email, setEmail]       = useState("");
  const [userId, setUserId]     = useState(null);
  const [otp, setOtp]           = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [resending, setResending] = useState(false);
  const [resent, setResent]     = useState(false);

  // Step 1 — send OTP
  const handleEmail = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const resp = await axios.post("/api/v1/auth/forgot-password/", { email });
      setUserId(resp.data.user_id);
      setStep("otp");
    } catch (err) {
      setError(err.response?.data?.detail || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2 — verify OTP
  const handleOtp = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await axios.post("/api/v1/auth/verify-reset-otp/", {
        user_id: userId,
        code: otp,
      });
      setStep("reset");
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  // Step 3 — set new password
  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await axios.post("/api/v1/auth/reset-password/", {
        user_id:          userId,
        new_password:     newPassword,
        confirm_password: confirmPassword,
      });
      setStep("success");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to reset password.");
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
        purpose: "password_reset",
      });
      setResent(true);
    } catch {
      setError("Failed to resend. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const STEPS = ["email", "otp", "reset", "success"];
  const currentStep = STEPS.indexOf(step) + 1;

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {/* Brand */}
        <div style={styles.brand}>
          <div style={styles.brandIcon}><Plane size={20} color="#fff" /></div>
          <div>
            <div style={styles.brandName}>Save to Travel</div>
            <div style={styles.brandSub}>Password recovery</div>
          </div>
        </div>

        {/* Progress indicator */}
        {step !== "success" && (
          <div style={styles.progress}>
            {["Email", "Verify", "Reset"].map((label, i) => (
              <div key={label} style={styles.progressStep}>
                <div style={{
                  ...styles.progressDot,
                  background: currentStep > i + 1 ? "#16a34a" : currentStep === i + 1 ? "#16a34a" : "#e2e8f0",
                  color: currentStep >= i + 1 ? "#fff" : "#94a3b8",
                }}>
                  {currentStep > i + 1 ? "✓" : i + 1}
                </div>
                <span style={{
                  ...styles.progressLabel,
                  color: currentStep >= i + 1 ? "#0f172a" : "#94a3b8",
                }}>
                  {label}
                </span>
                {i < 2 && <div style={{ ...styles.progressLine, background: currentStep > i + 1 ? "#16a34a" : "#e2e8f0" }} />}
              </div>
            ))}
          </div>
        )}

        {/* Step 1 — Email */}
        {step === "email" && (
          <>
            <div style={styles.stepIcon}><Mail size={26} color="#16a34a" /></div>
            <h2 style={styles.title}>Forgot your password?</h2>
            <p style={styles.subtitle}>
              Enter your email address and we will send you a verification code to reset your password.
            </p>

            {error && <div style={styles.errorBox}>{error}</div>}

            <form onSubmit={handleEmail}>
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
              <button style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }} disabled={loading}>
                {loading ? "Sending code..." : "Send reset code"}
              </button>
            </form>

            <p style={styles.switchText}>
              Remember your password?{" "}
              <Link to="/login" style={styles.link}>Sign in</Link>
            </p>
          </>
        )}

        {/* Step 2 — OTP */}
        {step === "otp" && (
          <>
            <div style={styles.stepIcon}><Mail size={26} color="#16a34a" /></div>
            <h2 style={styles.title}>Check your email</h2>
            <p style={styles.subtitle}>
              We sent a 6-digit reset code to <strong>{email}</strong>
            </p>

            {error && <div style={styles.errorBox}>{error}</div>}
            {resent && <div style={styles.infoBox}>✓ New code sent to {email}</div>}

            <form onSubmit={handleOtp}>
              <div style={styles.field}>
                <label style={styles.label}>6-digit reset code</label>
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
                {loading ? "Verifying..." : "Verify code"}
              </button>
            </form>

            <div style={styles.resendRow}>
              <span style={{ fontSize: 13, color: "#64748b" }}>Did not receive the code?</span>
              <button style={styles.resendBtn} onClick={handleResend} disabled={resending}>
                <RefreshCw size={13} />
                {resending ? "Sending..." : "Resend code"}
              </button>
            </div>

            <button style={styles.backBtn} onClick={() => { setStep("email"); setOtp(""); setError(""); }}>
              ← Back
            </button>
          </>
        )}

        {/* Step 3 — New password */}
        {step === "reset" && (
          <>
            <div style={styles.stepIcon}><Lock size={26} color="#16a34a" /></div>
            <h2 style={styles.title}>Set new password</h2>
            <p style={styles.subtitle}>
              Choose a strong password for your Save to Travel account.
            </p>

            {error && <div style={styles.errorBox}>{error}</div>}

            <form onSubmit={handleReset}>
              <div style={styles.field}>
                <label style={styles.label}>New password</label>
                <div style={{ position: "relative" }}>
                  <input
                    style={{ ...styles.input, paddingRight: 44 }}
                    type={showPass ? "text" : "password"}
                    placeholder="Min 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    autoFocus
                  />
                  <button type="button" style={styles.eyeBtn} onClick={() => setShowPass(!showPass)}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Confirm new password</label>
                <div style={{ position: "relative" }}>
                  <input
                    style={{ ...styles.input, paddingRight: 44 }}
                    type={showConfirm ? "text" : "password"}
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <button type="button" style={styles.eyeBtn} onClick={() => setShowConfirm(!showConfirm)}>
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Password strength indicator */}
              {newPassword && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", gap: 4, marginBottom: 4 }}>
                    {[1,2,3,4].map(i => (
                      <div key={i} style={{
                        flex: 1, height: 3, borderRadius: 2,
                        background: newPassword.length >= i * 2 + 4
                          ? i <= 2 ? "#d97706" : "#16a34a"
                          : "#e2e8f0",
                        transition: "background 0.2s",
                      }} />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: "#64748b" }}>
                    {newPassword.length < 8 ? "Too short" : newPassword.length < 12 ? "Good" : "Strong"}
                  </span>
                </div>
              )}

              <button
                style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }}
                disabled={loading}
              >
                {loading ? "Resetting..." : "Reset password"}
              </button>
            </form>
          </>
        )}

        {/* Success */}
        {step === "success" && (
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
            <h2 style={styles.title}>Password reset!</h2>
            <p style={styles.subtitle}>
              Your password has been reset successfully. You can now sign in with your new password.
              A confirmation email has been sent to <strong>{email}</strong>.
            </p>
            <button
              style={{ ...styles.submitBtn, marginTop: 8 }}
              onClick={() => navigate("/login")}
            >
              Sign in now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page:          { minHeight: "100vh", background: "var(--color-bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 },
  card:          { background: "#fff", borderRadius: 20, padding: 40, width: "100%", maxWidth: 420, boxShadow: "0 4px 24px rgba(0,0,0,0.08)", border: "1px solid #e2e8f0" },
  brand:         { display: "flex", alignItems: "center", gap: 12, marginBottom: 24 },
  brandIcon:     { width: 44, height: 44, borderRadius: 12, background: "#16a34a", display: "flex", alignItems: "center", justifyContent: "center" },
  brandName:     { fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: "#0f172a" },
  brandSub:      { fontSize: 12, color: "#64748b" },
  progress:      { display: "flex", alignItems: "center", marginBottom: 28 },
  progressStep:  { display: "flex", alignItems: "center", gap: 6 },
  progressDot:   { width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 },
  progressLabel: { fontSize: 12, fontWeight: 500, whiteSpace: "nowrap" },
  progressLine:  { flex: 1, height: 2, minWidth: 20, margin: "0 6px" },
  stepIcon:      { width: 56, height: 56, borderRadius: 16, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" },
  title:         { fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700, color: "#0f172a", marginBottom: 6, textAlign: "center" },
  subtitle:      { fontSize: 14, color: "#64748b", marginBottom: 24, lineHeight: 1.6, textAlign: "center" },
  field:         { marginBottom: 16 },
  label:         { display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 },
  input:         { width: "100%", padding: "11px 14px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", fontFamily: "DM Sans, sans-serif", fontSize: 14, color: "#0f172a", outline: "none", boxSizing: "border-box" },
  eyeBtn:        { position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#64748b", display: "flex" },
  submitBtn:     { width: "100%", padding: "12px", borderRadius: 12, border: "none", background: "#16a34a", color: "#fff", fontFamily: "DM Sans, sans-serif", fontWeight: 700, fontSize: 15, cursor: "pointer", transition: "opacity 0.15s" },
  errorBox:      { background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#dc2626", marginBottom: 16 },
  infoBox:       { background: "rgba(22,163,74,0.08)", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#16a34a", marginBottom: 16 },
  switchText:    { textAlign: "center", fontSize: 13, color: "#64748b", marginTop: 20 },
  link:          { color: "#16a34a", fontWeight: 600, textDecoration: "none" },
  resendRow:     { display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 16 },
  resendBtn:     { display: "flex", alignItems: "center", gap: 5, background: "none", border: "none", color: "#16a34a", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "DM Sans, sans-serif" },
  backBtn:       { display: "block", width: "100%", marginTop: 12, padding: "10px", borderRadius: 10, border: "1px solid #e2e8f0", background: "transparent", color: "#64748b", fontFamily: "DM Sans, sans-serif", fontSize: 13, cursor: "pointer" },
};
