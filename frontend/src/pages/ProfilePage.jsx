import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { updateProfile } from '../api/auth'
import { Button, Input, Select, PageHeader, Card } from '../components/ui'

const CITIES = ['Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Meru','Thika','Malindi','Kampala','Dar es Salaam','Other']

export default function ProfilePage() {
  const { user, login } = useAuth()
  const [form, setForm]   = useState({
    first_name:   user?.first_name ?? '',
    last_name:    user?.last_name  ?? '',
    home_city:    user?.home_city  ?? 'Nairobi',
    phone:        user?.phone      ?? '',
    email_alerts: user?.email_alerts ?? true,
    sms_alerts:   user?.sms_alerts   ?? false,
  })
  const [saved, setSaved] = useState(false)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const mutation = useMutation({
    mutationFn: () => updateProfile(form),
    onSuccess: () => { setSaved(true); setTimeout(() => setSaved(false), 2500) },
  })

  return (
    <div style={{ padding: '32px 36px', maxWidth: 560 }}>
      <PageHeader title="Profile" subtitle="Update your home city to personalise cost estimates." />

      <Card style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <Input label="First name" value={form.first_name} onChange={set('first_name')} />
          <Input label="Last name"  value={form.last_name}  onChange={set('last_name')}  />
        </div>
        <Input label="Email" value={user?.email ?? ''} disabled style={{ opacity: 0.5 }} />
        <Select label="Home city" value={form.home_city} onChange={set('home_city')}>
          {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Input label="Phone (for SMS alerts)" value={form.phone} onChange={set('phone')} placeholder="+254712345678" />

        <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 16 }}>
          <p style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-text-muted)', marginBottom: 12 }}>Notifications</p>
          {[
            { key: 'email_alerts', label: 'Email alerts' },
            { key: 'sms_alerts',   label: 'SMS alerts (requires phone number)' },
          ].map(({ key, label }) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, cursor: 'pointer', fontSize: 14 }}>
              <input type="checkbox" checked={form[key]} onChange={set(key)} style={{ width: 16, height: 16, accentColor: 'var(--color-accent)' }} />
              {label}
            </label>
          ))}
        </div>

        <Button
          onClick={() => mutation.mutate()}
          loading={mutation.isPending}
          style={{ alignSelf: 'flex-start' }}
        >
          {saved ? '✓ Saved!' : 'Save changes'}
        </Button>
      </Card>
    </div>
  )
}