import { useState } from 'react'
import { ArrowRight, BedDouble, Building2, Check, DoorOpen, Pencil, Plus, Search, Trash2, UserPlus, Users, Wrench } from 'lucide-react'
import { PROPERTIES, formatCurrency, type PropertyName, type Resident, type Room } from '../data'
import { Avatar, EmptyState, GlassSelect, PageHeader, ProgressBar, StatCard, StatusBadge } from '../components/ui'
import FlatExplorer from '../components/FlatExplorer'

interface RoomsProps {
  rooms: Room[]
  residents: Resident[]
  selectedProperty: 'All properties' | PropertyName
  onAdd: () => void
  onView: (roomId: string) => void
  onAssign: (roomNumber: string) => void
  onEditRoom: (roomId: string) => void
  onViewResident: (residentId: string) => void
  onDelete: (roomId: string) => void
}

export default function Rooms({ rooms, residents, selectedProperty, onAdd, onView, onAssign, onEditRoom, onViewResident, onDelete }: RoomsProps) {
  const [search, setSearch] = useState('')
  const [floor, setFloor] = useState('All')
  const [showStandaloneRooms, setShowStandaloneRooms] = useState(false)
  const scopedRooms = rooms.filter(room => !room.flat && (selectedProperty === 'All properties' || room.property === selectedProperty))
  const occupantsFor = (room: Room) => residents.filter(resident => resident.room === room.number && resident.status === 'Active')
  const totalBeds = scopedRooms.reduce((sum, room) => sum + room.capacity, 0)
  const occupiedBeds = scopedRooms.reduce((sum, room) => sum + occupantsFor(room).length, 0)
  const availableBeds = scopedRooms.filter(room => room.status !== 'Maintenance').reduce((sum, room) => sum + Math.max(0, room.capacity - occupantsFor(room).length), 0)
  const maintenanceRooms = scopedRooms.filter(room => room.status === 'Maintenance').length
  const floors = [...new Set(scopedRooms.map(room => room.floor))].sort()

  const filtered = scopedRooms.filter(room => {
    const query = search.toLowerCase().trim()
    return (floor === 'All' || room.floor === Number(floor)) && (!query || [room.number, room.property, ...room.amenities].some(value => value.toLowerCase().includes(query)))
  })

  return (
    <>
      <PageHeader eyebrow="PG spaces & availability" title="Flats & rooms" description="Browse a flat, open a room, then select a tenant to view their information.">
        <button className="button button-secondary" onClick={() => setShowStandaloneRooms(value => !value)}><DoorOpen size={16} /> {showStandaloneRooms ? 'Hide' : 'Show'} standalone rooms ({scopedRooms.length})</button>
        <button className="button button-primary" onClick={onAdd}><Plus size={17} /> Add room</button>
      </PageHeader>

      <FlatExplorer rooms={rooms.filter(room => selectedProperty === 'All properties' || room.property === selectedProperty)} residents={residents} onViewResident={onViewResident} />

      {showStandaloneRooms && <>
      <div className="stats-grid stats-grid-four">
        <StatCard label="Total rooms" value={String(scopedRooms.length)} icon={<DoorOpen size={21} />} tone="sage" note={`${totalBeds} total beds`} />
        <StatCard label="Occupied beds" value={String(occupiedBeds)} icon={<BedDouble size={21} />} tone="blue" note={`${totalBeds ? Math.round(occupiedBeds / totalBeds * 100) : 0}% occupancy`} />
        <StatCard label="Available beds" value={String(availableBeds)} icon={<Users size={21} />} tone="lavender" note="Ready to assign" />
        <StatCard label="Under maintenance" value={String(maintenanceRooms)} icon={<Wrench size={21} />} tone="amber" note="Requires attention" />
      </div>

      <section className="rooms-section">
        <div className="list-toolbar rooms-toolbar">
          <div className="tab-list" role="tablist" aria-label="Room list">
            <button role="tab" aria-selected="true" className="is-active">All rooms<span>{scopedRooms.length}</span></button>
          </div>
          <div className="filter-row">
            <label className="search-field"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search rooms or amenities..." aria-label="Search rooms" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
            <GlassSelect
              value={floor}
              options={[
                { value: 'All', label: 'All floors' },
                ...floors.map(item => ({ value: String(item), label: `Floor ${item}` })),
              ]}
              onChange={setFloor}
              ariaLabel="Filter by floor"
            />
          </div>
        </div>

        <div className="room-grid">
          {filtered.map(room => {
            const occupants = occupantsFor(room)
            const vacant = Math.max(0, room.capacity - occupants.length)
            const property = PROPERTIES.find(item => item.name === room.property)!
            const occupancyPercent = Math.round(occupants.length / room.capacity * 100)
            return <article className={`room-card ${room.status === 'Maintenance' ? 'room-card-maintenance' : ''}`} key={room.id}>
              <div className="room-card-header">
                <div className={`room-property-icon property-icon-${property.color}`}><Building2 size={20} /></div>
                <div className="room-card-header-actions">
                  <StatusBadge status={room.status} />
                  <button className="icon-button" onClick={() => onEditRoom(room.id)} aria-label={`Edit Room ${room.number}`} title="Edit room"><Pencil size={16} /></button>
                  <button className="icon-button delete-button" onClick={() => onDelete(room.id)} aria-label={`Delete Room ${room.number}`} title="Delete room"><Trash2 size={16} /></button>
                </div>
              </div>
              <button className="room-title-button" onClick={() => onView(room.id)}><h3>Room {room.number}</h3><span>{property.shortName} · Floor {room.floor} · {room.capacity}-sharing</span></button>
              <div className="room-occupancy-row"><div className="avatar-stack">{occupants.map(resident => <button className="avatar-button" key={resident.id} onClick={() => onViewResident(resident.id)} aria-label={`View ${resident.name}`} title={`View ${resident.name}`}><Avatar name={resident.name} size="sm" /></button>)}{vacant > 0 && <span className="avatar avatar-sm avatar-empty"><Plus size={13} /></span>}</div><span>{occupants.length}/{room.capacity} beds occupied</span></div>
              {occupants.length > 0 && <div className="room-tenant-links">{occupants.map(resident => <button key={resident.id} onClick={() => onViewResident(resident.id)}><Users size={11} />{resident.name}</button>)}</div>}
              <ProgressBar value={occupancyPercent} tone={property.color} />
              <div className="room-amenities">{room.amenities.slice(0, 3).map(amenity => <span key={amenity}><Check size={13} />{amenity}</span>)}</div>
              <div className="room-card-footer"><div><span>Monthly rent</span><strong>{formatCurrency(room.rent)}</strong></div><button className="button button-small button-secondary" onClick={() => onView(room.id)}>View details <ArrowRight size={14} /></button></div>
              {vacant > 0 && room.status !== 'Maintenance' && <button className="room-assign-link" onClick={() => onAssign(room.number)}><UserPlus size={14} /> Assign a resident</button>}
            </article>
          })}
        </div>
        {!filtered.length && <div className="panel"><EmptyState title="No rooms found" description="Try a different search or add a new PG room." action={<button className="button button-primary" onClick={onAdd}><Plus size={16} /> Add room</button>} /></div>}
      </section>
      </>}
    </>
  )
}
