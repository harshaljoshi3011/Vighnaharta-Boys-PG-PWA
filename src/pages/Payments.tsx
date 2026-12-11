import { useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowUpRight, CheckCircle2, CircleDollarSign, Clock3, CreditCard, Download, Eye, IndianRupee, MessageCircle, Pencil, Plus, QrCode, ReceiptText, Save, Search, Send, ShieldCheck, Trash2, TrendingUp, Upload } from 'lucide-react'
import { buildPaymentReferenceCode, downloadCsv, formatCurrency, formatDate, getCurrentRentMonth, getFirstOfMonthDateLabel, getRentMonthOptions, getResidentRoomLabel, isValidUpiId, type MonthlyDispatchEntry, type Page, type Payment, type PaymentConfig, type PaymentStatus, type PropertyName, type Resident } from '../data'
import { buildPaymentCardBlob, downloadImageBlob, readValidatedScannerFile } from '../paymentCard'
import { EmptyState, GlassSelect, PageHeader, StatCard, Toggle } from '../components/ui'

interface PaymentsProps {
  residents: Resident[]
  payments: Payment[]
  selectedProperty: 'All properties' | PropertyName
  paymentConfig: PaymentConfig
  monthlyDispatches: MonthlyDispatchEntry[]
  onSavePaymentConfig: (config: PaymentConfig) => void
  onRecord: (residentId?: string, month?: string) => void
  onSendReceipt: (paymentId: string) => void
  onViewResident: (residentId: string) => void
  onEditResident: (residentId: string) => void
  onSendReminder: (residentId: string, month?: string) => void
  onSetManualStatus: (residentId: string, month: string, status: Extract<PaymentStatus, 'Paid' | 'Pending'>) => void
  onNavigate: (page: Page) => void
  notify?: (message: string) => void
}

type PaymentsTab = 'collection' | 'setup'
type DispatchFilter = 'All' | 'Pending' | 'Sent'

function PaymentStatusToggle({ status, onSafeMarkPaid, onRevertUnpaid, residentName, month }: {
  status: PaymentStatus
  onSafeMarkPaid: () => void
  onRevertUnpaid: () => void
  residentName: string
  month: string
}) {
  const isPaid = status === 'Paid'
  return <button
    type="button"
    className={`status-badge payment-status-toggle ${isPaid ? 'status-paid' : 'status-overdue'}`}
    onClick={() => {
      if (isPaid) {
        if (window.confirm(`Revert ${residentName}'s ${month} rent back to Unpaid?`)) {
          onRevertUnpaid()
        }
      } else {
        onSafeMarkPaid()
      }
    }}
    aria-label={isPaid ? `Revert ${residentName} to unpaid for ${month}` : `Verify and mark ${residentName} paid for ${month}`}
    title={isPaid ? 'Click to revert to Unpaid (requires confirmation)' : 'Click to verify payment & mark Paid'}
  >
    <span aria-hidden="true" />{isPaid ? 'Paid' : 'Unpaid'}
  </button>
}

export default function Payments({
  residents,
  payments,
  selectedProperty,
  paymentConfig,
  monthlyDispatches,
  onSavePaymentConfig,
  onRecord,
  onSendReceipt,
  onViewResident,
  onEditResident,
  onSendReminder,
  onSetManualStatus,
  notify,
}: PaymentsProps) {
  const [activeTab, setActiveTab] = useState<PaymentsTab>('collection')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'All' | PaymentStatus>('All')
  const [dispatchFilter, setDispatchFilter] = useState<DispatchFilter>('All')
  const [month, setMonth] = useState(getCurrentRentMonth)

  // UPI & Scanner setup form draft
  const [configDraft, setConfigDraft] = useState<PaymentConfig>(paymentConfig)
  const [scannerError, setScannerError] = useState('')
  const [upiError, setUpiError] = useState('')

  const currentRentMonth = getCurrentRentMonth()
  const rentMonths = [...new Set([...getRentMonthOptions(6), ...payments.map(payment => payment.month)])]
    .sort((a, b) => new Date(`${b} 1`).getTime() - new Date(`${a} 1`).getTime())
  const residentMap = new Map(residents.map(resident => [resident.id, resident]))
  const scopedPayments = payments.filter(payment => {
    const resident = residentMap.get(payment.residentId)
    return resident && (selectedProperty === 'All properties' || resident.property === selectedProperty)
  })
  const monthPayments = scopedPayments.filter(payment => payment.month === month)
  const collected = monthPayments.filter(payment => payment.status === 'Paid').reduce((sum, payment) => sum + payment.amount, 0)
  const pending = monthPayments.filter(payment => payment.status === 'Pending').reduce((sum, payment) => sum + payment.amount, 0)
  const overdue = monthPayments.filter(payment => payment.status === 'Overdue').reduce((sum, payment) => sum + payment.amount, 0)
  const totalExpected = collected + pending + overdue
  const collectionRate = totalExpected ? Math.round(collected / totalExpected * 100) : 0

  const duesResidents = residents
    .filter(resident => resident.status === 'Active' && resident.rentStatus !== 'Paid' && (selectedProperty === 'All properties' || resident.property === selectedProperty))
    .sort((a, b) => a.rentStatus === b.rentStatus ? a.dueDate.localeCompare(b.dueDate) : a.rentStatus === 'Overdue' ? -1 : 1)

  const currentDispatchMap = new Map(
    monthlyDispatches
      .filter(entry => entry.month === currentRentMonth)
      .map(entry => [entry.residentId, entry])
  )
  const dispatchedDuesCount = duesResidents.filter(resident => currentDispatchMap.has(resident.id)).length
  const filteredDues = duesResidents.filter(resident => {
    const sent = currentDispatchMap.has(resident.id)
    if (dispatchFilter === 'Pending') return !sent
    if (dispatchFilter === 'Sent') return sent
    return true
  })

  const filtered = scopedPayments.filter(payment => {
    const resident = residentMap.get(payment.residentId)
    const query = search.toLowerCase().trim()
    return payment.month === month && (status === 'All' || payment.status === status) && (!query || [payment.id, payment.referenceId ?? '', resident?.name ?? '', resident?.room ?? '', resident?.property ?? '', payment.method].some(value => value.toLowerCase().includes(query)))
  }).sort((a, b) => (b.paidOn ?? b.id).localeCompare(a.paidOn ?? a.id))

  const hasValidSavedUpi = isValidUpiId(paymentConfig.upiId)
  const isConfigComplete = hasValidSavedUpi && Boolean(paymentConfig.scannerDataUrl)
  const configDirty = JSON.stringify(configDraft) !== JSON.stringify(paymentConfig)

  const exportPayments = () => downloadCsv(`vighnaharta-payments-${month.toLowerCase().replace(' ', '-')}.csv`, [
    ['Payment ID', 'Resident', 'Room', 'Property', 'Month', 'Amount', 'Status', 'Method', 'Reference ID', 'Payment Date'],
    ...filtered.map(payment => {
      const resident = residentMap.get(payment.residentId)
      return [payment.id, resident?.name ?? '', resident ? getResidentRoomLabel(resident) : '', resident?.property ?? '', payment.month, payment.amount, payment.status, payment.method, payment.referenceId ?? '', payment.paidOn ?? '']
    }),
  ])

  const downloadReceipt = (payment: Payment) => {
    const resident = residentMap.get(payment.residentId)
    downloadCsv(`${payment.id.toLowerCase()}-receipt.csv`, [
      ['Vighnaharta Boys PG Management', 'Verified Rent Receipt'],
      ['Receipt number', payment.id],
      ['Resident', resident?.name ?? ''],
      ['Property', resident?.property ?? ''],
      ['Room', resident ? getResidentRoomLabel(resident) : ''],
      ['Rent month', payment.month],
      ['Amount paid', formatCurrency(payment.amount)],
      ['Payment method', payment.method],
      ['Transaction / Reference ID', payment.referenceId ?? '—'],
      ['Payment date', formatDate(payment.paidOn)],
      ['Status', payment.status],
    ])
  }

  const handleScannerUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setScannerError('')
    try {
      const dataUrl = await readValidatedScannerFile(file)
      setConfigDraft(current => ({
        ...current,
        scannerDataUrl: dataUrl,
        scannerFileName: file.name,
        scannerUpdatedAt: new Date().toISOString().slice(0, 10),
      }))
    } catch (reason) {
      setScannerError(reason instanceof Error ? reason.message : 'Could not load scanner image.')
    }
  }

  const submitPaymentConfig = (event: FormEvent) => {
    event.preventDefault()
    const cleanUpi = configDraft.upiId.trim()
    if (!isValidUpiId(cleanUpi)) {
      setUpiError('Enter a valid UPI ID (e.g. name@okaxis, 9876543210@ybl, merchant@paytm).')
      return
    }
    setUpiError('')
    const savedConfig = {
      ...configDraft,
      upiId: cleanUpi,
      payeeName: configDraft.payeeName.trim() || 'Vighnaharta Boys PG',
    }
    setConfigDraft(savedConfig)
    onSavePaymentConfig(savedConfig)
  }

  const previewSampleCard = async () => {
    const sampleResident: Resident = duesResidents[0] ?? residents[0] ?? {
      id: 'RES-SAMPLE',
      name: 'Sample Tenant',
      gender: 'Boys',
      property: 'Vighnaharta Boys',
      room: '101-R1',
      bed: 1,
      rent: 9000,
      deposit: 9000,
      joined: new Date().toISOString().slice(0, 10),
      dueDate: new Date().toISOString().slice(0, 10),
      rentStatus: 'Pending',
      phone: '9876543210',
      email: '',
      occupation: 'Student',
      status: 'Active',
    }
    const ref = buildPaymentReferenceCode(sampleResident, currentRentMonth)
    const blob = await buildPaymentCardBlob(sampleResident, configDraft, currentRentMonth, ref)
    if (blob) {
      downloadImageBlob(blob, `sample-scanner-card-${currentRentMonth.toLowerCase().replace(/\s+/g, '-')}.png`)
      notify?.('Sample payment scanner PNG downloaded')
    }
  }

  return (
    <>
      <PageHeader eyebrow="Safe rent & transactions" title="Payments" description="Send 1st-of-month QR scanners, verify payments safely, and manage your UPI & scanner setup.">
        <button className="button button-secondary" onClick={exportPayments}><Download size={16} /> Export ledger</button>
        <button className="button button-primary" onClick={() => onRecord(undefined, month)}><Plus size={17} /> Record &amp; verify payment</button>
      </PageHeader>

      <div className="payments-tabs-bar">
        <div className="tab-list" role="tablist" aria-label="Payment sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'collection'}
            className={activeTab === 'collection' ? 'is-active' : ''}
            onClick={() => setActiveTab('collection')}
          >
            Collection &amp; Ledger <span>{duesResidents.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'setup'}
            className={activeTab === 'setup' ? 'is-active' : ''}
            onClick={() => { setConfigDraft(paymentConfig); setActiveTab('setup') }}
          >
            <QrCode size={14} /> UPI &amp; Scanner Setup <span>{isConfigComplete ? 'Ready' : 'Setup'}</span>
          </button>
        </div>
        <span className="payment-safe-chip" title="Payments use verified UPI links and reference logging">
          <ShieldCheck size={14} /> Safe Mode: {paymentConfig.upiId || 'Not set'}
        </span>
      </div>

      {activeTab === 'collection' ? (
        <>
          <section className="payment-hero">
            <div className="payment-hero-copy">
              <span className="hero-kicker"><span /> 1st {month} safe billing cycle</span>
              <h2>Send verified QR scanners on the 1st, settle cleanly.</h2>
              <p>Dispatch your official UPI scanner &amp; locked-amount payment message on the 1st of each month, verify the UTR reference, and mark tenants Paid safely.</p>
              <div className="payment-hero-buttons">
                <a className="button button-hero" href="#rent-reminders">1st-of-month dispatch <ArrowUpRight size={16} /></a>
                <button type="button" className="button button-secondary" onClick={() => { setConfigDraft(paymentConfig); setActiveTab('setup') }}>
                  <QrCode size={15} /> {paymentConfig.scannerDataUrl ? 'Manage UPI & Scanner' : 'Add QR Scanner / UPI ID'}
                </button>
              </div>
            </div>
            <div className="payment-hero-summary">
              <div className="hero-summary-top"><span>Collection progress</span><strong>{collectionRate}%</strong></div>
              <div className="hero-progress"><span style={{ width: `${collectionRate}%` }} /></div>
              <div className="hero-summary-stats">
                <div><span>Collected</span><strong>{formatCurrency(collected)}</strong></div>
                <div><span>Expected</span><strong>{formatCurrency(totalExpected)}</strong></div>
                <div><span>Outstanding</span><strong>{formatCurrency(pending + overdue)}</strong></div>
              </div>
            </div>
          </section>

          <div className="stats-grid stats-grid-four">
            <StatCard label="Rent collected" value={formatCurrency(collected)} icon={<IndianRupee size={21} />} tone="sage" trend={`${collectionRate}% collected`} note={month} />
            <StatCard label="Pending payments" value={formatCurrency(pending)} icon={<Clock3 size={21} />} tone="amber" note={`${monthPayments.filter(payment => payment.status === 'Pending').length} residents`} />
            <StatCard label="Overdue amount" value={formatCurrency(overdue)} icon={<CircleDollarSign size={21} />} tone="rose" note="Needs follow-up" />
            <StatCard label="1st-of-month sent" value={`${dispatchedDuesCount}/${duesResidents.length}`} icon={<TrendingUp size={21} />} tone="blue" note={`Active dues · ${currentRentMonth}`} />
          </div>

          <section className="panel reminder-panel" id="rent-reminders">
            <div className="list-toolbar">
              <div>
                <h2 className="panel-title">1st-of-Month Scanner &amp; Payment Dispatch</h2>
                <p className="panel-subtitle">
                  {duesResidents.length
                    ? `${dispatchedDuesCount} of ${duesResidents.length} unpaid tenants sent for ${getFirstOfMonthDateLabel(currentRentMonth)}. Once payment completes, mark Paid.`
                    : 'Every active resident has settled rent for this cycle'}
                </p>
              </div>
              <div className="filter-row">
                <div className="tab-list" role="tablist" aria-label="Filter dispatch status">
                  <button type="button" className={dispatchFilter === 'All' ? 'is-active' : ''} onClick={() => setDispatchFilter('All')}>All<span>{duesResidents.length}</span></button>
                  <button type="button" className={dispatchFilter === 'Pending' ? 'is-active' : ''} onClick={() => setDispatchFilter('Pending')}>Not sent<span>{duesResidents.length - dispatchedDuesCount}</span></button>
                  <button type="button" className={dispatchFilter === 'Sent' ? 'is-active' : ''} onClick={() => setDispatchFilter('Sent')}>Sent<span>{dispatchedDuesCount}</span></button>
                </div>
                <span className="reminder-channel"><MessageCircle size={15} /> {paymentConfig.scannerDataUrl ? 'QR + WhatsApp Ready' : 'UPI Ready'}</span>
              </div>
            </div>

            {!paymentConfig.scannerDataUrl && (
              <div className="scanner-missing-banner">
                <div>
                  <QrCode size={18} />
                  <span><strong>No QR scanner image added yet.</strong> Upload your official GPay / PhonePe / Paytm QR scanner to send scannable payment slips on the 1st.</span>
                </div>
                <button type="button" className="button button-secondary button-small" onClick={() => { setConfigDraft(paymentConfig); setActiveTab('setup') }}>
                  Add Scanner / UPI ID
                </button>
              </div>
            )}

            {filteredDues.length ? <div className="reminder-grid">
              {filteredDues.map(resident => {
                const dispatch = currentDispatchMap.get(resident.id)
                return (
                  <article className="reminder-card" key={resident.id}>
                    <div className="reminder-person">
                      <div>
                        <strong>{resident.name}</strong>
                        <span>{resident.property} · {getResidentRoomLabel(resident)}</span>
                        <span className={`dispatch-pill ${dispatch ? 'is-sent' : ''}`}>
                          {dispatch
                            ? `Scanner sent (${dispatch.channel}) · ${new Date(dispatch.sentAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
                            : `Due 1st ${currentRentMonth} · Pending scanner dispatch`}
                        </span>
                      </div>
                    </div>
                    <div className="reminder-amount"><span>Amount due</span><strong>{formatCurrency(resident.rent)}</strong><small>Due {formatDate(resident.dueDate, true)}</small></div>
                    <PaymentStatusToggle
                      status={resident.rentStatus}
                      residentName={resident.name}
                      month={currentRentMonth}
                      onSafeMarkPaid={() => onRecord(resident.id, currentRentMonth)}
                      onRevertUnpaid={() => onSetManualStatus(resident.id, currentRentMonth, 'Pending')}
                    />
                    <div className="reminder-actions">
                      <button className="button button-whatsapp button-small" onClick={() => onSendReminder(resident.id, currentRentMonth)}><Send size={13} /> Send Scanner &amp; Msg</button>
                      <button className="button button-secondary button-small" onClick={() => onRecord(resident.id, currentRentMonth)}><CheckCircle2 size={13} /> Mark Paid</button>
                      <button className="button button-secondary button-small" onClick={() => onEditResident(resident.id)}><Pencil size={13} /> Edit</button>
                    </div>
                  </article>
                )
              })}
            </div> : <div className="reminder-empty"><CheckCircle2 size={25} /><div><strong>{duesResidents.length ? 'No matching dispatches in this filter' : 'No pending reminders'}</strong><span>{duesResidents.length ? 'Switch filter to view other due residents.' : 'All rent payments in this view are settled.'}</span></div></div>}
          </section>

          <section className="panel list-panel payments-ledger">
            <div className="list-toolbar">
              <div><h2 className="panel-title">Rent ledger</h2><p className="panel-subtitle">All verified &amp; pending payment entries for {month}</p></div>
              <div className="filter-row">
                <label className="search-field"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search tenant, UTR ref..." aria-label="Search payments" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
                <GlassSelect value={month} options={rentMonths} onChange={setMonth} ariaLabel="Filter by rent month" />
                <GlassSelect
                  value={status}
                  options={[
                    { value: 'All', label: 'All status' },
                    { value: 'Paid', label: 'Paid' },
                    { value: 'Pending', label: 'Pending' },
                    { value: 'Overdue', label: 'Overdue' },
                  ]}
                  onChange={setStatus}
                  ariaLabel="Filter by payment status"
                />
              </div>
            </div>
            <div className="table-scroll">
              <table className="data-table payments-table">
                <thead><tr><th>Resident</th><th>Property &amp; room</th><th>Rent month</th><th>Amount</th><th>Payment details</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {filtered.map(payment => {
                    const resident = residentMap.get(payment.residentId)
                    if (!resident) return null
                    return <tr key={payment.id}>
                      <td><button className="person-cell payment-resident-cell" onClick={() => onEditResident(resident.id)}><span><strong>{resident.name}</strong><small>{payment.id}</small></span></button></td>
                      <td><div className="two-line-cell"><strong>{resident.property}</strong><small>{getResidentRoomLabel(resident)}</small></div></td>
                      <td>{payment.month}</td>
                      <td className="amount-cell">{formatCurrency(payment.amount)}</td>
                      <td>
                        <div className="two-line-cell">
                          <span className="payment-method"><CreditCard size={14} />{payment.method}{payment.verified && <ShieldCheck size={13} className="verified-shield-icon" />}</span>
                          <small>{formatDate(payment.paidOn)}{payment.referenceId ? ` · Ref ${payment.referenceId}` : ''}{payment.receiptSentAt ? ' · Receipt sent' : ''}</small>
                        </div>
                      </td>
                      <td>
                        <PaymentStatusToggle
                          status={payment.status}
                          residentName={resident.name}
                          month={payment.month}
                          onSafeMarkPaid={() => onRecord(payment.residentId, payment.month)}
                          onRevertUnpaid={() => onSetManualStatus(payment.residentId, payment.month, 'Pending')}
                        />
                      </td>
                      <td><div className="row-actions">{payment.status === 'Paid' ? <button className="icon-button whatsapp-icon" onClick={() => onSendReceipt(payment.id)} aria-label={`Send WhatsApp receipt to ${resident.name}`} title={payment.receiptSentAt ? 'Resend receipt on WhatsApp' : 'Send receipt on WhatsApp'}><Send size={15} /></button> : <button className="icon-button whatsapp-icon" onClick={() => onSendReminder(resident.id, payment.month)} aria-label={`Send scanner and reminder to ${resident.name}`} title="Send scanner & payment message"><MessageCircle size={17} /></button>}<button className="icon-button" onClick={() => downloadReceipt(payment)} aria-label={`Download receipt for ${resident.name}`} title="Download CSV receipt"><ReceiptText size={17} /></button><button className="icon-button" onClick={() => onEditResident(resident.id)} aria-label={`Edit ${resident.name}`} title="Edit tenant"><Pencil size={16} /></button><button className="icon-button" onClick={() => onViewResident(resident.id)} aria-label={`View ${resident.name}`} title="View tenant profile"><Eye size={17} /></button></div></td>
                    </tr>
                  })}
                </tbody>
              </table>
            </div>
            {!filtered.length && <EmptyState title="No payments found" description="Try another month or filter, or record a new rent payment." action={<button className="button button-primary" onClick={() => onRecord(undefined, month)}><Plus size={16} /> Record payment</button>} />}
            <footer className="table-footer"><span>Showing {filtered.length} payment entries</span><span>All amounts in INR · Safe Verification Active</span></footer>
          </section>
        </>
      ) : (
        <div className="settings-layout payment-setup-layout">
          <form className="settings-main" onSubmit={submitPaymentConfig}>
            <section className="panel settings-card">
              <div className="settings-card-heading">
                <span className="settings-heading-icon"><QrCode size={20} /></span>
                <div>
                  <h2>UPI ID &amp; Official QR Scanner</h2>
                  <p>Configure the verified UPI ID and QR scanner sent to tenants on the 1st of every month.</p>
                </div>
              </div>

              <div className="form-grid">
                <label className="form-field">
                  <span>Official UPI ID <b>*</b></span>
                  <input
                    className="form-control"
                    value={configDraft.upiId}
                    onChange={event => {
                      setConfigDraft(current => ({ ...current, upiId: event.target.value }))
                      setUpiError('')
                    }}
                    placeholder="e.g. vighnahartapg@okaxis"
                    required
                  />
                  <small>
                    {isValidUpiId(configDraft.upiId)
                      ? 'Valid UPI ID format — locked into payment messages & links.'
                      : 'Enter a valid UPI handle (example@ybl, name@okicici).'}
                  </small>
                </label>

                <label className="form-field">
                  <span>Verified Payee / Account Name <b>*</b></span>
                  <input
                    className="form-control"
                    value={configDraft.payeeName}
                    onChange={event => setConfigDraft(current => ({ ...current, payeeName: event.target.value }))}
                    placeholder="e.g. Vighnaharta Boys PG"
                    required
                  />
                  <small>Tenants see this name to confirm they are paying the real PG account.</small>
                </label>
              </div>

              {upiError && <p className="auth-message auth-message-error" style={{ marginTop: 14 }} role="alert">{upiError}</p>}

              <div className="scanner-upload-zone">
                <div className="scanner-upload-thumb">
                  {configDraft.scannerDataUrl
                    ? <img src={configDraft.scannerDataUrl} alt="Uploaded UPI QR Scanner" />
                    : <div className="scanner-empty-thumb"><QrCode size={30} /><span>No scanner uploaded</span></div>}
                </div>
                <div className="scanner-upload-controls">
                  <strong>Upload Bank / GPay / PhonePe QR Scanner</strong>
                  <p>Accepted: PNG, JPG, or WEBP up to 1.5 MB. Stored safely in your workspace and embedded onto 1st-of-month payment slips.</p>
                  <div className="scanner-upload-buttons">
                    <label className="document-upload-button">
                      <Upload size={15} />
                      <span>{configDraft.scannerDataUrl ? 'Replace QR Scanner' : 'Upload QR Scanner'}</span>
                      <input type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" onChange={handleScannerUpload} aria-label="Upload UPI QR scanner image" />
                    </label>
                    {configDraft.scannerDataUrl && (
                      <button
                        type="button"
                        className="button button-secondary button-small delete-button"
                        onClick={() => setConfigDraft(current => ({ ...current, scannerDataUrl: '', scannerFileName: '', scannerUpdatedAt: '' }))}
                      >
                        <Trash2 size={14} /> Remove Scanner
                      </button>
                    )}
                  </div>
                  {configDraft.scannerFileName && <small className="muted">Current file: {configDraft.scannerFileName}{configDraft.scannerUpdatedAt ? ` · Updated ${formatDate(configDraft.scannerUpdatedAt)}` : ''}</small>}
                  {scannerError && <p className="auth-message auth-message-error" style={{ marginTop: 10 }} role="alert">{scannerError}</p>}
                </div>
              </div>
            </section>

            <section className="panel settings-card">
              <div className="settings-card-heading">
                <span className="settings-heading-icon settings-heading-lavender"><ShieldCheck size={20} /></span>
                <div>
                  <h2>Safe Payment Mode Rules</h2>
                  <p>Protect rent collection against typos, wrong amounts, or accidental Paid marking.</p>
                </div>
              </div>
              <div className="preference-list">
                <div>
                  <span>
                    <strong>Require UTR / Reference ID for digital payments</strong>
                    <small>Blocks marking UPI or Bank payments Paid unless a valid transaction ID is entered.</small>
                  </span>
                  <Toggle label="Require UTR Reference ID" checked={configDraft.requireReferenceId} onChange={val => setConfigDraft(c => ({ ...c, requireReferenceId: val }))} />
                </div>
                <div>
                  <span>
                    <strong>Lock exact rent amount in UPI links</strong>
                    <small>Pre-fills and locks each tenant’s exact monthly rent inside UPI deep links.</small>
                  </span>
                  <Toggle label="Lock exact rent amount" checked={configDraft.lockExactAmount} onChange={val => setConfigDraft(c => ({ ...c, lockExactAmount: val }))} />
                </div>
                <div>
                  <span>
                    <strong>1st-of-month dispatch reminders</strong>
                    <small>Notifies you on the 1st of every month when tenants are ready for QR scanner &amp; payment messages.</small>
                  </span>
                  <Toggle label="1st of month dispatch reminders" checked={configDraft.firstOfMonthReminder} onChange={val => setConfigDraft(c => ({ ...c, firstOfMonthReminder: val }))} />
                </div>
                <div>
                  <span>
                    <strong>Auto-send receipt on tenant’s WhatsApp</strong>
                    <small>Automatically opens WhatsApp with the verified Paid receipt &amp; PNG receipt card once payment is completed.</small>
                  </span>
                  <Toggle label="Auto-send receipt on WhatsApp" checked={configDraft.autoReceiptWhatsApp} onChange={val => setConfigDraft(c => ({ ...c, autoReceiptWhatsApp: val }))} />
                </div>
              </div>
            </section>

            <div className="settings-save-bar">
              <span>{configDirty ? 'You have unsaved payment setup changes.' : 'Payment setup is saved & active.'}</span>
              <div className="form-actions" style={{ borderTop: 0, paddingTop: 0 }}>
                {configDirty && <button type="button" className="button button-secondary" onClick={() => setConfigDraft(paymentConfig)}>Discard</button>}
                <button type="submit" className="button button-primary" disabled={!configDirty}><Save size={15} /> Save Payment Setup</button>
              </div>
            </div>
          </form>

          <aside className="settings-sidebar">
            <section className="panel scanner-live-card">
              <span className="hero-kicker"><span /> Live tenant slip preview</span>
              <h3>1st {currentRentMonth} Card</h3>
              <p>Preview of the verified QR scanner slip sent to tenants.</p>
              <div className="scanner-preview-box">
                <div className="scanner-preview-qr">
                  {configDraft.scannerDataUrl
                    ? <img src={configDraft.scannerDataUrl} alt="Scanner preview" />
                    : <div className="scanner-empty-thumb"><QrCode size={34} /><span>Upload QR Scanner</span></div>}
                </div>
                <strong>{configDraft.payeeName || 'Vighnaharta Boys PG'}</strong>
                <span className="scanner-preview-upi">{configDraft.upiId || 'Not set'}</span>
                <small>Safe Mode: {configDraft.lockExactAmount ? 'Amount Locked' : 'Flexible'} · {configDraft.requireReferenceId ? 'UTR Required' : 'Optional UTR'}</small>
              </div>
              <button type="button" className="button button-secondary" style={{ width: '100%', marginTop: 14 }} onClick={() => { void previewSampleCard() }}>
                <Download size={15} /> Download Sample PNG Slip
              </button>
            </section>
          </aside>
        </div>
      )}
    </>
  )
}
