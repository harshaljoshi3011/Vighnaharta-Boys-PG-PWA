import { useState, type FormEvent } from 'react'
import { Bell, Building2, Check, Mail, MapPin, Phone, Save, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { PROPERTIES, type AppSettings } from '../data'
import { PageHeader, Toggle } from '../components/ui'

export default function SettingsPage({ settings, onSave, notify }: { settings: AppSettings; onSave: (settings: AppSettings) => void; notify: (message: string) => void }) {
  const [draft, setDraft] = useState(settings)
  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => setDraft(current => ({ ...current, [key]: value }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSave(draft)
    notify('Workspace settings saved')
  }

  return (
    <>
      <PageHeader eyebrow="Workspace administration" title="Settings" description="Manage your profile, property information, and notifications." />
      <div className="settings-layout">
        <form className="settings-main" onSubmit={submit}>
          <section className="panel settings-card">
            <div className="settings-card-heading"><span className="settings-heading-icon"><UserRound size={20} /></span><div><h2>Owner profile</h2><p>The owner’s contact information for this workspace.</p></div></div>
            <div className="form-grid">
              <label className="form-field"><span>Owner name</span><input className="form-control" value={draft.managerName} onChange={event => update('managerName', event.target.value)} required /></label>
              <label className="form-field"><span>Email address (optional)</span><div className="input-with-icon"><Mail size={16} /><input className="form-control" type="email" value={draft.email} onChange={event => update('email', event.target.value)} /></div></label>
              <label className="form-field"><span>Phone number</span><div className="input-with-icon"><Phone size={16} /><input className="form-control" value={draft.phone} onChange={event => update('phone', event.target.value)} required /></div></label>
              <label className="form-field"><span>Office address</span><div className="input-with-icon"><MapPin size={16} /><input className="form-control" value={draft.address} onChange={event => update('address', event.target.value)} required /></div></label>
            </div>
          </section>

          <section className="panel settings-card">
            <div className="settings-card-heading"><span className="settings-heading-icon settings-heading-lavender"><Bell size={20} /></span><div><h2>Notifications</h2><p>Choose which updates you want to receive.</p></div></div>
            <div className="preference-list">
              <div><span><strong>Rent payment reminders</strong><small>Get notified when a tenant’s rent is due.</small></span><Toggle label="Rent payment reminders" checked={draft.rentReminders} onChange={value => update('rentReminders', value)} /></div>
              <div><span><strong>Inquiry alerts</strong><small>Receive an alert for every new admission inquiry.</small></span><Toggle label="Inquiry alerts" checked={draft.inquiryAlerts} onChange={value => update('inquiryAlerts', value)} /></div>
            </div>
          </section>

          <div className="settings-save-bar"><span>{dirty ? 'You have unsaved changes.' : 'All changes are saved.'}</span><button className="button button-primary" type="submit" disabled={!dirty}><Save size={16} /> Save changes</button></div>
        </form>

        <aside className="settings-sidebar">
          <section className="panel plan-card">
            <span className="plan-icon"><Sparkles size={24} /></span><span className="plan-label">Vighnaharta Pro</span><h3>Everything your PG needs</h3><p>One workspace for residents, rooms, rent, and support.</p>
            <ul><li><Check size={15} /> Unlimited tenants</li><li><Check size={15} /> Rent & occupancy summaries</li><li><Check size={15} /> Inquiry follow-ups</li><li><Check size={15} /> Room & bed management</li></ul>
            <span className="plan-status"><ShieldCheck size={14} /> Active workspace</span>
          </section>
          <section className="panel settings-properties"><h3>Managed properties</h3>{PROPERTIES.map(property => <div key={property.name}><span className={`property-icon property-icon-${property.color}`}><Building2 size={18} /></span><span><strong>{property.name}</strong><small>{property.gender} PG · Bengaluru</small></span></div>)}</section>
        </aside>
      </div>
    </>
  )
}
