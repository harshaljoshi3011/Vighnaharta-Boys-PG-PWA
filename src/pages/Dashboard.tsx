import { useState } from 'react'
import { Download, Plus } from 'lucide-react'
import { PROPERTIES, downloadCsv, formatCompactCurrency, formatCurrency, formatDate, getCurrentRentMonth, getResidentRoomLabel, type Inquiry, type Page, type Payment, type PropertyName, type Resident, type Room } from '../data'
import { PageHeader } from '../components/ui'
import FlatExplorer from '../components/FlatExplorer'

interface DashboardProps {
  residents: Resident[]
  rooms: Room[]
  payments: Payment[]
  inquiries: Inquiry[]
  selectedProperty: 'All properties' | PropertyName
  managerName: string
  onNavigate: (page: Page, property?: PropertyName) => void
  onSelectProperty: (property: 'All properties' | PropertyName) => void
  onAddResident: () => void
  onViewResident: (residentId: string) => void
  onAddInquiry: () => void
}

function CircularDialGauge({
  value,
  label,
  sublabel,
  percent,
  gradientId,
  colors = ['#2979ff', '#7c5cff', '#e040fb'],
  compactValue = false,
  onClick,
}: {
  value: string
  label: string
  sublabel?: string
  percent: number
  gradientId: string
  colors?: [string, string, string]
  compactValue?: boolean
  onClick?: () => void
}) {
  const radius = 69
  const circumference = 2 * Math.PI * radius
  const arcFraction = 0.75
  const maxArc = circumference * arcFraction
  const clamped = Math.min(100, Math.max(8, percent))
  const filledArc = (clamped / 100) * maxArc

  return (
    <button type="button" className="neu-gauge-card neu-gauge-btn" onClick={onClick}>
      <div className="neu-gauge-bezel">
        <svg className="neu-gauge-svg" viewBox="0 0 164 164" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colors[0]} />
              <stop offset="50%" stopColor={colors[1]} />
              <stop offset="100%" stopColor={colors[2]} />
            </linearGradient>
          </defs>
          <circle
            cx="82"
            cy="82"
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${maxArc} ${circumference}`}
          />
          <circle
            cx="82"
            cy="82"
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${filledArc} ${circumference}`}
          />
        </svg>
        <div className="neu-gauge-inner">
          <strong className={compactValue ? 'is-compact' : ''}>{value}</strong>
          <span>{label}</span>
          {sublabel && <small>{sublabel}</small>}
        </div>
      </div>
    </button>
  )
}

export default function Dashboard({
  residents,
  rooms,
  payments,
  inquiries,
  selectedProperty,
  managerName,
  onNavigate,
  onAddResident,
  onViewResident,
}: DashboardProps) {
  const currentRentMonth = getCurrentRentMonth()

  const scopedResidents = residents.filter(resident => selectedProperty === 'All properties' || resident.property === selectedProperty)
  const activeResidents = scopedResidents.filter(resident => resident.status === 'Active')
  const scopedRooms = rooms.filter(room => selectedProperty === 'All properties' || room.property === selectedProperty)
  const scopedInquiries = inquiries.filter(inquiry => selectedProperty === 'All properties' || inquiry.property === selectedProperty)

  const totalBeds = scopedRooms.reduce((sum, room) => sum + room.capacity, 0)
  const occupiedBeds = activeResidents.length
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds)
  const occupancy = totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0
  const availablePercent = totalBeds ? Math.round((vacantBeds / totalBeds) * 100) : 0

  const pendingResidents = activeResidents.filter(resident => resident.rentStatus !== 'Paid')
  const paidResidents = activeResidents.filter(resident => resident.rentStatus === 'Paid')
  const outstanding = pendingResidents.reduce((sum, resident) => sum + resident.rent, 0)

  const scopedResidentIds = new Set(scopedResidents.map(resident => resident.id))
  const scopedPayments = payments.filter(payment => scopedResidentIds.has(payment.residentId))
  const monthPayments = scopedPayments.filter(payment => payment.month === currentRentMonth)
  const collected = monthPayments.filter(payment => payment.status === 'Paid').reduce((sum, payment) => sum + payment.amount, 0)
  const expectedTotal = collected + outstanding
  const collectionRate = expectedTotal ? Math.round((collected / expectedTotal) * 100) : 0
  const pendingRentPercent = expectedTotal ? Math.round((outstanding / expectedTotal) * 100) : 0

  const recentPayments = [...scopedPayments]
    .filter(payment => payment.status === 'Paid')
    .sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? ''))
    .slice(0, 4)

  const listRows = recentPayments.length > 0
    ? recentPayments.map((payment, idx) => {
      const resident = residents.find(item => item.id === payment.residentId)
      return {
        id: payment.id,
        residentId: resident?.id ?? '',
        badge: String.fromCharCode(65 + idx),
        title: resident?.name ?? 'Tenant payment',
        subtitle: resident ? `${resident.property} · ${getResidentRoomLabel(resident)}` : payment.month,
        amount: formatCurrency(payment.amount),
        date: payment.paidOn ? formatDate(payment.paidOn, true) : payment.status,
      }
    })
    : activeResidents.slice(0, 4).map((resident, idx) => ({
      id: resident.id,
      residentId: resident.id,
      badge: String.fromCharCode(65 + idx),
      title: resident.name,
      subtitle: `${resident.property} · ${getResidentRoomLabel(resident)}`,
      amount: formatCurrency(resident.rent),
      date: resident.rentStatus,
    }))

  const openLeads = scopedInquiries.filter(inquiry => !['Converted', 'Closed'].includes(inquiry.status)).length

  const [dateLabel] = useState(() =>
    new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date()),
  )

  const exportOverview = () => {
    downloadCsv(`vighnaharta-overview-${currentRentMonth.toLowerCase().replace(' ', '-')}.csv`, [
      ['Metric', 'Value'],
      ['Property', selectedProperty],
      ['Active tenants', occupiedBeds],
      ['Pending payments', pendingResidents.length],
      ['Completed payments', paidResidents.length],
      ['Total beds', totalBeds],
      ['Available beds', vacantBeds],
      ['Occupancy', `${occupancy}%`],
      [`Collected in ${currentRentMonth}`, collected],
      ['Outstanding rent', outstanding],
    ])
  }

  const displayPending = outstanding >= 100000 ? formatCompactCurrency(outstanding) : formatCurrency(outstanding)

  return (
    <>
      <PageHeader eyebrow={dateLabel} title={`Welcome, ${managerName.split(' ')[0]}`} description="Live occupancy, pending rent, and available beds across your PG.">
        <button type="button" className="button button-secondary" onClick={exportOverview}><Download size={16} /> Report</button>
        <button type="button" className="button button-primary" onClick={onAddResident}><Plus size={17} /> Add tenant</button>
      </PageHeader>

      <div className="neu-dashboard">
        <div className="neu-summary-grid is-four-up">
          <section className="neu-orb-card">
            <div className="neu-orb-head">
              <div className="neu-orb-metric">
                <strong>{occupancy}%</strong>
                <span>Occupied</span>
              </div>
              <span className="neu-orb-sphere" aria-hidden="true" />
            </div>

            <div className="neu-orb-foot">
              <strong>{selectedProperty === 'All properties' ? PROPERTIES[0].name : selectedProperty}</strong>
              <p>
                {occupiedBeds} active tenants · {openLeads} open leads
              </p>
            </div>
          </section>

          <CircularDialGauge
            value={displayPending}
            label="Pending rent"
            sublabel={`${pendingResidents.length} unpaid`}
            percent={pendingRentPercent}
            gradientId="gaugeGradPendingRent"
            colors={['#7c5cff', '#e040fb', '#ff6b7a']}
            compactValue
            onClick={() => onNavigate('Payments')}
          />

          <CircularDialGauge
            value={String(vacantBeds)}
            label="Available beds"
            sublabel={`of ${totalBeds} beds`}
            percent={availablePercent}
            gradientId="gaugeGradAvailableBeds"
            colors={['#38bdf8', '#2979ff', '#7c5cff']}
            onClick={() => onNavigate('Flats')}
          />

          <CircularDialGauge
            value={`${collectionRate}%`}
            label="Rent collected"
            sublabel={collected >= 100000 ? formatCompactCurrency(collected) : formatCurrency(collected)}
            percent={collectionRate}
            gradientId="gaugeGradCollected"
            colors={['#2979ff', '#7c5cff', '#e040fb']}
            onClick={() => onNavigate('Payments')}
          />
        </div>

        <section className="neu-list-card" aria-label="Recent tenant activity">
          {listRows.length > 0 ? listRows.map(row => (
            <button
              key={row.id}
              type="button"
              className="neu-list-row"
              onClick={() => row.residentId ? onViewResident(row.residentId) : onNavigate('Tenants')}
            >
              <span className="neu-badge-circle">{row.badge}</span>
              <div className="neu-list-copy">
                <strong>{row.title}</strong>
                <small>{row.subtitle}</small>
              </div>
              <div className="neu-list-amount">
                <strong>{row.amount}</strong>
                <small>{row.date}</small>
              </div>
            </button>
          )) : (
            <button type="button" className="neu-list-row" onClick={onAddResident}>
              <span className="neu-badge-circle">+</span>
              <div className="neu-list-copy">
                <strong>No transactions yet</strong>
                <small>Add a tenant or record a rent payment</small>
              </div>
              <div className="neu-list-amount">
                <strong>+ Add</strong>
                <small>Get started</small>
              </div>
            </button>
          )}
        </section>
      </div>

      <FlatExplorer rooms={scopedRooms} residents={scopedResidents} onViewResident={onViewResident} />
    </>
  )
}
