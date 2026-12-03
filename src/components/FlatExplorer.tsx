import { useState } from 'react'
import { ArrowLeft, BedDouble, ChevronRight, DoorOpen, Home, Users } from 'lucide-react'
import type { Resident, Room } from '../data'
import { Avatar, EmptyState, StatusBadge } from './ui'

export default function FlatExplorer({ rooms, residents, onViewResident }: {
  rooms: Room[]
  residents: Resident[]
  onViewResident: (residentId: string) => void
}) {
  const [selectedFlat, setSelectedFlat] = useState<string | null>(null)
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const flatRooms = rooms.filter(room => room.flat)
  const flatNumbers = [...new Set(flatRooms.map(room => room.flat!))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const selectedFlatRooms = flatRooms.filter(room => room.flat === selectedFlat)
  const selectedRoom = selectedFlatRooms.find(room => room.id === selectedRoomId)
  const occupantsFor = (room: Room) => residents
    .filter(resident => resident.room === room.number && resident.property === room.property)
    .sort((a, b) => (a.bed ?? 0) - (b.bed ?? 0) || a.name.localeCompare(b.name))
  const goBack = () => {
    if (selectedRoomId) setSelectedRoomId(null)
    else setSelectedFlat(null)
  }

  return (
    <section className="panel flat-explorer">
      <div className="list-toolbar">
        <div>
          <h2 className="panel-title">{selectedRoom ? selectedRoom.roomType ?? selectedRoom.number : selectedFlat ? `Flat ${selectedFlat}` : 'Flats'}</h2>
          <p className="panel-subtitle">{selectedRoom ? 'Select a tenant to view their information.' : selectedFlat ? 'Select a room to view its tenants.' : 'Select a flat to view its rooms.'}</p>
        </div>
        {(selectedFlat || selectedRoomId) && <button className="text-button" onClick={goBack}><ArrowLeft size={15} /> Back</button>}
      </div>

      {!selectedFlat && (flatNumbers.length
        ? <div className="flat-grid">
          {flatNumbers.map(flat => {
            const roomsInFlat = flatRooms.filter(room => room.flat === flat)
            const beds = roomsInFlat.reduce((sum, room) => sum + room.capacity, 0)
            const tenants = roomsInFlat.reduce((sum, room) => sum + occupantsFor(room).filter(resident => resident.status === 'Active').length, 0)
            return <button className="flat-card flat-explorer-card" key={flat} onClick={() => setSelectedFlat(flat)}>
              <span className="flat-icon"><Home size={21} /></span>
              <span className="flat-explorer-copy"><strong>Flat {flat}</strong><small>{roomsInFlat.length} {roomsInFlat.length === 1 ? 'room' : 'rooms'} · {beds} beds</small></span>
              <span className="flat-explorer-count"><Users size={14} />{tenants}</span>
              <ChevronRight size={16} />
            </button>
          })}
        </div>
        : <EmptyState title="No flats yet" description="Create a flat in the Flats page to browse its rooms and tenants." />)}

      {selectedFlat && !selectedRoom && <div className="flat-room-list">
        {selectedFlatRooms.length ? selectedFlatRooms.map(room => {
          const occupants = occupantsFor(room).filter(resident => resident.status === 'Active')
          return <button key={room.id} onClick={() => setSelectedRoomId(room.id)}>
            <span className="flat-room-icon"><DoorOpen size={15} /></span>
            <span><strong>{room.roomType ?? `Room ${room.number}`}</strong><small>{room.number} · Floor {room.floor}</small></span>
            <span className="flat-room-beds"><BedDouble size={13} />{occupants.length}/{room.capacity} beds</span>
            <ChevronRight size={15} />
          </button>
        }) : <EmptyState title="No rooms in this flat" description="This flat has no rooms to display." />}
      </div>}

      {selectedRoom && <div className="flat-explorer-tenants">
        <div className="flat-explorer-room-summary"><span><BedDouble size={16} /> {selectedRoom.capacity} beds</span><StatusBadge status={selectedRoom.status} /></div>
        {occupantsFor(selectedRoom).length ? occupantsFor(selectedRoom).map(resident => <button className="tenant-edit-row" key={resident.id} onClick={() => onViewResident(resident.id)}>
          <Avatar name={resident.name} size="sm" />
          <span><strong>{resident.name}</strong><small>{resident.bed ? `Bed ${String(resident.bed).padStart(2, '0')} · ` : ''}{resident.occupation || 'Tenant'}</small></span>
          <StatusBadge status={resident.status} />
          <ChevronRight size={15} />
        </button>) : <EmptyState title="No tenants in this room" description="Tenant details will appear here after a resident is assigned." />}
      </div>}
    </section>
  )
}
