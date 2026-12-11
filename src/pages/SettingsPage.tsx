import { useState, type FormEvent } from 'react'
import { Bell, Building2, Check, Crown, KeyRound, Mail, MapPin, Phone, Plus, Save, ShieldCheck, Trash2, UserPlus, UserRound, X } from 'lucide-react'
import { PROPERTIES, normalizePhoneDigits, type AdminAccount, type AppSettings } from '../data'
import { PageHeader, Toggle } from '../components/ui'

export default function SettingsPage({
  settings,
  onSave,
  notify,
  currentAccount,
  adminAccounts = [],
  onSaveAdminAccounts,
}: {
  settings: AppSettings
  onSave: (settings: AppSettings) => void
  notify: (message: string) => void
  currentAccount?: AdminAccount
  adminAccounts?: AdminAccount[]
  onSaveAdminAccounts?: (accounts: AdminAccount[]) => void
}) {
  const [draft, setDraft] = useState(settings)
  const [showAddSubadmin, setShowAddSubadmin] = useState(false)
  const [subUsername, setSubUsername] = useState('')
  const [subName, setSubName] = useState('')
  const [subEmail, setSubEmail] = useState('')
  const [subPhone, setSubPhone] = useState('')
  const [subPassword, setSubPassword] = useState('')
  const [accountsDraft, setAccountsDraft] = useState<AdminAccount[]>(adminAccounts)
  const [accountError, setAccountError] = useState('')

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => setDraft(current => ({ ...current, [key]: value }))
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings)
  const accountsDirty = JSON.stringify(accountsDraft) !== JSON.stringify(adminAccounts)
  const isMainAdmin = currentAccount?.role === 'main_admin'

  const mainAdminAccount = accountsDraft.find(account => account.role === 'main_admin') ?? accountsDraft[0]
  const subadminAccounts = accountsDraft.filter(account => account.role === 'subadmin')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSave(draft)
    notify('Workspace settings saved')
  }

  const updateAccountField = <K extends keyof AdminAccount>(id: string, key: K, value: AdminAccount[K]) => {
    setAccountsDraft(current => current.map(account => account.id === id ? { ...account, [key]: value } : account))
    setAccountError('')
  }

  const validateAccountsList = (list: AdminAccount[]) => {
    for (const account of list) {
      if (!account.username.trim() || !account.name.trim() || !account.password.trim()) {
        return 'Every account requires a username, name, and password.'
      }
      if (account.role === 'main_admin' && normalizePhoneDigits(account.phone).length < 10) {
        return 'Main Admin mobile number must be at least 10 digits for OTP login & password reset.'
      }
    }
    const usernames = new Set(list.map(account => account.username.trim().toLowerCase()))
    if (usernames.size !== list.length) {
      return 'Usernames must be unique across all admin and subadmin accounts.'
    }
    const phones = list.map(account => normalizePhoneDigits(account.phone)).filter(digits => digits.length >= 10)
    if (new Set(phones).size !== phones.length) {
      return 'Registered mobile numbers must be unique across accounts.'
    }
    return ''
  }

  const saveAccounts = (event: FormEvent) => {
    event.preventDefault()
    if (!onSaveAdminAccounts) return
    const cleaned = accountsDraft.map(account => ({
      ...account,
      name: account.name.trim(),
      username: account.username.trim(),
      email: account.email.trim(),
      phone: account.phone.trim(),
      active: account.role === 'main_admin' ? true : account.active,
      isPermanent: account.role === 'main_admin',
    }))
    const validationError = validateAccountsList(cleaned)
    if (validationError) {
      setAccountError(validationError)
      return
    }
    onSaveAdminAccounts(cleaned)
    setAccountError('')
    notify('Admin & subadmin credentials saved')
  }

  const handleAddSubadmin = (event: FormEvent) => {
    event.preventDefault()
    if (!onSaveAdminAccounts) return
    const cleanPhone = subPhone.trim()
    if (normalizePhoneDigits(cleanPhone).length < 10) {
      setAccountError('Enter a valid 10-digit mobile number for the new subadmin (required for OTP login/reset).')
      return
    }
    if (subPassword.trim().length < 4) {
      setAccountError('Subadmin password must be at least 4 characters.')
      return
    }

    const newSubadmin: AdminAccount = {
      id: `subadmin_${Date.now()}`,
      role: 'subadmin',
      roleLabel: 'Subadmin',
      name: subName.trim(),
      username: subUsername.trim(),
      email: subEmail.trim(),
      phone: cleanPhone,
      password: subPassword.trim(),
      active: true,
    }

    const nextList = [...accountsDraft, newSubadmin]
    const validationError = validateAccountsList(nextList)
    if (validationError) {
      setAccountError(validationError)
      return
    }

    setAccountsDraft(nextList)
    onSaveAdminAccounts(nextList)
    setSubUsername('')
    setSubName('')
    setSubEmail('')
    setSubPhone('')
    setSubPassword('')
    setShowAddSubadmin(false)
    setAccountError('')
    notify(`Subadmin "${newSubadmin.name}" added`)
  }

  const handleDeleteSubadmin = (account: AdminAccount) => {
    if (account.role === 'main_admin' || !onSaveAdminAccounts) return
    if (!window.confirm(`Remove subadmin "${account.name}" (@${account.username})?`)) return
    const nextList = accountsDraft.filter(item => item.id !== account.id)
    setAccountsDraft(nextList)
    onSaveAdminAccounts(nextList)
    setAccountError('')
    notify(`Subadmin "${account.name}" removed`)
  }

  return (
    <>
      <PageHeader eyebrow="Admin profile & settings" title="Settings" description="Manage your permanent Main Admin login, subadmin access, property details, and notifications." />
      <div className="settings-layout">
        <div className="settings-main">
          {isMainAdmin && mainAdminAccount && (
            <section className="panel settings-card" id="admin-profile">
              <div className="settings-card-heading">
                <span className="settings-heading-icon"><KeyRound size={20} /></span>
                <div>
                  <h2>Main Admin &amp; Subadmins</h2>
                  <p>Permanent Main Admin profile and subadmin logins (Password + Mobile OTP).</p>
                </div>
                <button
                  type="button"
                  className="button button-small button-primary admin-add-sub-btn"
                  onClick={() => {
                    setShowAddSubadmin(current => !current)
                    setAccountError('')
                  }}
                >
                  {showAddSubadmin ? <><X size={14} /> Cancel</> : <><Plus size={14} /> Add subadmin</>}
                </button>
              </div>

              {showAddSubadmin && (
                <form className="add-subadmin-box" onSubmit={handleAddSubadmin}>
                  <div className="add-subadmin-head">
                    <UserPlus size={16} />
                    <strong>Add new subadmin</strong>
                  </div>
                  <div className="form-grid">
                    <label className="form-field">
                      <span>Username <b>*</b></span>
                      <input className="form-control" value={subUsername} onChange={event => { setSubUsername(event.target.value); setAccountError('') }} placeholder="e.g. rahul_pg" required autoFocus />
                    </label>
                    <label className="form-field">
                      <span>Full name <b>*</b></span>
                      <input className="form-control" value={subName} onChange={event => { setSubName(event.target.value); setAccountError('') }} placeholder="e.g. Rahul Patil" required />
                    </label>
                    <label className="form-field">
                      <span>Email <b>*</b></span>
                      <input className="form-control" type="email" value={subEmail} onChange={event => { setSubEmail(event.target.value); setAccountError('') }} placeholder="subadmin@example.com" required />
                    </label>
                    <label className="form-field">
                      <span>Mobile no. <b>*</b></span>
                      <input className="form-control" type="tel" value={subPhone} onChange={event => { setSubPhone(event.target.value); setAccountError('') }} placeholder="9876543210" required />
                    </label>
                    <label className="form-field form-field-full">
                      <span>Password <b>*</b></span>
                      <input className="form-control" type="text" value={subPassword} onChange={event => { setSubPassword(event.target.value); setAccountError('') }} placeholder="Minimum 4 characters" required />
                    </label>
                  </div>
                  <div className="add-subadmin-actions">
                    <button type="submit" className="button button-primary button-small">
                      <Plus size={14} /> Create subadmin
                    </button>
                  </div>
                </form>
              )}

              <form onSubmit={saveAccounts}>
                <div className="admin-accounts-list">
                  <div className="admin-account-row is-permanent">
                    <div className="admin-account-top">
                      <div>
                        <strong>{mainAdminAccount.roleLabel}</strong>
                        <small>Permanent admin login — cannot be deleted or disabled</small>
                      </div>
                      <span className="status-badge status-paid"><span />Permanent</span>
                    </div>
                    <div className="form-grid">
                      <label className="form-field">
                        <span>Username</span>
                        <input className="form-control" value={mainAdminAccount.username} onChange={event => updateAccountField(mainAdminAccount.id, 'username', event.target.value)} required />
                      </label>
                      <label className="form-field">
                        <span>Name</span>
                        <input className="form-control" value={mainAdminAccount.name} onChange={event => updateAccountField(mainAdminAccount.id, 'name', event.target.value)} required />
                      </label>
                      <label className="form-field">
                        <span>Email</span>
                        <input className="form-control" type="email" value={mainAdminAccount.email} onChange={event => updateAccountField(mainAdminAccount.id, 'email', event.target.value)} placeholder="owner@example.com" />
                      </label>
                      <label className="form-field">
                        <span>Mobile no. (for OTP)</span>
                        <input className="form-control" type="tel" value={mainAdminAccount.phone} onChange={event => updateAccountField(mainAdminAccount.id, 'phone', event.target.value)} required />
                      </label>
                      <label className="form-field form-field-full">
                        <span>Password</span>
                        <input className="form-control" type="text" value={mainAdminAccount.password} onChange={event => updateAccountField(mainAdminAccount.id, 'password', event.target.value)} required />
                      </label>
                    </div>
                  </div>

                  {subadminAccounts.map((account, index) => (
                    <div key={account.id} className="admin-account-row">
                      <div className="admin-account-top">
                        <div>
                          <strong>Subadmin {index + 1} · {account.name || account.username}</strong>
                          <small>Logs in with Username/Password or Mobile OTP</small>
                        </div>
                        <div className="admin-account-controls">
                          <div className="admin-account-toggle">
                            <span>{account.active ? 'Enabled' : 'Disabled'}</span>
                            <Toggle
                              label={`Enable ${account.name}`}
                              checked={account.active}
                              onChange={value => updateAccountField(account.id, 'active', value)}
                            />
                          </div>
                          <button
                            type="button"
                            className="icon-button delete-button"
                            onClick={() => handleDeleteSubadmin(account)}
                            title={`Remove ${account.name}`}
                            aria-label={`Remove ${account.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="form-grid">
                        <label className="form-field">
                          <span>Username</span>
                          <input className="form-control" value={account.username} onChange={event => updateAccountField(account.id, 'username', event.target.value)} required />
                        </label>
                        <label className="form-field">
                          <span>Name</span>
                          <input className="form-control" value={account.name} onChange={event => updateAccountField(account.id, 'name', event.target.value)} required />
                        </label>
                        <label className="form-field">
                          <span>Email</span>
                          <input className="form-control" type="email" value={account.email} onChange={event => updateAccountField(account.id, 'email', event.target.value)} placeholder="subadmin@example.com" />
                        </label>
                        <label className="form-field">
                          <span>Mobile no. (for OTP)</span>
                          <input className="form-control" type="tel" value={account.phone} onChange={event => updateAccountField(account.id, 'phone', event.target.value)} placeholder="10-digit mobile no." />
                        </label>
                        <label className="form-field form-field-full">
                          <span>Password</span>
                          <input className="form-control" type="text" value={account.password} onChange={event => updateAccountField(account.id, 'password', event.target.value)} required />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                {accountError && <p className="auth-message auth-message-error" role="alert">{accountError}</p>}

                <div className="settings-save-bar">
                  <span>{accountsDirty ? 'Unsaved credential changes.' : `${subadminAccounts.length} subadmin${subadminAccounts.length === 1 ? '' : 's'} configured.`}</span>
                  <button className="button button-primary" type="submit" disabled={!accountsDirty}>
                    <Save size={16} /> Save accounts
                  </button>
                </div>
              </form>
            </section>
          )}

          <form className="settings-main" onSubmit={submit}>
            <section className="panel settings-card">
              <div className="settings-card-heading"><span className="settings-heading-icon"><UserRound size={20} /></span><div><h2>PG Owner Profile</h2><p>Contact information shown on tenant receipts and portals.</p></div></div>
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
        </div>

        <aside className="settings-sidebar">
          <section className="panel plan-card">
            <span className="plan-icon"><Crown size={24} /></span>
            <span className="plan-label">{currentAccount?.roleLabel ?? 'Main Admin'}</span>
            <h3>{currentAccount?.name ?? 'Vighnaharta Boys PG'}</h3>
            <p>
              @{currentAccount?.username ?? 'harshal143'}
              {currentAccount?.phone ? ` · ${currentAccount.phone}` : ''}
              {currentAccount?.email ? ` · ${currentAccount.email}` : ''}
            </p>
            <ul>
              <li><Check size={15} /> Permanent Main Admin login</li>
              <li><Check size={15} /> Password &amp; Mobile OTP login</li>
              <li><Check size={15} /> OTP password recovery</li>
              <li><Check size={15} /> {subadminAccounts.length} Subadmin account{subadminAccounts.length === 1 ? '' : 's'}</li>
            </ul>
            <span className="plan-status"><ShieldCheck size={14} /> Active workspace</span>
          </section>
          <section className="panel settings-properties"><h3>Managed properties</h3>{PROPERTIES.map(property => <div key={property.name}><span className={`property-icon property-icon-${property.color}`}><Building2 size={18} /></span><span><strong>{property.name}</strong><small>{property.gender} PG · Bengaluru</small></span></div>)}</section>
        </aside>
      </div>
    </>
  )
}
