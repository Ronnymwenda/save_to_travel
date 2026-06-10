/**
 * LandingPage — Public page visible before login
 * Shows destinations, AI offers, and hero section.
 * Redirects to login when user tries to plan a trip.
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  MapPin, BrainCircuit, PiggyBank, Bell,
  Search, Calendar, Star, ArrowRight, Plane
} from 'lucide-react'
import axios from 'axios'
import AIChatBot from '../components/ui/AIChatBot'

// Fetch public destinations without auth token
const fetchPublicDestinations = (params = {}) =>
  axios.get('/api/v1/destinations/public/', { params })

const FILTERS = [
  { label: 'All',      params: {} },
  { label: 'Beach',    params: { trip_type: 'beach' } },
  { label: 'Safari',   params: { trip_type: 'safari' } },
  { label: 'City',     params: { trip_type: 'city' } },
  { label: 'Cultural', params: { trip_type: 'cultural' } },
  { label: 'Adventure',params: { trip_type: 'adventure' } },
]

function formatKSH(n) {
  return `ksh ${Number(n).toLocaleString()}`
}

export default function LandingPage() {
  const navigate = useNavigate()
  const [activeFilter, setActiveFilter] = useState(0)
  const [search, setSearch] = useState('')

  const filterParams = {
    ...FILTERS[activeFilter].params,
    ...(search ? { search } : {}),
  }

  const { data, isLoading } = useQuery({
    queryKey: ['public-destinations', filterParams],
    queryFn: () => fetchPublicDestinations(filterParams),
  })

  const destinations = data?.data?.results ?? data?.data ?? []

  const handlePlan = (destId) => {
    navigate('/login', { state: { message: 'Sign in to plan your trip with AI' } })
  }

  return (
    <div style={styles.page}>

      {/* ── Navbar ── */}
      <nav style={styles.nav}>
        <div style={styles.navBrand}>
          <div style={styles.navLogo}><Plane size={18} /></div>
          <span style={styles.navName}>Save to Travel</span>
        </div>
        <div style={styles.navActions}>
          <button style={styles.loginBtn} onClick={() => navigate('/login')}>
            Sign in
          </button>
          <button style={styles.signupBtn} onClick={() => navigate('/register')}>
            Get started free
          </button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <div style={styles.hero}>
        <div style={styles.heroContent}>
          <div style={styles.heroBadge}>
            <Star size={12} style={{ color: '#f59e0b' }} />
            AI-Powered Travel Savings for East Africa
          </div>
          <h1 style={styles.heroTitle}>
            Plan your dream trip.<br />
            <span style={styles.heroAccent}>Save smarter.</span> Travel sooner.
          </h1>
          <p style={styles.heroSub}>
            Browse 100+ East African destinations, get an AI saving plan
            tailored to your budget, and track your progress every day.
          </p>
          <div style={styles.heroButtons}>
            <button style={styles.heroCta} onClick={() => navigate('/register')}>
              Start saving for free
              <ArrowRight size={16} />
            </button>
            <button style={styles.heroSecondary} onClick={() => navigate('/login')}>
              Sign in
            </button>
          </div>
        </div>

        {/* Stats */}
        <div style={styles.stats}>
          {[
            { value: '100+', label: 'Destinations' },
            { value: 'AI',   label: 'Powered planner' },
            { value: 'M-Pesa', label: 'Payments' },
            { value: 'Free', label: 'To get started' },
          ].map(s => (
            <div key={s.label} style={styles.stat}>
              <div style={styles.statValue}>{s.value}</div>
              <div style={styles.statLabel}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── How it works ── */}
      <div style={styles.howSection}>
        <h2 style={styles.sectionTitle}>How it works</h2>
        <div style={styles.steps}>
          {[
            { icon: MapPin,       num: '1', title: 'Browse destinations', desc: 'Explore 100+ East African destinations with real prices from your home city.' },
            { icon: BrainCircuit, num: '2', title: 'Get an AI plan',      desc: 'Tell the AI your dates and budget. It builds a personalised saving schedule.' },
            { icon: PiggyBank,    num: '3', title: 'Save toward your trip',desc: 'Log contributions via M-Pesa or bank. Track progress in real time.' },
            { icon: Bell,         num: '4', title: 'Smart alerts',         desc: 'Get notified on milestones, pace warnings, and the best time to book.' },
          ].map(step => (
            <div key={step.num} style={styles.step}>
              <div style={styles.stepIcon}>
                <step.icon size={22} style={{ color: 'var(--color-accent)' }} />
              </div>
              <div style={styles.stepNum}>{step.num}</div>
              <h3 style={styles.stepTitle}>{step.title}</h3>
              <p style={styles.stepDesc}>{step.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Destinations ── */}
      <div style={styles.destSection}>
        <div style={styles.destHeader}>
          <h2 style={styles.sectionTitle}>Browse destinations</h2>
          <p style={styles.sectionSub}>
            Real places, real prices, AI-powered insights
          </p>
        </div>

        {/* Search */}
        <div style={styles.searchWrap}>
          <Search size={16} style={styles.searchIcon} />
          <input
            style={styles.searchInput}
            placeholder="Search destinations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Filter chips */}
        <div style={styles.chips}>
          {FILTERS.map((f, i) => (
            <button
              key={f.label}
              style={{ ...styles.chip, ...(activeFilter === i ? styles.chipActive : {}) }}
              onClick={() => setActiveFilter(i)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Grid */}
        {isLoading ? (
          <div style={styles.grid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={styles.skeletonCard}>
                <div style={styles.skeletonPhoto} />
                <div style={{ padding: 16 }}>
                  <div style={styles.skeletonLine} />
                  <div style={{ ...styles.skeletonLine, width: '60%', marginTop: 8 }} />
                </div>
              </div>
            ))}
          </div>
        ) : destinations.length === 0 ? (
          <div style={styles.empty}>
            <MapPin size={32} style={{ color: 'var(--color-text-muted)', marginBottom: 12 }} />
            <p>No destinations found. Try a different search.</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {destinations.map(dest => (
              <PublicDestinationCard
                key={dest.id}
                destination={dest}
                onPlan={() => handlePlan(dest.id)}
              />
            ))}
          </div>
        )}

        {/* CTA after destinations */}
        <div style={styles.bottomCta}>
          <h3 style={styles.bottomCtaTitle}>Ready to start saving?</h3>
          <p style={styles.bottomCtaSub}>
            Create a free account and get your AI saving plan in 2 minutes.
          </p>
          <button style={styles.heroCta} onClick={() => navigate('/register')}>
            Create free account <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* ── Footer ── */}
      <footer style={styles.footer}>
        <div style={styles.footerBrand}>
          <Plane size={16} style={{ color: 'var(--color-accent)' }} />
          <span>Save to Travel</span>
        </div>
        <p style={styles.footerText}>
          East African Travel Savings Platform · Built for East African travellers
        </p>
      </footer>
      <AIChatBot isLoggedIn={false} />
    </div>
  )
}

function PublicDestinationCard({ destination: d, onPlan }) {
  const [hovered, setHovered] = useState(false)

  const TRIP_COLORS = {
    beach:     '#2563eb',
    safari:    '#d97706',
    city:      '#7c3aed',
    cultural:  '#d97706',
    adventure: '#dc2626',
  }
  const color = TRIP_COLORS[d.trip_type] ?? '#64748b'

  return (
    <div
      style={{
        ...styles.card,
        ...(hovered ? styles.cardHover : {}),
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Photo */}
      <div style={styles.photoWrap}>
        {d.photo_url
          ? <img src={d.photo_url} alt={d.name} style={styles.photo} />
          : (
            <div style={styles.photoPlaceholder}>
              <MapPin size={32} style={{ color: '#94a3b8' }} />
            </div>
          )
        }
        <span style={{ ...styles.typeBadge, background: `${color}22`, color }}>
          {d.trip_type.charAt(0).toUpperCase() + d.trip_type.slice(1)}
        </span>
      </div>

      {/* Body */}
      <div style={styles.cardBody}>
        <div style={styles.cardTop}>
          <div>
            <h3 style={styles.cardName}>{d.name}</h3>
            <div style={styles.cardLocation}>
              <MapPin size={11} style={{ marginRight: 3 }} />
              {d.city ? `${d.city}, ${d.country}` : d.country}
            </div>
          </div>
          <div style={styles.cardCost}>
            <div style={styles.costAmount}>{formatKSH(d.estimated_total_kes)}</div>
            <div style={styles.costLabel}>est. 1 person</div>
          </div>
        </div>

        <div style={styles.seasonRow}>
          <Calendar size={12} style={{ color: 'var(--color-accent)', marginRight: 5 }} />
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
            Best: <strong style={{ color: 'var(--color-text)' }}>{d.best_season}</strong>
          </span>
        </div>

        {d.ai_insight && (
          <div style={styles.insight}>
            <Star size={10} style={{ color: '#d97706', flexShrink: 0, marginTop: 2 }} />
            <span>{d.ai_insight}</span>
          </div>
        )}

        <button style={styles.planBtn} onClick={onPlan}>
          <BrainCircuit size={14} />
          Plan this trip with AI
        </button>
      </div>
    </div>
  )
}

const styles = {
  page:        { minHeight: '100vh', background: '#f0f4f8', color: '#0f172a' },
  // Navbar
  nav:         { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 40px', background: '#ffffff', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 100 },
  navBrand:    { display: 'flex', alignItems: 'center', gap: 10 },
  navLogo:     { width: 36, height: 36, borderRadius: 10, background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' },
  navName:     { fontFamily: 'Fraunces, serif', fontWeight: 700, fontSize: 18, color: '#0f172a' },
  navActions:  { display: 'flex', gap: 12 },
  loginBtn:    { padding: '8px 20px', borderRadius: 8, border: '1px solid #e2e8f0', background: 'transparent', color: '#0f172a', fontFamily: 'DM Sans, sans-serif', fontWeight: 500, fontSize: 14, cursor: 'pointer' },
  signupBtn:   { padding: '8px 20px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontFamily: 'DM Sans, sans-serif', fontWeight: 600, fontSize: 14, cursor: 'pointer' },
  // Hero
  hero:        { background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', color: '#fff', padding: '80px 40px 60px' },
  heroContent: { maxWidth: 700, margin: '0 auto', textAlign: 'center' },
  heroBadge:   { display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 20, padding: '4px 14px', fontSize: 12, fontWeight: 600, marginBottom: 24 },
  heroTitle:   { fontFamily: 'Fraunces, serif', fontSize: 48, fontWeight: 700, lineHeight: 1.15, marginBottom: 20 },
  heroAccent:  { color: '#4ade80' },
  heroSub:     { fontSize: 17, color: '#94a3b8', lineHeight: 1.7, marginBottom: 36 },
  heroButtons: { display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' },
  heroCta:     { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '13px 28px', borderRadius: 10, border: 'none', background: '#16a34a', color: '#fff', fontFamily: 'DM Sans, sans-serif', fontWeight: 700, fontSize: 15, cursor: 'pointer' },
  heroSecondary:{ padding: '13px 28px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: '#fff', fontFamily: 'DM Sans, sans-serif', fontWeight: 500, fontSize: 15, cursor: 'pointer' },
  // Stats
  stats:       { display: 'flex', justifyContent: 'center', gap: 48, marginTop: 56, flexWrap: 'wrap' },
  stat:        { textAlign: 'center' },
  statValue:   { fontFamily: 'Fraunces, serif', fontSize: 28, fontWeight: 700, color: '#4ade80' },
  statLabel:   { fontSize: 13, color: '#94a3b8', marginTop: 4 },
  // How it works
  howSection:  { padding: '80px 40px', background: '#ffffff' },
  sectionTitle:{ fontFamily: 'Fraunces, serif', fontSize: 32, fontWeight: 700, textAlign: 'center', marginBottom: 12 },
  sectionSub:  { color: '#64748b', textAlign: 'center', fontSize: 15, marginBottom: 40 },
  steps:       { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 32, maxWidth: 1000, margin: '0 auto' },
  step:        { textAlign: 'center', padding: 24 },
  stepIcon:    { width: 56, height: 56, borderRadius: '50%', background: 'rgba(22,163,74,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' },
  stepNum:     { fontSize: 12, fontWeight: 700, color: '#16a34a', letterSpacing: '0.1em', marginBottom: 8 },
  stepTitle:   { fontFamily: 'Fraunces, serif', fontSize: 17, fontWeight: 600, marginBottom: 8 },
  stepDesc:    { fontSize: 14, color: '#64748b', lineHeight: 1.6 },
  // Destinations section
  destSection: { padding: '80px 40px', maxWidth: 1200, margin: '0 auto' },
  destHeader:  { textAlign: 'center', marginBottom: 32 },
  searchWrap:  { position: 'relative', maxWidth: 420, margin: '0 auto 16px' },
  searchIcon:  { position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' },
  searchInput: { width: '100%', padding: '10px 14px 10px 38px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', fontFamily: 'DM Sans, sans-serif', fontSize: 14, outline: 'none', color: '#0f172a' },
  chips:       { display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 32 },
  chip:        { padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 500, background: '#fff', border: '1px solid #e2e8f0', color: '#64748b', cursor: 'pointer', transition: 'all 0.15s' },
  chipActive:  { background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.4)', color: '#16a34a' },
  grid:        { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 },
  skeletonCard:{ background: '#fff', borderRadius: 16, overflow: 'hidden', border: '1px solid #e2e8f0' },
  skeletonPhoto:{ height: 160, background: 'linear-gradient(90deg, #f0f4f8 25%, #e2e8f0 50%, #f0f4f8 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' },
  skeletonLine:{ height: 14, background: '#f0f4f8', borderRadius: 6, width: '80%' },
  empty:       { textAlign: 'center', padding: '60px 24px', color: '#64748b' },
  // Destination card
  card:        { background: '#fff', borderRadius: 16, overflow: 'hidden', border: '1px solid #e2e8f0', transition: 'transform 0.15s, box-shadow 0.15s' },
  cardHover:   { transform: 'translateY(-4px)', boxShadow: '0 12px 32px rgba(0,0,0,0.1)' },
  photoWrap:   { position: 'relative', height: 180 },
  photo:       { width: '100%', height: '100%', objectFit: 'cover' },
  photoPlaceholder: { width: '100%', height: '100%', background: '#f0f4f8', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  typeBadge:   { position: 'absolute', top: 10, left: 10, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700 },
  cardBody:    { padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 8 },
  cardTop:     { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cardName:    { fontFamily: 'Fraunces, serif', fontSize: 16, fontWeight: 600, marginBottom: 2 },
  cardLocation:{ display: 'flex', alignItems: 'center', fontSize: 12, color: '#64748b' },
  cardCost:    { textAlign: 'right', flexShrink: 0 },
  costAmount:  { fontWeight: 700, fontSize: 14, color: '#16a34a' },
  costLabel:   { fontSize: 10, color: '#64748b' },
  seasonRow:   { display: 'flex', alignItems: 'center' },
  insight:     { display: 'flex', gap: 6, fontSize: 11, color: '#64748b', background: '#f8fafc', borderRadius: 8, padding: '6px 10px' },
  planBtn:     { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '9px', borderRadius: 10, border: 'none', background: '#16a34a', color: '#fff', fontFamily: 'DM Sans, sans-serif', fontWeight: 600, fontSize: 13, cursor: 'pointer', marginTop: 4 },
  // Bottom CTA
  bottomCta:   { textAlign: 'center', marginTop: 60, padding: '48px', background: '#fff', borderRadius: 20, border: '1px solid #e2e8f0' },
  bottomCtaTitle:{ fontFamily: 'Fraunces, serif', fontSize: 28, fontWeight: 700, marginBottom: 12 },
  bottomCtaSub:{ color: '#64748b', fontSize: 15, marginBottom: 24 },
  // Footer
  footer:      { background: '#1e293b', color: '#94a3b8', padding: '32px 40px', textAlign: 'center' },
  footerBrand: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8, color: '#fff', fontFamily: 'Fraunces, serif', fontSize: 16, fontWeight: 700 },
  footerText:  { fontSize: 13 },
}