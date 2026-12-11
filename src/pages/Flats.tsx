import { useState, type CSSProperties } from 'react'
import { ArrowRight, BedDouble, DoorOpen, Home, Pencil, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react'
import { formatCurrency, getFlatBedNumbers, getOrderedFlatRooms, type PropertyName, type Resident, type Room } from '../data'
import { EmptyState, GlassSelect, PageHeader, StatCard, StatusBadge } from '../components/ui'

interface FlatsProps {
  rooms: Room[]
  residents: Resident[]
  selectedProperty: 'All properties' | PropertyName
  onCreateFlat: () => void
  onEditFlat: (flat: string) => void
  onDeleteFlat: (flat: string) => void
  onAddResident: () => void
  onView: (roomId: string) => void
  onAssign: (roomNumber: string, bed?: number) => void
}

export default function Flats({ rooms, residents, selectedProperty, onCreateFlat, onEditFlat, onDeleteFlat, onAddResident, onView, onAssign }: FlatsProps) {
  const [search, setSearch] = useState('')
  const [floor, setFloor] = useState('All')
  const scopedRooms = rooms.filter(room => room.flat && (selectedProperty === 'All properties' || room.property === selectedProperty))
  const occupantsFor = (room: Room) => residents.filter(resident => resident.room === room.number && resident.status === 'Active')
  const flatNumbersInScope = new Set(scopedRooms.map(room => room.flat).filter(Boolean))
  const flatCount = flatNumbersInScope.size
  const totalBeds = scopedRooms.reduce((sum, room) => sum + room.capacity, 0)
  const occupiedBeds = scopedRooms.reduce((sum, room) => sum + occupantsFor(room).length, 0)
  const availableBeds = scopedRooms.reduce((sum, room) => sum + Math.max(0, room.capacity - occupantsFor(room).length), 0)
  const floors = [...new Set(scopedRooms.map(room => room.floor))].sort()
  const query = search.toLowerCase().trim()
  const matchingFlatNumbers = new Set(scopedRooms.filter(room =>
    (floor === 'All' || room.floor === Number(floor))
    && (!query || [room.number, room.flat ?? '', room.roomType ?? '', room.property].some(value => value.toLowerCase().includes(query)))
  ).map(room => room.flat!))
  const flatNumbers = [...matchingFlatNumbers].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  const firstVacantBed = (room: Room) => {
    const occupiedBeds = new Set(occupantsFor(room).map(resident => resident.bed))
    for (const bed of getFlatBedNumbers(rooms, room)) {
      if (!occupiedBeds.has(bed)) return bed
    }
    return undefined
  }

  return (
    <>
      <PageHeader eyebrow="Independent living" title="Flats" description="Create flats, choose how many rooms they have, and set bed capacity for each room.">
        <button className="button button-secondary" onClick={onAddResident}><Plus size={17} /> Add resident</button>
        <button className="button button-primary" onClick={onCreateFlat}><Plus size={17} /> Create flat</button>
      </PageHeader>

      <div className="stats-grid stats-grid-four">
        <StatCard label="Total flats" value={String(flatCount)} icon={<Home size={21} />} tone="sage" note="Vighnaharta Boys" />
        <StatCard label="Rooms in flats" value={String(scopedRooms.length)} icon={<DoorOpen size={21} />} tone="blue" note="Across all flats" />
        <StatCard label="Total beds" value={String(totalBeds)} icon={<BedDouble size={21} />} tone="lavender" note={`${occupiedBeds} occupied`} />
        <StatCard label="Available beds" value={String(availableBeds)} icon={<Users size={21} />} tone="amber" note="Ready to assign" />
      </div>

      <section className="rooms-section">
        <div className="list-toolbar rooms-toolbar">
          <div className="flat-property-label"><span className="flat-icon"><Home size={18} /></span><span><strong>Vighnaharta Boys</strong><small>{flatCount} {flatCount === 1 ? 'flat' : 'flats'} · {scopedRooms.length} rooms</small></span></div>
          <div className="filter-row">
            <label className="search-field"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search flats or rooms..." aria-label="Search flats" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
            <GlassSelect
              value={floor}
              options={[
                { value: 'All', label: 'All floors' },
                ...floors.map(item => ({ value: String(item), label: `Floor ${item}` })),
              ]}
              onChange={setFloor}
              ariaLabel="Filter flats by floor"
            />
          </div>
        </div>

        <div className="flat-grid">
          {flatNumbers.map(flat => {
            const flatRooms = getOrderedFlatRooms(scopedRooms, flat)
            const capacity = flatRooms.reduce((sum, room) => sum + room.capacity, 0)
            const occupied = flatRooms.reduce((sum, room) => sum + occupantsFor(room).length, 0)
            const vacantRoom = flatRooms.find(room => occupantsFor(room).length < room.capacity && room.status !== 'Maintenance')
            const vacantBed = vacantRoom ? firstVacantBed(vacantRoom) : undefined
            const flatStatus = flatRooms.every(room => room.status === 'Maintenance') ? 'Maintenance' : occupied > 0 ? 'Occupied' : 'Available'
            return <article className="flat-card" key={flat}>
              <div className="flat-card-header"><div className="flat-icon"><Home size={21} /></div><div><h3>Flat {flat}</h3><p>Floor {flatRooms[0].floor} · {flatRooms.length} {flatRooms.length === 1 ? 'room' : 'rooms'}</p></div><button className="icon-button" onClick={() => onEditFlat(flat)} aria-label={`Edit flat ${flat} name`} title="Edit flat name"><Pencil size={15} /></button><button className="icon-button delete-button" onClick={() => onDeleteFlat(flat)} aria-label={`Delete flat ${flat}`} title="Delete flat"><Trash2 size={15} /></button><StatusBadge status={flatStatus} /></div>
              <div className="flat-capacity-summary"><div><span>Total capacity</span><strong>{capacity} beds</strong></div><div><span>Available</span><strong>{capacity - occupied} beds</strong></div><div><span>Layout</span><strong>{flatRooms.length} {flatRooms.length === 1 ? 'room' : 'rooms'}</strong></div></div>
              <div className="flat-layout-diagram" style={{ gridTemplateColumns: `repeat(${Math.min(flatRooms.length, 3)}, minmax(0, 1fr))` } as CSSProperties}>
                {flatRooms.map(room => <button key={room.id} onClick={() => onView(room.id)} aria-label={`View flat ${flat} ${room.roomType}`}><BedDouble size={15} /><strong>{room.capacity} beds</strong><span>{room.roomType}</span></button>)}
              </div>
              <div className="flat-room-list">
                {flatRooms.map(room => {
                  const occupants = occupantsFor(room)
                  return <button key={room.id} onClick={() => onView(room.id)}><span className="flat-room-icon"><DoorOpen size={15} /></span><span><strong>{room.roomType}</strong><small>{room.number} · {formatCurrency(room.rent)} / month</small></span><span className="flat-room-beds"><BedDouble size={13} />{occupants.length}/{room.capacity} beds</span><ArrowRight size={14} /></button>
                })}
              </div>
              <div className="flat-card-footer"><span><i className="legend-dot legend-sage" />{occupied} of {capacity} beds occupied</span>{vacantRoom && vacantBed && <button className="text-button" onClick={() => onAssign(vacantRoom.number, vacantBed)}><UserPlus size={14} /> Assign resident</button>}</div>
            </article>
          })}
        </div>
        {!flatNumbers.length && <div className="panel"><EmptyState title={query || floor !== 'All' ? 'No flats found' : 'No flats yet'} description={query || floor !== 'All' ? 'Try another search or floor filter.' : 'Create a flat and configure its rooms and beds.'} action={<button className="button button-primary" onClick={onCreateFlat}><Plus size={16} /> Create flat</button>} /></div>}
      </section>
    </>
  )
}
