import { useState } from 'react'
import { CheckCircle2, Clock3, Download, Eye, LogOut, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { downloadCsv, formatCurrency, formatDate, type PropertyName, type Resident, type Room } from '../data'
import { EmptyState, GlassSelect, PageHeader, StatCard, StatusBadge } from '../components/ui'

interface TenantsProps {
  residents: Resident[]
  rooms: Room[]
  selectedProperty: 'All properties' | PropertyName
  onAdd: () => void
  onView: (residentId: string) => void
  onEdit: (residentId: string) => void
  onLeave: (residentId: string) => void
  onDelete: (residentId: string) => void
}

const compareByRoomAndBed = (a: Resident, b: Resident) => {
  if (!a.room && b.room) return 1
  if (a.room && !b.room) return -1
  const roomOrder = a.room.localeCompare(b.room, undefined, { numeric: true, sensitivity: 'base' })
  if (roomOrder) return roomOrder
  const bedOrder = (a.bed ?? Number.MAX_SAFE_INTEGER) - (b.bed ?? Number.MAX_SAFE_INTEGER)
  if (bedOrder) return bedOrder
  if (a.status !== b.status) return a.status === 'Active' ? -1 : 1
  return a.name.localeCompare(b.name)
}

export default function Tenants({ residents, rooms, selectedProperty, onAdd, onView, onEdit, onLeave, onDelete }: TenantsProps) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'All' | Resident['status']>('All')
  const scoped = residents.filter(resident => selectedProperty === 'All properties' || resident.property === selectedProperty)
  const filtered = scoped.filter(resident => {
    const query = search.toLowerCase().trim()
    return (status === 'All' || resident.status === status) && (!query || [resident.name, resident.phone, resident.email, resident.property, resident.room, resident.occupation, resident.id].some(value => value.toLowerCase().includes(query)))
  }).sort(compareByRoomAndBed)
  const activeCount = scoped.filter(resident => resident.status === 'Active').length
  const leftCount = scoped.filter(resident => resident.status === 'Inactive').length
  const unpaidCount = scoped.filter(resident => resident.status === 'Active' && resident.rentStatus !== 'Paid').length
  const roomsByNumber = new Map(rooms.map(room => [`${room.property}:${room.number}`, room]))
  const getAssignmentLabel = (resident: Resident) => {
    const room = roomsByNumber.get(`${resident.property}:${resident.room}`)
    return [
      room?.flat ? `Flat ${room.flat}` : '',
      resident.room ? `Room ${resident.room}` : '',
      resident.bed ? `Bed ${String(resident.bed).padStart(2, '0')}` : '',
    ].filter(Boolean).join(' · ') || 'No room assigned'
  }
  const exportTenants = () => {
    downloadCsv(`vighnaharta-tenants-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Tenant ID', 'Full name', 'Gender', 'Phone number', 'Email', 'Occupation', 'Property', 'Flat', 'Room name', 'Room number', 'Bed number', 'Monthly rent (INR)', 'Security deposit (INR)', 'Rent status', 'Tenant status', 'Joining date', 'Next rent due date'],
      ...scoped.map(resident => {
        const room = roomsByNumber.get(`${resident.property}:${resident.room}`)
        return [
          resident.id,
          resident.name,
          resident.gender,
          resident.phone,
          resident.email,
          resident.occupation,
          resident.property,
          room?.flat ?? '',
          room?.roomType ?? '',
          resident.room,
          resident.bed ?? '',
          resident.rent,
          resident.deposit,
          resident.rentStatus,
          resident.status,
          resident.joined,
          resident.dueDate,
        ]
      }),
    ])
  }

  return (
    <>
      <PageHeader eyebrow="Resident management" title="Tenants" description="View every tenant, update their information, or mark them as left.">
        <button className="button button-secondary" onClick={exportTenants}><Download size={16} /> Download Excel</button>
        <button className="button button-primary" onClick={onAdd}><Plus size={17} /> Add tenant</button>
      </PageHeader>

      <div className="stats-grid stats-grid-four">
        <StatCard label="Total tenants" value={String(scoped.length)} icon={<Users size={21} />} tone="blue" note="Active and left" />
        <StatCard label="Active tenants" value={String(activeCount)} icon={<CheckCircle2 size={21} />} tone="sage" note="Currently staying" />
        <StatCard label="Left tenants" value={String(leftCount)} icon={<LogOut size={21} />} tone="lavender" note="Payment history kept" />
        <StatCard label="Unpaid tenants" value={String(unpaidCount)} icon={<Clock3 size={21} />} tone="amber" note="Pending or overdue" />
      </div>

      <section className="panel list-panel tenants-panel">
        <div className="list-toolbar">
          <div><h2 className="panel-title">All tenants</h2><p className="panel-subtitle">{filtered.length} {filtered.length === 1 ? 'tenant' : 'tenants'} in this view</p></div>
          <div className="filter-row">
            <label className="search-field"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search tenants..." aria-label="Search tenants" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
            <GlassSelect
              value={status}
              options={[
                { value: 'All', label: 'All status' },
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Left' },
              ]}
              onChange={setStatus}
              ariaLabel="Filter tenants by status"
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table tenants-table">
            <thead><tr><th>Tenant</th><th>Contact</th><th>Assignment</th><th>Monthly rent</th><th>Paid</th><th>Unpaid</th><th>Tenant status</th><th>Joined</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {filtered.map(resident => <tr key={resident.id}>
                <td><button className="person-cell tenant-name-cell" onClick={() => onView(resident.id)}><span><strong>{resident.name}</strong><small>{resident.occupation || resident.id}</small></span></button></td>
                <td><div className="two-line-cell"><a href={`tel:${resident.phone.replaceAll(' ', '')}`}>{resident.phone}</a><a href={`mailto:${resident.email}`}>{resident.email}</a></div></td>
                <td><div className="two-line-cell"><strong>{resident.property}</strong><small>{getAssignmentLabel(resident)}</small></div></td>
                <td className="amount-cell">{formatCurrency(resident.rent)}</td>
                <td>{resident.rentStatus === 'Paid' ? <StatusBadge status="Paid" /> : <span className="muted">—</span>}</td>
                <td>{resident.rentStatus !== 'Paid' ? <StatusBadge status={resident.rentStatus} /> : <span className="muted">—</span>}</td>
                <td><StatusBadge status={resident.status} /></td>
                <td>{formatDate(resident.joined)}</td>
                <td><div className="row-actions">
                  <button className="icon-button" onClick={() => onView(resident.id)} aria-label={`View ${resident.name}`} title="View tenant"><Eye size={16} /></button>
                  <button className="icon-button" onClick={() => onEdit(resident.id)} aria-label={`Edit ${resident.name}`} title="Edit tenant"><Pencil size={16} /></button>
                  {resident.status === 'Active' && <button className="icon-button delete-button" onClick={() => onLeave(resident.id)} aria-label={`Mark ${resident.name} as left`} title="Mark as left"><LogOut size={16} /></button>}
                  <button className="icon-button delete-button" onClick={() => onDelete(resident.id)} aria-label={`Delete ${resident.name}`} title="Delete tenant"><Trash2 size={16} /></button>
                </div></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {!filtered.length && <EmptyState title={scoped.length ? 'No tenants found' : 'No tenants yet'} description={scoped.length ? 'Try another search or status filter.' : 'Add your first tenant to get started.'} action={<button className="button button-primary" onClick={onAdd}><Plus size={16} /> Add tenant</button>} />}
        <footer className="table-footer"><span>Showing {filtered.length} tenants</span><button className="text-button" onClick={onAdd}>Add new tenant <Plus size={14} /></button></footer>
      </section>
    </>
  )
}
