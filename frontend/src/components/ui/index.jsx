/**
 * Shared UI primitives
 * All styled with inline styles against CSS variables for theme consistency.
 */

// ── Button ─────────────────────────────────────────────────────────────────
export function Button({ children, variant = 'primary', size = 'md', loading, style, ...props }) {
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    border: 'none',
    borderRadius: 10,
    fontFamily: 'DM Sans, sans-serif',
    fontWeight: 600,
    cursor: props.disabled || loading ? 'not-allowed' : 'pointer',
    opacity: props.disabled || loading ? 0.5 : 1,
    transition: 'all 0.15s',
  }
  const sizes = {
    sm: { padding: '6px 14px', fontSize: 13 },
    md: { padding: '10px 20px', fontSize: 14 },
    lg: { padding: '13px 28px', fontSize: 15 },
  }
  const variants = {
    primary:   { background: 'var(--color-accent)', color: '#0f1117' },
    secondary: { background: 'var(--color-surface-raised)', color: 'var(--color-text)', border: '1px solid var(--color-border)' },
    danger:    { background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' },
    ghost:     { background: 'transparent', color: 'var(--color-text-muted)' },
  }
  return (
    <button style={{ ...base, ...sizes[size], ...variants[variant], ...style }} {...props}>
      {loading ? <span style={spinnerStyle} /> : children}
    </button>
  )
}

// ── Card ───────────────────────────────────────────────────────────────────
export function Card({ children, style, hover, ...props }) {
  return (
    <div
      style={{
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 16,
        ...(hover ? { cursor: 'pointer', transition: 'border-color 0.15s, transform 0.15s' } : {}),
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
}

// ── Badge / Chip ───────────────────────────────────────────────────────────
export function Badge({ children, color = 'green', style }) {
  const colors = {
    green:  { background: 'rgba(34,197,94,0.12)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.2)' },
    amber:  { background: 'rgba(245,158,11,0.12)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.2)' },
    blue:   { background: 'rgba(59,130,246,0.12)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.2)' },
    red:    { background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' },
    purple: { background: 'rgba(139,92,246,0.12)', color: '#8b5cf6', border: '1px solid rgba(139,92,246,0.2)' },
    gray:   { background: 'rgba(107,114,128,0.12)', color: '#6b7280', border: '1px solid rgba(107,114,128,0.2)' },
  }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
      ...colors[color], ...style,
    }}>
      {children}
    </span>
  )
}

// ── Progress Bar ───────────────────────────────────────────────────────────
export function ProgressBar({ value = 0, max = 100, color = 'var(--color-accent)', height = 8 }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  return (
    <div style={{ background: 'var(--color-border)', borderRadius: 99, height, overflow: 'hidden' }}>
      <div style={{
        height: '100%',
        width: `${pct}%`,
        background: color,
        borderRadius: 99,
        transition: 'width 0.4s ease',
      }} />
    </div>
  )
}

// ── Input ──────────────────────────────────────────────────────────────────
export function Input({ label, error, style, ...props }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-muted)' }}>{label}</label>}
      <input
        style={{
          background: 'var(--color-surface-raised)',
          border: `1px solid ${error ? '#ef4444' : 'var(--color-border)'}`,
          borderRadius: 10,
          padding: '10px 14px',
          color: 'var(--color-text)',
          fontFamily: 'DM Sans, sans-serif',
          fontSize: 14,
          outline: 'none',
          width: '100%',
          ...style,
        }}
        {...props}
      />
      {error && <span style={{ fontSize: 12, color: '#ef4444' }}>{error}</span>}
    </div>
  )
}

// ── Select ─────────────────────────────────────────────────────────────────
export function Select({ label, error, children, style, ...props }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-muted)' }}>{label}</label>}
      <select
        style={{
          background: 'var(--color-surface-raised)',
          border: `1px solid ${error ? '#ef4444' : 'var(--color-border)'}`,
          borderRadius: 10,
          padding: '10px 14px',
          color: 'var(--color-text)',
          fontFamily: 'DM Sans, sans-serif',
          fontSize: 14,
          outline: 'none',
          width: '100%',
          cursor: 'pointer',
          ...style,
        }}
        {...props}
      >
        {children}
      </select>
      {error && <span style={{ fontSize: 12, color: '#ef4444' }}>{error}</span>}
    </div>
  )
}

// ── Section heading ────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: 'var(--color-text)', marginBottom: 4 }}>{title}</h1>
        {subtitle && <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

// ── Empty state ────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '60px 24px' }}>
      {Icon && (
        <div style={{
          width: 56, height: 56, borderRadius: '50%',
          background: 'var(--color-surface-raised)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 16px', color: 'var(--color-text-muted)',
        }}>
          <Icon size={24} />
        </div>
      )}
      <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{title}</h3>
      {description && <p style={{ color: 'var(--color-text-muted)', fontSize: 14, marginBottom: 20 }}>{description}</p>}
      {action}
    </div>
  )
}

// ── Loading skeleton ───────────────────────────────────────────────────────
export function Skeleton({ width = '100%', height = 20, style }) {
  return (
    <div style={{
      width, height,
      background: 'linear-gradient(90deg, var(--color-surface) 25%, var(--color-surface-raised) 50%, var(--color-surface) 75%)',
      backgroundSize: '200% 100%',
      animation: 'shimmer 1.4s infinite',
      borderRadius: 8,
      ...style,
    }} />
  )
}

// ── Spinner styles ─────────────────────────────────────────────────────────
const spinnerStyle = {
  display: 'inline-block',
  width: 16,
  height: 16,
  border: '2px solid currentColor',
  borderTopColor: 'transparent',
  borderRadius: '50%',
  animation: 'spin 0.7s linear infinite',
}