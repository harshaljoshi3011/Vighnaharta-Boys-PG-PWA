import { useState } from 'react'
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, ArrowUp, BedDouble, Building2, Check, CheckCircle2, ChevronRight, Clock3, Crown, Download, Eye, MessageSquareText, Plus, Search, Settings, Sparkles, Users, WalletCards } from 'lucide-react'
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
  const [quickQuery, setQuickQuery] = useState('')
  const [showOccupied, setShowOccupied] = useState(true)
  const [showAvailable, setShowAvailable] = useState(true)
  const [showLeads, setShowLeads] = useState(true)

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
  const paidRate = activeResidents.length ? Math.round(paidResidents.length / activeResidents.length * 100) : 0

  const scopedResidentIds = new Set(scopedResidents.map(resident => resident.id))
  const scopedPayments = payments.filter(payment => scopedResidentIds.has(payment.residentId))
  const monthPayments = scopedPayments.filter(payment => payment.month === CURRENT_RENT_MONTH)
  const currentMonthLabel = CURRENT_RENT_MONTH.split(' ')[0]
  const collected = monthPayments.filter(payment => payment.status === 'Paid').reduce((sum, payment) => sum + payment.amount, 0)
  const expectedTotal = collected + outstanding
  const collectionRate = expectedTotal ? Math.round(collected / expectedTotal * 100) : 0

  const recentPayments = [...scopedPayments].filter(payment => payment.paidOn).sort((a, b) => (b.paidOn ?? '').localeCompare(a.paidOn ?? '')).slice(0, 5)
  const recentInquiries = [...scopedInquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).slice(0, 4)
  const openLeads = scopedInquiries.filter(inquiry => !['Converted', 'Closed'].includes(inquiry.status)).length

  const chartData = RENT_MONTHS.map(month => {
    const entries = scopedPayments.filter(payment => payment.month === month.key)
    return {
      month: month.label,
      collected: entries.filter(payment => payment.status === 'Paid').reduce((sum, payment) => sum + payment.amount, 0),
      pending: entries.filter(payment => payment.status !== 'Paid').reduce((sum, payment) => sum + payment.amount, 0),
    }
  })

  const maxMonthlyCollected = Math.max(...chartData.map(item => item.collected), 1)

  const trimmedQuickQuery = quickQuery.trim().toLowerCase()
  const quickMatches = trimmedQuickQuery
    ? scopedResidents.filter(resident =>
      [resident.name, resident.room, resident.phone, resident.occupation].some(value => value.toLowerCase().includes(trimmedQuickQuery))
    ).slice(0, 3)
    : []

  const activeDonutSegments = [
    ...(showOccupied ? [{ name: 'Occupied beds', value: occupiedBeds, color: '#2ee898' }] : []),
    ...(showAvailable ? [{ name: 'Available beds', value: vacantBeds, color: '#1e62ff' }] : []),
    ...(showLeads ? [{ name: 'Open inquiries', value: openLeads, color: '#7c5cff' }] : []),
  ].filter(segment => segment.value > 0)

  const donutData = activeDonutSegments.length
    ? activeDonutSegments
    : [{ name: 'No data', value: 1, color: '#152639' }]

  const donutTotal = activeDonutSegments.reduce((sum, item) => sum + item.value, 0)
  const donutCenterValue = showOccupied && !showAvailable && !showLeads
    ? `${occupancy}%`
    : String(donutTotal)
  const donutCenterCaption = showOccupied && !showAvailable && !showLeads ? 'occupied' : 'total units'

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

      <div className="dashboard-glass-stage">
      <div className="stats-grid">
        <StatCard label="Pending payments" value={String(pendingResidents.length)} icon={<Clock3 size={21} />} tone="amber" note={`${formatCurrency(outstanding)} outstanding`} />
        <StatCard label="Completed payments" value={String(paidResidents.length)} icon={<CheckCircle2 size={21} />} tone="sage" note={`${formatCurrency(collected)} collected`} />
        <StatCard label="Active tenants" value={String(occupiedBeds)} icon={<Users size={21} />} tone="blue" note={selectedProperty === 'All properties' ? `${PROPERTIES.length} ${PROPERTIES.length === 1 ? 'property' : 'properties'}` : selectedProperty} />
        <StatCard label="Bed occupancy" value={`${occupancy}%`} icon={<BedDouble size={21} />} tone="lavender" note={`${vacantBeds} beds available`} />
      </div>

      {/* Signature 3-Column Bento Dashboard matching the reference UI */}
      <div className="dashboard-bento-grid">
        {/* Left Card: Quick Desk with underline input + luminous mint pill CTA */}
        <section className="panel quick-desk-card">
          <div className="quick-desk-header">
            <h2>Quick Desk</h2>
            <span className="quick-desk-crown" title="Vighnaharta Boys PG"><Crown size={16} /></span>
          </div>

          <label className="underline-field">
            <input
              value={quickQuery}
              onChange={event => setQuickQuery(event.target.value)}
              placeholder="Find tenant, room, phone..."
              aria-label="Quick search tenant or room"
            />
            <Search size={16} />
          </label>

          {trimmedQuickQuery && (
            <div className="quick-desk-results">
              {quickMatches.length ? quickMatches.map(resident => (
                <button key={resident.id} type="button" className="quick-desk-result-row" onClick={() => onViewResident(resident.id)}>
                  <span>
                    <strong>{resident.name}</strong>
                    <small>{getResidentRoomLabel(resident)}</small>
                  </span>
                  <StatusBadge status={resident.rentStatus} />
                </button>
              )) : <span className="muted" style={{ padding: '6px 8px' }}>No matching tenants found</span>}
            </div>
          )}

          <div className="quick-desk-metrics">
            <div className="quick-desk-metric-row">
              <span>Active tenants</span>
              <strong>{occupiedBeds} / {totalBeds} <Users size={14} /></strong>
            </div>
            <div className="quick-desk-metric-row">
              <span>Pending dues</span>
              <strong>{formatCurrency(outstanding)} <Clock3 size={14} /></strong>
            </div>
            <div className="quick-desk-metric-row">
              <span>Open leads</span>
              <strong>{openLeads} <Eye size={14} /></strong>
            </div>
          </div>

          <button type="button" className="quick-desk-link" onClick={() => onNavigate('Payments')}>
            Review pending rent dues?
          </button>

          <div className="quick-desk-actions">
            <button type="button" className="button button-primary" onClick={onAddResident}>
              <Plus size={16} /> Add Tenant
            </button>
            <button type="button" className="button button-secondary" onClick={onAddInquiry}>
              <MessageSquareText size={15} /> Add Inquiry
            </button>
          </div>
        </section>

        {/* Center Stack: Glowing Emerald Spline Chart + Today Inset Card + Vertical Capsule Pulse Card */}
        <div className="dashboard-center-stack">
          <section className="panel revenue-panel">
            <SectionHeader
              title="Rent collection"
              subtitle="Live 6-month trajectory"
              action={
                <div className="chart-legend">
                  <span><i className="legend-dot legend-sage" />Collected</span>
                  <span><i className="legend-dot legend-amber" />Pending</span>
                </div>
              }
            />

            <div className="revenue-chart" aria-label="Rent collection chart">
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={chartData} margin={{ top: 14, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2ee898" stopOpacity={0.44} />
                      <stop offset="55%" stopColor="#14b8a6" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="#0c1723" stopOpacity={0} />
                    </linearGradient>
                    <filter id="mintNeonGlow" x="-10%" y="-30%" width="120%" height="160%">
                      <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#2ee898" floodOpacity="0.65" />
                    </filter>
                  </defs>
                  <XAxis dataKey="month" hide />
                  <YAxis hide domain={[0, (dataMax: number) => Math.max(Math.round(dataMax * 1.18), 1000)]} />
                  <Tooltip
                    formatter={value => formatCurrency(Number(value))}
                    contentStyle={{
                      borderRadius: 16,
                      border: '1px solid rgba(255,255,255,0.18)',
                      background: 'rgba(12, 26, 42, 0.78)',
                      backdropFilter: 'blur(18px)',
                      color: '#ffffff',
                      boxShadow: '0 14px 35px rgba(0, 0, 0, 0.45)',
                      fontSize: 12,
                    }}
                    itemStyle={{ color: '#e2edf5' }}
                    labelStyle={{ color: '#8aa3ba' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="collected"
                    stroke="#2ee898"
                    strokeWidth={3}
                    filter="url(#mintNeonGlow)"
                    fill="url(#revenueGradient)"
                    activeDot={{ r: 5, fill: '#2ee898', strokeWidth: 3, stroke: '#0c1723' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="pending"
                    stroke="#ff6b7a"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                    fill="transparent"
                    activeDot={{ r: 4 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="revenue-month-strip">
              {chartData.map((item, index) => {
                const isLatest = index === chartData.length - 1
                return (
                  <div key={item.month} className={`revenue-month-pill ${isLatest ? 'is-current' : ''}`}>
                    {isLatest && <span className="revenue-month-dot" />}
                    <span>{item.month}</span>
                  </div>
                )
              })}
            </div>

            <div className="revenue-today-card">
              <div className="revenue-today-left">
                <span>{currentMonthLabel} collected</span>
                <strong>{formatCurrency(collected)}</strong>
              </div>
              <div className="revenue-today-right">
                <span className="revenue-today-pct">{collectionRate}%</span>
                <span className="revenue-today-badge" title={`${paidResidents.length} tenants paid`}>
                  <ArrowUp size={15} strokeWidth={2.8} />
                </span>
              </div>
            </div>
          </section>

          <section className="panel pulse-card" aria-label="Monthly transaction velocity">
            <div className="pulse-bars">
              {chartData.map(item => {
                const pct = item.collected > 0 ? Math.max(18, Math.round(item.collected / maxMonthlyCollected * 100)) : 14
                return (
                  <div className="pulse-bar-item" key={item.month} title={`${item.month}: ${formatCurrency(item.collected)}`}>
                    <div className="pulse-bar-track">
                      <div className="pulse-bar-fill" style={{ height: `${pct}%` }} />
                    </div>
                    <span>{item.month}</span>
                  </div>
                )
              })}
            </div>
            <button type="button" className="pulse-action-pill" onClick={() => onNavigate('Payments')}>
              Transactions <ArrowRight size={14} />
            </button>
          </section>
        </div>

        {/* Right Card: PG Breakdown with 3 gradient bars + multi-color ring donut + 3 check toggles */}
        <section className="panel breakdown-panel">
          <div className="breakdown-header">
            <h2>PG Breakdown</h2>
            <button type="button" className="breakdown-gear" onClick={() => onNavigate('Settings')} aria-label="Open settings" title="Settings">
              <Settings size={18} />
            </button>
          </div>

          <div className="breakdown-bars">
            <div className="breakdown-bar-row">
              <div className="breakdown-bar-head"><span>Rent collected</span><strong>{collectionRate}%</strong></div>
              <div className="breakdown-track"><span className="breakdown-fill breakdown-fill-mint" style={{ width: `${Math.min(100, Math.max(6, collectionRate))}%` }} /></div>
            </div>
            <div className="breakdown-bar-row">
              <div className="breakdown-bar-head"><span>Paid tenants</span><strong>{paidRate}%</strong></div>
              <div className="breakdown-track"><span className="breakdown-fill breakdown-fill-purple" style={{ width: `${Math.min(100, Math.max(6, paidRate))}%` }} /></div>
            </div>
            <div className="breakdown-bar-row">
              <div className="breakdown-bar-head"><span>Bed occupancy</span><strong>{occupancy}%</strong></div>
              <div className="breakdown-track"><span className="breakdown-fill breakdown-fill-blue" style={{ width: `${Math.min(100, Math.max(6, occupancy))}%` }} /></div>
            </div>
          </div>

          <div className="breakdown-donut-row">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height={132}>
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    innerRadius={44}
                    outerRadius={59}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    cornerRadius={8}
                    paddingAngle={activeDonutSegments.length > 1 ? 4 : 0}
                  >
                    {donutData.map(entry => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-label">
                <strong>{donutCenterValue}</strong>
                <span>{donutCenterCaption}</span>
              </div>
            </div>

            <div className="breakdown-toggles">
              <div className="check-toggle-row">
                <div className="check-toggle-label"><span>Occupied</span><strong>{occupiedBeds} beds</strong></div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showOccupied}
                  aria-label="Toggle occupied beds on chart"
                  className={`check-toggle check-toggle-mint ${showOccupied ? 'is-on' : ''}`}
                  onClick={() => setShowOccupied(value => !value)}
                >
                  <span className="check-toggle-thumb"><Check size={12} strokeWidth={3} /></span>
                </button>
              </div>

              <div className="check-toggle-row">
                <div className="check-toggle-label"><span>Available</span><strong>{vacantBeds} beds</strong></div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showAvailable}
                  aria-label="Toggle available beds on chart"
                  className={`check-toggle check-toggle-blue ${showAvailable ? 'is-on' : ''}`}
                  onClick={() => setShowAvailable(value => !value)}
                >
                  <span className="check-toggle-thumb"><Check size={12} strokeWidth={3} /></span>
                </button>
              </div>

              <div className="check-toggle-row">
                <div className="check-toggle-label"><span>Open leads</span><strong>{openLeads}</strong></div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showLeads}
                  aria-label="Toggle open leads on chart"
                  className={`check-toggle check-toggle-purple ${showLeads ? 'is-on' : ''}`}
                  onClick={() => setShowLeads(value => !value)}
                >
                  <span className="check-toggle-thumb"><Check size={12} strokeWidth={3} /></span>
                </button>
              </div>
            </div>
          </div>

          <button type="button" className="occupancy-link" onClick={() => onNavigate('Rooms')}>
            Browse flats and rooms <ChevronRight size={15} />
          </button>
        </section>
      </div>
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
