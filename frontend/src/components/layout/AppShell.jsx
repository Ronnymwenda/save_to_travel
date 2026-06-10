import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Map, BrainCircuit, PiggyBank, Bell, Wallet, User, LogOut, Plane, Shield } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getAlerts } from '../../api/alerts'
import AIChatBot from '../ui/AIChatBot'

const NAV = [
  { to: '/app/destinations', icon: Map,          label: 'Destinations' },
  { to: '/app/planner',      icon: BrainCircuit, label: 'AI Planner'  },
  { to: '/app/tracker',      icon: PiggyBank,    label: 'Tracker'     },
  { to: '/app/wallet',       icon: Wallet,       label: 'Wallet'      },
  { to: '/app/alerts',       icon: Bell,         label: 'Alerts'      },
]

export default function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const { data: alertsData } = useQuery({
    queryKey: ['alerts', { unreadOnly: true }],
    queryFn: () => getAlerts(true),
    select: (res) => res.data?.results ?? res.data ?? [],
    refetchInterval: 30000,
  })

  const unreadCount = alertsData?.filter(a => !a.is_read).length ?? 0

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--color-bg)' }}>
      {/* Sidebar */}
      <aside style={{
        width: 240,
        background: '#1e293b',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        position: 'fixed',
        top: 0,
        left: 0,
        height: '100vh',
        zIndex: 100,
      }}>
        {/* Brand */}
        <div style={{ padding: '24px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Plane size={18} color='#fff' />
            </div>
            <div>
              <div style={{ fontFamily: 'Fraunces, serif', fontWeight: 700, fontSize: 16, color: '#fff' }}>Save to Travel</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>Save. Plan. Go.</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 10,
                textDecoration: 'none',
                fontSize: 14,
                fontWeight: 500,
                fontFamily: 'DM Sans, sans-serif',
                color: isActive ? '#fff' : '#94a3b8',
                background: isActive ? '#16a34a' : 'transparent',
                transition: 'all 0.15s',
                position: 'relative',
              })}
            >
              <Icon size={18} />
              {label}
              {label === 'Alerts' && unreadCount > 0 && (
                <span style={{
                  marginLeft: 'auto',
                  background: '#dc2626',
                  color: '#fff',
                  borderRadius: 10,
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '1px 6px',
                  minWidth: 18,
                  textAlign: 'center',
                }}>
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        {/* Admin link - only for superusers */}
        {user?.is_staff && (
          <NavLink
            to="/app/admin"
            style={({ isActive }) => ({
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 10,
              textDecoration: "none",
              fontSize: 14,
              fontWeight: 500,
              fontFamily: "DM Sans, sans-serif",
              color: isActive ? "#fff" : "#94a3b8",
              background: isActive ? "#1e293b" : "transparent",
              border: "1px solid rgba(255,255,255,0.1)",
              marginTop: 8,
            })}
          >
            <Shield size={18} />
            Admin Panel
          </NavLink>
        )}
        </nav>

        {/* User */}
        <div style={{ padding: '16px 12px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>
                {user?.first_name?.[0] || user?.email?.[0] || 'U'}
              </span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.first_name} {user?.last_name}
              </div>
              <div style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.home_city}
              </div>
            </div>
            <button
              onClick={() => navigate('/app/profile')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', padding: 4 }}
              title="Profile"
            >
              <User size={16} />
            </button>
            <button
              onClick={handleLogout}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', padding: 4 }}
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ marginLeft: 240, flex: 1, minHeight: '100vh', overflow: 'auto' }}>
        <Outlet />
      </main>

      {/* AI Chatbot */}
      <AIChatBot />
    </div>
  )
}
