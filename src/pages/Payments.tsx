import { useState } from 'react'
import { ArrowUpRight, CheckCircle2, CircleDollarSign, Clock3, CreditCard, Download, Eye, IndianRupee, MessageCircle, Pencil, Plus, ReceiptText, Search, TrendingUp } from 'lucide-react'
import { downloadCsv, formatCurrency, formatDate, getCurrentRentMonth, getRentMonthOptions, getResidentRoomLabel, type Page, type PaymentStatus, type PropertyName, type Resident, type Payment } from '../data'
import { EmptyState, PageHeader, StatCard } from '../components/ui'

interface PaymentsProps {
  residents: Resident[]
  payments: Payment[]
  selectedProperty: 'All properties' | PropertyName
  onRecord: (residentId?: string) => void
  onViewResident: (residentId: string) => void
  onEditResident: (residentId: string) => void
  onSendReminder: (residentId: string) => void
  onSetManualStatus: (residentId: string, month: string, status: Extract<PaymentStatus, 'Paid' | 'Pending'>) => void
  onNavigate: (page: Page) => void
}

function PaymentStatusToggle({ status, onToggle, residentName, month }: {
  status: PaymentStatus
  onToggle: () => void
  residentName: string
  month: string
}) {
  const isPaid = status === 'Paid'
  return <button
    type="button"
    className={`status-badge payment-status-toggle ${isPaid ? 'status-paid' : 'status-overdue'}`}
    onClick={onToggle}
    aria-label={`Mark ${residentName} ${isPaid ? 'unpaid' : 'paid'} for ${month}`}
    title={`Click to mark ${isPaid ? 'unpaid' : 'paid'}`}
  >
    <span aria-hidden="true" />{isPaid ? 'Paid' : 'Unpaid'}
  </button>
}

export default function Payments({ residents, payments, selectedProperty, onRecord, onViewResident, onEditResident, onSendReminder, onSetManualStatus }: PaymentsProps) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'All' | PaymentStatus>('All')
  const [month, setMonth] = useState(getCurrentRentMonth)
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

  const filtered = scopedPayments.filter(payment => {
    const resident = residentMap.get(payment.residentId)
    const query = search.toLowerCase().trim()
    return payment.month === month && (status === 'All' || payment.status === status) && (!query || [payment.id, resident?.name ?? '', resident?.room ?? '', resident?.property ?? '', payment.method].some(value => value.toLowerCase().includes(query)))
  }).sort((a, b) => (b.paidOn ?? b.id).localeCompare(a.paidOn ?? a.id))

  const exportPayments = () => downloadCsv(`vighnaharta-payments-${month.toLowerCase().replace(' ', '-')}.csv`, [
    ['Payment ID', 'Resident', 'Room', 'Property', 'Month', 'Amount', 'Status', 'Method', 'Payment Date'],
    ...filtered.map(payment => {
      const resident = residentMap.get(payment.residentId)
      return [payment.id, resident?.name ?? '', resident ? getResidentRoomLabel(resident) : '', resident?.property ?? '', payment.month, payment.amount, payment.status, payment.method, payment.paidOn ?? '']
    }),
  ])

  const downloadReceipt = (payment: Payment) => {
    const resident = residentMap.get(payment.residentId)
    downloadCsv(`${payment.id.toLowerCase()}-receipt.csv`, [
      ['Vighnaharta Boys PG Management', 'Rent Receipt'],
      ['Receipt number', payment.id],
      ['Resident', resident?.name ?? ''],
      ['Property', resident?.property ?? ''],
      ['Room', resident ? getResidentRoomLabel(resident) : ''],
      ['Rent month', payment.month],
      ['Amount paid', formatCurrency(payment.amount)],
      ['Payment method', payment.method],
      ['Payment date', formatDate(payment.paidOn)],
      ['Status', payment.status],
    ])
  }

  return (
    <>
      <PageHeader eyebrow="Rent & transactions" title="Payments" description="Collect rent with confidence, track every due, and follow up in a few clicks.">
        <button className="button button-secondary" onClick={exportPayments}><Download size={16} /> Export ledger</button>
        <button className="button button-primary" onClick={() => onRecord()}><Plus size={17} /> Record payment</button>
      </PageHeader>

      <section className="payment-hero">
        <div className="payment-hero-copy">
          <span className="hero-kicker"><span /> {month} rent cycle</span>
          <h2>Every payment, clearly accounted for.</h2>
          <p>Your live collection desk for rent receipts, pending amounts, and resident follow-ups.</p>
          <a className="button button-hero" href="#rent-reminders">Review rent dues <ArrowUpRight size={16} /></a>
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
        <StatCard label="Collection rate" value={`${collectionRate}%`} icon={<TrendingUp size={21} />} tone="blue" note={`${formatCurrency(totalExpected)} expected`} />
      </div>

      <section className="panel reminder-panel" id="rent-reminders">
        <div className="list-toolbar">
          <div><h2 className="panel-title">Rent reminders</h2><p className="panel-subtitle">{duesResidents.length ? `${duesResidents.length} residents need a friendly follow-up` : 'Every resident is up to date'}</p></div>
          <span className="reminder-channel"><MessageCircle size={16} /> WhatsApp ready</span>
        </div>
        {duesResidents.length ? <div className="reminder-grid">
          {duesResidents.map(resident => <article className="reminder-card" key={resident.id}>
            <div className="reminder-person"><div><strong>{resident.name}</strong><span>{resident.property} · {getResidentRoomLabel(resident)}</span></div></div>
            <div className="reminder-amount"><span>Amount due</span><strong>{formatCurrency(resident.rent)}</strong><small>Due {formatDate(resident.dueDate, true)}</small></div>
            <PaymentStatusToggle status={resident.rentStatus} residentName={resident.name} month={getCurrentRentMonth()} onToggle={() => onSetManualStatus(resident.id, getCurrentRentMonth(), resident.rentStatus === 'Paid' ? 'Pending' : 'Paid')} />
            <div className="reminder-actions"><button className="button button-whatsapp button-small" onClick={() => onSendReminder(resident.id)}><MessageCircle size={14} /> Send reminder</button><button className="button button-secondary button-small" onClick={() => onEditResident(resident.id)}><Pencil size={14} /> Edit tenant</button><button className="button button-secondary button-small" onClick={() => onRecord(resident.id)}><CreditCard size={14} /> Record</button></div>
          </article>)}
        </div> : <div className="reminder-empty"><CheckCircle2 size={25} /><div><strong>No pending reminders</strong><span>All rent payments in this view are settled.</span></div></div>}
      </section>

      <section className="panel list-panel payments-ledger">
        <div className="list-toolbar">
          <div><h2 className="panel-title">Rent ledger</h2><p className="panel-subtitle">All payment entries for the selected month</p></div>
          <div className="filter-row">
            <label className="search-field"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search payments..." aria-label="Search payments" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
            <select className="filter-select" value={month} onChange={event => setMonth(event.target.value)} aria-label="Filter by rent month">{rentMonths.map(item => <option key={item}>{item}</option>)}</select>
            <select className="filter-select" value={status} onChange={event => setStatus(event.target.value as 'All' | PaymentStatus)} aria-label="Filter by payment status"><option value="All">All status</option><option>Paid</option><option>Pending</option><option>Overdue</option></select>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table payments-table">
            <thead><tr><th>Resident</th><th>Property & room</th><th>Rent month</th><th>Amount</th><th>Payment details</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {filtered.map(payment => {
                const resident = residentMap.get(payment.residentId)
                if (!resident) return null
                return <tr key={payment.id}>
                  <td><button className="person-cell payment-resident-cell" onClick={() => onEditResident(resident.id)}><span><strong>{resident.name}</strong><small>{payment.id}</small></span></button></td>
                  <td><div className="two-line-cell"><strong>{resident.property}</strong><small>{getResidentRoomLabel(resident)}</small></div></td>
                  <td>{payment.month}</td>
                  <td className="amount-cell">{formatCurrency(payment.amount)}</td>
                  <td><div className="two-line-cell"><span className="payment-method"><CreditCard size={14} />{payment.method}</span><small>{formatDate(payment.paidOn)}</small></div></td>
                  <td><PaymentStatusToggle status={payment.status} residentName={resident.name} month={payment.month} onToggle={() => onSetManualStatus(payment.residentId, payment.month, payment.status === 'Paid' ? 'Pending' : 'Paid')} /></td>
                  <td><div className="row-actions">{payment.status !== 'Paid' && <button className="icon-button whatsapp-icon" onClick={() => onSendReminder(resident.id)} aria-label={`Send WhatsApp reminder to ${resident.name}`} title="Send WhatsApp reminder"><MessageCircle size={17} /></button>}<button className="icon-button" onClick={() => downloadReceipt(payment)} aria-label={`Download receipt for ${resident.name}`} title="Download receipt"><ReceiptText size={17} /></button><button className="icon-button" onClick={() => onEditResident(resident.id)} aria-label={`Edit ${resident.name}`} title="Edit tenant"><Pencil size={16} /></button><button className="icon-button" onClick={() => onViewResident(resident.id)} aria-label={`View ${resident.name}`} title="View tenant profile"><Eye size={17} /></button></div></td>
                </tr>
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && <EmptyState title="No payments found" description="Try another month or filter, or record a new rent payment." action={<button className="button button-primary" onClick={() => onRecord()}><Plus size={16} /> Record payment</button>} />}
        <footer className="table-footer"><span>Showing {filtered.length} payment entries</span><span>All amounts in INR</span></footer>
      </section>
    </>
  )
}
