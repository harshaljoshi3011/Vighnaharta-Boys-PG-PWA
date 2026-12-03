import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, BedDouble, Building2, CheckCircle2, ChevronRight, Clock3, Download, MessageSquareText, Plus, Sparkles, Users, WalletCards } from 'lucide-react'
import { PROPERTIES, downloadCsv, formatCurrency, formatDate, getCurrentRentMonth, getRentMonthOptions, getResidentRoomLabel, type Inquiry, type Page, type Payment, type PropertyName, type Resident, type Room } from '../data'
import { Avatar, PageHeader, ProgressBar, SectionHeader, StatCard, StatusBadge } from '../components/ui'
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

export default function Dashboard({ residents, rooms, payments, inquiries, selectedProperty, managerName, onNavigate, onSelectProperty, onAddResident, onViewResident, onAddInquiry }: DashboardProps) {
  const CURRENT_RENT_MONTH = getCurrentRentMonth()
  const RENT_MONTHS = getRentMonthOptions(6).reverse().map(key => ({
    key,
    label: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(`${key} 1`)),
  }))
  const scopedResidents = residents.filter(resident => selectedProperty === 'All properties' || resident.property === selectedProperty)
  const activeResidents = scopedResidents.filter(resident => resident.status === 'Active')
  const scopedRooms = rooms.filter(room => selectedProperty === 'All properties' || room.property === selectedProperty)
  const scopedInquiries = inquiries.filter(inquiry => selectedProperty === 'All properties' || inquiry.property === selectedProperty)
  const totalBeds = scopedRooms.reduce((sum, room) => sum + room.capacity, 0)
  const occupiedBeds = activeResidents.length
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds)
  const occupancy = totalBeds ? Math.round(occupiedBeds / totalBeds * 100) : 0
  const pendingResidents = activeResidents.filter(resident => resident.rentStatus !== 'Paid')
  const paidResidents = activeResidents.filter(resident => resident.rentStatus === 'Paid')
  const outstanding = pendingResidents.reduce((sum, resident) => sum + resident.rent, 0)
  const scopedResidentIds = new Set(scopedResidents.map(resident => resident.id))
  const scopedPayments = payments.filter(payment => scopedResidentIds.has(payment.residentId))
  const monthPayments = scopedPayments.filter(payment => payment.month === CURRENT_RENT_MONTH)
  const currentMonthLabel = CURRENT_RENT_MONTH.split(' ')[0]
  const collected = monthPayments.filter(payment => payment.status === 'Paid').reduce((sum, payment) => sum + payment.amount, 0)
  const recentPayments = [...scopedPayments].filter(payment => payment.paidOn).sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? '')).slice(0, 5)
  const recentInquiries = [...scopedInquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).slice(0, 4)
  const chartData = RENT_MONTHS.map(month => {
    const entries = scopedPayments.filter(payment => payment.month === month.key)
    return {
      month: month.label,
      collected: entries.filter(payment => payment.status === 'Paid').reduce((sum, payment) => sum + payment.amount, 0),
      pending: entries.filter(payment => payment.status !== 'Paid').reduce((sum, payment) => sum + payment.amount, 0),
    }
  })

  const [dateLabel] = useState(() => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date()))
  const exportOverview = () => {
    downloadCsv(`vighnaharta-overview-${CURRENT_RENT_MONTH.toLowerCase().replace(' ', '-')}.csv`, [
      ['Metric', 'Value'],
      ['Property', selectedProperty],
      ['Active tenants', occupiedBeds],
      ['Pending payments', pendingResidents.length],
      ['Completed payments', paidResidents.length],
      ['Total beds', totalBeds],
      ['Occupancy', `${occupancy}%`],
      [`Collected in ${CURRENT_RENT_MONTH}`, collected],
      ['Outstanding rent', outstanding],
    ])
  }

  return (
    <>
      <PageHeader eyebrow={dateLabel} title={`Good morning, ${managerName.split(' ')[0]}`} description="Here’s what’s happening across your PG today.">
        <button className="button button-secondary" onClick={exportOverview}><Download size={16} /> Download report</button>
        <button className="button button-primary" onClick={onAddResident}><Plus size={17} /> Add tenant</button>
      </PageHeader>

      <div className="stats-grid">
        <StatCard label="Pending payments" value={String(pendingResidents.length)} icon={<Clock3 size={21} />} tone="amber" note={`${formatCurrency(outstanding)} outstanding`} />
        <StatCard label="Completed payments" value={String(paidResidents.length)} icon={<CheckCircle2 size={21} />} tone="sage" note={`${formatCurrency(collected)} collected`} />
        <StatCard label="Active tenants" value={String(occupiedBeds)} icon={<Users size={21} />} tone="blue" note={selectedProperty === 'All properties' ? `${PROPERTIES.length} ${PROPERTIES.length === 1 ? 'property' : 'properties'}` : selectedProperty} />
        <StatCard label="Bed occupancy" value={`${occupancy}%`} icon={<BedDouble size={21} />} tone="lavender" note={`${vacantBeds} beds available`} />
      </div>

      <div className="dashboard-main-grid">
        <section className="panel revenue-panel">
          <SectionHeader title="Rent collection" subtitle="Live payment history across the last 6 months" action={<div className="chart-legend"><span><i className="legend-dot legend-sage" />Collected</span><span><i className="legend-dot legend-amber" />Outstanding</span></div>} />
          <div className="revenue-summary"><div><span>{currentMonthLabel} collection</span><strong>{formatCurrency(collected)}</strong></div><span className="positive-pill"><WalletCards size={13} /> {paidResidents.length} completed</span></div>
          <div className="revenue-chart" aria-label="Rent collection chart">
            <ResponsiveContainer width="100%" height={255}>
              <AreaChart data={chartData} margin={{ top: 12, right: 5, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22c55e" stopOpacity={0.28} /><stop offset="95%" stopColor="#22c55e" stopOpacity={0.01} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 5" vertical={false} stroke="#32343a" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#a3a3a3', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#a3a3a3', fontSize: 11 }} tickFormatter={value => `₹${Math.round(Number(value) / 1000)}k`} width={55} />
                <Tooltip formatter={value => formatCurrency(Number(value))} contentStyle={{ borderRadius: 12, border: '1px solid #32343a', background: '#212226', color: '#f5f5f5', boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)', fontSize: 12 }} itemStyle={{ color: '#f5f5f5' }} labelStyle={{ color: '#a3a3a3' }} />
                <Area type="monotone" dataKey="collected" stroke="#22c55e" strokeWidth={2.5} fill="url(#revenueGradient)" activeDot={{ r: 5, strokeWidth: 3, stroke: '#212226' }} />
                <Area type="monotone" dataKey="pending" stroke="#f87171" strokeWidth={1.8} strokeDasharray="5 5" fill="transparent" activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel occupancy-panel">
          <SectionHeader title="Occupancy" subtitle="Live bed availability" />
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={205}>
              <PieChart>
                <Pie data={[{ name: 'Occupied', value: occupiedBeds }, { name: 'Available', value: vacantBeds }]} dataKey="value" innerRadius={67} outerRadius={87} startAngle={90} endAngle={-270} stroke="none" cornerRadius={6} paddingAngle={2}>
                  <Cell fill="#22c55e" />
                  <Cell fill="#32343a" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-label"><strong>{occupancy}%</strong><span>occupied</span></div>
          </div>
          <div className="occupancy-legend">
            <div><span><i className="legend-dot legend-sage" />Occupied beds</span><strong>{occupiedBeds}</strong></div>
            <div><span><i className="legend-dot legend-gray" />Available beds</span><strong>{vacantBeds}</strong></div>
            <div><span><i className="legend-dot legend-dark" />Total capacity</span><strong>{totalBeds}</strong></div>
          </div>
          <button className="occupancy-link" onClick={() => onNavigate('Rooms')}>Browse flats and rooms <ChevronRight size={15} /></button>
        </section>
      </div>

      <FlatExplorer rooms={scopedRooms} residents={scopedResidents} onViewResident={onViewResident} />

      <div className="dashboard-bottom-grid">
        <section className="panel recent-payments-panel">
          <SectionHeader title="Recent payments" subtitle="Latest rent transactions" action={<button className="text-button" onClick={() => onNavigate('Payments')}>View all <ArrowRight size={14} /></button>} />
          {recentPayments.length ? <div className="table-scroll">
            <table className="data-table compact-table">
              <thead><tr><th>Tenant</th><th>Payment date</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>{recentPayments.map(payment => {
                const resident = residents.find(item => item.id === payment.residentId)
                if (!resident) return null
                return <tr key={payment.id}><td><button className="person-cell" onClick={() => onViewResident(resident.id)}><Avatar name={resident.name} size="sm" /><span><strong>{resident.name}</strong><small>{getResidentRoomLabel(resident)}</small></span></button></td><td>{formatDate(payment.paidOn)}</td><td className="amount-cell">{formatCurrency(payment.amount)}</td><td><StatusBadge status={payment.status} /></td></tr>
              })}</tbody>
            </table>
          </div> : <div className="dashboard-empty"><WalletCards size={24} /><strong>No payments yet</strong><span>Recorded rent payments will appear here.</span></div>}
        </section>

        <section className="panel inquiries-preview-panel">
          <SectionHeader title="Recent inquiries" subtitle="Latest admission leads" action={<button className="text-button" onClick={() => onNavigate('Inquiries')}>View all <ArrowRight size={14} /></button>} />
          <div className="inquiry-preview-list">
            {recentInquiries.map(inquiry => <button className="inquiry-preview" key={inquiry.id} onClick={() => onNavigate('Inquiries')}><span className="notification-icon notification-sage"><MessageSquareText size={17} /></span><span><strong>{inquiry.name}</strong><small>{inquiry.property} · {inquiry.preferredRoom || 'No preference'}</small></span><StatusBadge status={inquiry.status} /></button>)}
            {!recentInquiries.length && <div className="dashboard-empty"><MessageSquareText size={24} /><strong>No inquiries yet</strong><span>Add a lead to start the admissions pipeline.</span><button className="button button-secondary button-small" onClick={onAddInquiry}><Plus size={14} /> Add inquiry</button></div>}
          </div>
        </section>
      </div>

      <section className="properties-section">
        <SectionHeader title="Your properties" subtitle="Occupancy at a glance" action={selectedProperty !== 'All properties' && <button className="text-button" onClick={() => onSelectProperty('All properties')}>Show all properties</button>} />
        <div className="property-grid">
          {PROPERTIES.filter(property => selectedProperty === 'All properties' || property.name === selectedProperty).map(property => {
            const propertyResidents = residents.filter(resident => resident.property === property.name && resident.status === 'Active')
            const propertyRooms = rooms.filter(room => room.property === property.name)
            const capacity = propertyRooms.reduce((sum, room) => sum + room.capacity, 0)
            const percent = capacity ? Math.round(propertyResidents.length / capacity * 100) : 0
            return <button className={`property-card property-${property.color}`} key={property.name} onClick={() => onNavigate('Rooms', property.name)}>
              <div className="property-card-top"><span className="property-icon"><Building2 size={22} /></span><span className="property-gender"><Sparkles size={13} />{property.gender} PG</span></div>
              <h3>{property.name}</h3><p>{property.address}</p>
              <div className="property-card-stats"><span><strong>{propertyResidents.length}</strong> tenants</span><span><strong>{propertyRooms.length}</strong> rooms</span><span><strong>{Math.max(0, capacity - propertyResidents.length)}</strong> beds free</span></div>
              <ProgressBar value={percent} tone={property.color} />
              <div className="property-card-foot"><span>{percent}% occupied</span><span>View property <ChevronRight size={14} /></span></div>
            </button>
          })}
        </div>
      </section>
    </>
  )
}
