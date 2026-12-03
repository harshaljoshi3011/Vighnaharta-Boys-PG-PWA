import { useState, type FormEvent } from 'react'
import { ArrowRight, BedDouble, CalendarDays, CheckCircle2, Clock3, CreditCard, LogOut, Mail, MapPin, MessageCircle, Pencil, Phone, Send, Trash2, Upload } from 'lucide-react'
import { AADHAAR_UPLOAD_REQUEST, PROPERTIES, PAYMENT_UPI_ID, createNewTenantMessage, createRentReminder, formatCurrency, formatDate, getCurrentRentMonth, getFlatBedNumbers, getNextRentDueDate, getRentMonthOptions, getResidentRoomLabel, getUpiPaymentUrl, getWhatsAppUrl, normalizeRentDueDate, type AppSettings, type Inquiry, type InquiryStatus, type Payment, type PropertyName, type Resident, type Room } from '../data'
import { Avatar, Modal, StatusBadge } from './ui'
import { ResidentDocuments } from './ResidentDocuments'

const today = () => new Date().toISOString().slice(0, 10)
export function ResidentFormModal({ rooms, residents, onClose, onSave, initialRoom, initialProperty, initialBed, resident }: {
  rooms: Room[]
  residents: Resident[]
  onClose: () => void
  onSave: (resident: Resident) => void
  initialRoom?: string
  initialProperty?: PropertyName
  initialBed?: number
  resident?: Resident
}) {
  const initialPropertyName = resident?.property ?? (initialRoom ? rooms.find(room => room.number === initialRoom)?.property ?? initialProperty ?? PROPERTIES[0].name : initialProperty ?? PROPERTIES[0].name)
  const [name, setName] = useState(resident?.name ?? '')
  const [phone, setPhone] = useState(resident?.phone ?? '')
  const [email, setEmail] = useState(resident?.email ?? '')
  const initialOccupation = resident?.occupation ?? ''
  const initialOccupationChoice = (['Student', 'Job', 'Working'] as const).find(choice => choice.toLowerCase() === initialOccupation.toLowerCase()) ?? (initialOccupation ? 'Other' : '')
  const [occupationChoice, setOccupationChoice] = useState<'Student' | 'Job' | 'Working' | 'Other' | ''>(initialOccupationChoice)
  const [otherOccupation, setOtherOccupation] = useState(initialOccupationChoice === 'Other' ? initialOccupation : '')
  const [deposit, setDeposit] = useState(String(resident?.deposit ?? 0))
  const [property, setProperty] = useState<PropertyName>(initialPropertyName)
  const [room, setRoom] = useState(resident?.room ?? initialRoom ?? '')
  const [bed, setBed] = useState(resident?.bed ? String(resident.bed) : initialBed ? String(initialBed) : '')
  const [rent, setRent] = useState(String(resident?.rent ?? 9000))
  const [rentStatus, setRentStatus] = useState<Resident['rentStatus']>(resident?.rentStatus ?? 'Pending')
  const [joined, setJoined] = useState(resident?.joined ?? today())
  const [roomAssignmentError, setRoomAssignmentError] = useState('')

  const availableRooms = rooms.filter(item => item.property === property && (
    item.number === room || (residents.filter(other => other.id !== resident?.id && other.room === item.number && other.status === 'Active').length < item.capacity && item.status !== 'Maintenance')
  ))
  const selectedRoom = rooms.find(item => item.number === room)
  const roomAssignments: { value: string; room: Room; bed: number | undefined; label: string }[] = availableRooms.flatMap((item): { value: string; room: Room; bed: number | undefined; label: string }[] => {
    if (!item.flat) return [{ value: item.id, room: item, bed: undefined, label: `Room ${item.number} · ${item.capacity}-sharing` }]
    const occupiedBeds = new Set(residents
      .filter(other => other.id !== resident?.id && other.room === item.number && other.status === 'Active')
      .map(other => other.bed))
    return getFlatBedNumbers(rooms, item)
      .filter(bedNumber => !occupiedBeds.has(bedNumber))
      .map(bedNumber => ({
        value: `${item.id}:bed-${bedNumber}`,
        room: item,
        bed: bedNumber,
        label: `${item.roomType ?? `Room ${item.number}`} · Bed ${bedNumber}`,
      }))
  })
  const flatNumbers = [...new Set(roomAssignments.map(option => option.room.flat).filter((flat): flat is string => Boolean(flat)))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const roomAssignmentValue = roomAssignments.find(option =>
    option.room.number === room && option.bed === (selectedRoom?.flat ? Number(bed) : undefined)
  )?.value ?? ''

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (selectedRoom?.flat && !roomAssignmentValue) {
      setRoomAssignmentError('Select an available bed for this flat room.')
      return
    }
    onSave({
      id: resident?.id ?? `RES-${Date.now()}`,
      name: name.trim(),
      gender: 'Boys',
      property,
      room: room.trim(),
      bed: selectedRoom?.flat ? Number(bed) : undefined,
      rent: Number(rent),
      deposit: Number(deposit),
      joined,
      dueDate: resident ? normalizeRentDueDate(resident.dueDate) : getNextRentDueDate(),
      rentStatus,
      phone: phone.trim(),
      email: email.trim(),
      occupation: occupationChoice === 'Other' ? otherOccupation.trim() : occupationChoice,
      status: resident?.status ?? 'Active',
    })
  }

  return (
    <Modal title={resident ? 'Edit tenant information' : 'Add a new tenant'} description={resident ? 'Update tenant contact, optional room, and rent details.' : 'Add a tenant directly. Room assignment is optional.'} onClose={onClose} size="lg">
      <form onSubmit={submit} className="form-stack">
        <div className="form-grid">
          <label className="form-field"><span>Full name <b>*</b></span><input className="form-control" value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Aarav Sharma" required autoFocus /></label>
          <label className="form-field"><span>Phone number <b>*</b></span><input className="form-control" value={phone} onChange={event => setPhone(event.target.value)} placeholder="+91 98765 43210" required /></label>
          <label className="form-field"><span>Email address (optional)</span><input className="form-control" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="resident@example.com" /></label>
          <label className="form-field"><span>Occupation (optional)</span><select className="form-control" value={occupationChoice} onChange={event => setOccupationChoice(event.target.value as 'Student' | 'Job' | 'Working' | 'Other' | '')}><option value="">Select occupation</option><option>Student</option><option>Job</option><option>Working</option><option>Other</option></select></label>
          {occupationChoice === 'Other' && <label className="form-field"><span>Specify occupation</span><input className="form-control" value={otherOccupation} onChange={event => setOtherOccupation(event.target.value)} placeholder="Enter occupation" /></label>}
          <label className="form-field"><span>Property <b>*</b></span>
            <select className="form-control" value={property} onChange={event => { setProperty(event.target.value as PropertyName); setRoom(''); setBed(''); setRent('9000'); setRoomAssignmentError('') }}>
              {PROPERTIES.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </label>
          <label className="form-field"><span>Flat, room & bed (optional)</span>
            <select className="form-control" value={roomAssignmentValue} onChange={event => {
              const assignment = roomAssignments.find(item => item.value === event.target.value)
              setRoom(assignment?.room.number ?? '')
              setBed(assignment?.bed ? String(assignment.bed) : '')
              setRoomAssignmentError('')
              if (assignment) setRent(String(assignment.room.rent))
            }}>
              <option value="">No room assigned</option>
              {flatNumbers.map(flat => <optgroup key={flat} label={`Flat ${flat}`}>
                {roomAssignments.filter(item => item.room.flat === flat).map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </optgroup>)}
              {roomAssignments.some(item => !item.room.flat) && <optgroup label="Rooms">
                {roomAssignments.filter(item => !item.room.flat).map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </optgroup>}
            </select>
            <small>{room ? (selectedRoom?.flat ? `Flat ${selectedRoom.flat} · ${selectedRoom.roomType} · Bed ${bed}` : `Room ${room}`) : 'Choose a flat, room, and bed in one selection, or assign a room later.'}</small>
          </label>
          {roomAssignmentError && <p className="auth-message auth-message-error form-field-full" role="alert">{roomAssignmentError}</p>}
          <label className="form-field"><span>Monthly rent (₹) <b>*</b></span><input className="form-control" type="number" min="1000" step="500" value={rent} onChange={event => setRent(event.target.value)} required /></label>
          <label className="form-field"><span>Security deposit (₹)</span><input className="form-control" type="number" min="0" step="1" value={deposit} onChange={event => setDeposit(event.target.value)} /></label>
          <label className="form-field"><span>Rent payment status</span><select className="form-control" value={rentStatus} onChange={event => setRentStatus(event.target.value as Resident['rentStatus'])}><option>Paid</option><option>Pending</option><option>Overdue</option></select><small>Admin can mark rent as paid or unpaid.</small></label>
          <label className="form-field"><span>Joining date <b>*</b></span><input className="form-control" type="date" value={joined} onChange={event => setJoined(event.target.value)} required /></label>
        </div>
        {resident ? <ResidentDocuments key={resident.id} residentId={resident.id} /> : <div className="form-note"><Upload size={17} /> After adding this tenant, you can upload documents and prepare an Aadhaar request on WhatsApp.</div>}
        <div className="form-note"><BedDouble size={17} /> {selectedRoom?.flat ? 'Flat residents are assigned to a specific vacant bed.' : 'Room assignment is based on live bed availability.'}</div>
        <div className="form-note"><CalendarDays size={17} /> Rent is due on the 1st of each month.</div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit">{resident ? 'Save changes' : 'Add resident'} <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function RoomFormModal({ room, activeOccupants = 0, flatBedCapacity, onClose, onAdd, onSave }: {
  room?: Room
  activeOccupants?: number
  flatBedCapacity?: number
  onClose: () => void
  onAdd?: (room: Room) => void
  onSave?: (room: Room) => void
}) {
  const [number, setNumber] = useState(room?.number ?? '')
  const [property, setProperty] = useState<PropertyName>(room?.property ?? PROPERTIES[0].name)
  const [floor, setFloor] = useState(String(room?.floor ?? 1))
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 3))
  const [rent, setRent] = useState(String(room?.rent ?? 9000))
  const [status, setStatus] = useState<Room['status']>(room?.status ?? 'Available')
  const [amenities, setAmenities] = useState(room?.amenities.join(', ') ?? 'Attached bath, Study table, Wi-Fi')
  const [roomName, setRoomName] = useState(room?.roomType ?? '')
  const [formError, setFormError] = useState('')
  const bedCapacityOptions = Array.from({ length: Math.max(flatBedCapacity ?? 7, room?.capacity ?? 0) }, (_, index) => index + 1)
    .filter(value => value >= activeOccupants || value === room?.capacity)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (room?.flat && !roomName.trim()) {
      setFormError('Enter a room name.')
      return
    }
    const updatedRoom: Room = {
      ...room,
      id: room?.id ?? `ROOM-${Date.now()}`,
      number: number.trim().toUpperCase(),
      property,
      floor: Number(floor),
      capacity: Number(capacity),
      rent: Number(rent),
      status,
      amenities: amenities.split(',').map(item => item.trim()).filter(Boolean),
      ...(room?.flat ? { roomType: roomName.trim() } : {}),
    }
    if (room) onSave?.(updatedRoom)
    else onAdd?.(updatedRoom)
  }

  return (
    <Modal title={room ? room.flat ? 'Edit flat room' : 'Edit room' : 'Add a room'} description={room ? `Update ${room.flat ? room.roomType : `Room ${room.number}`} and its details.` : 'Create a new room and define its bed capacity.'} onClose={onClose}>
      <form onSubmit={submit} className="form-stack">
        <div className="form-grid">
          {room?.flat && <label className="form-field"><span>Room name <b>*</b></span><input className="form-control" value={roomName} onChange={event => { setRoomName(event.target.value); setFormError('') }} placeholder="e.g. Master bedroom" required autoFocus /></label>}
          {!room?.flat && <>
            <label className="form-field"><span>Room number <b>*</b></span><input className="form-control" value={number} onChange={event => setNumber(event.target.value)} placeholder="e.g. G-301" required autoFocus /></label>
            <label className="form-field"><span>Property <b>*</b></span><select className="form-control" value={property} onChange={event => setProperty(event.target.value as PropertyName)}>{PROPERTIES.map(item => <option key={item.name}>{item.name}</option>)}</select></label>
            <label className="form-field"><span>Floor <b>*</b></span><input className="form-control" type="number" min="0" max="20" value={floor} onChange={event => setFloor(event.target.value)} required /></label>
          </>}
          <label className="form-field"><span>Bed capacity <b>*</b></span><select className="form-control" value={capacity} onChange={event => setCapacity(event.target.value)}>{bedCapacityOptions.filter(value => value >= activeOccupants || value === room?.capacity).map(value => <option key={value} value={value}>{value} {value === 1 ? 'bed' : 'beds'}</option>)}</select>{activeOccupants > 0 && <small>Capacity can’t be lower than the {activeOccupants} active {activeOccupants === 1 ? 'tenant' : 'tenants'} currently assigned.</small>}</label>
          {!room?.flat && <label className="form-field"><span>Monthly rent (₹) <b>*</b></span><input className="form-control" type="number" min="1000" step="500" value={rent} onChange={event => setRent(event.target.value)} required /></label>}
          <label className="form-field"><span>Initial status</span><select className="form-control" value={status} onChange={event => setStatus(event.target.value as Room['status'])}><option>Available</option><option>Occupied</option><option>Maintenance</option></select></label>
          {!room?.flat && <label className="form-field form-field-full"><span>Amenities</span><input className="form-control" value={amenities} onChange={event => setAmenities(event.target.value)} placeholder="Wi-Fi, Attached bath, Study table" /><small>Separate amenities with commas.</small></label>}
        </div>
        {formError && <p className="auth-message auth-message-error" role="alert">{formError}</p>}
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">{room ? 'Save changes' : 'Add room'} <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function FlatFormModal({ rooms, onClose, onAdd }: {
  rooms: Room[]
  onClose: () => void
  onAdd: (rooms: Room[]) => void
}) {
  const [flat, setFlat] = useState('')
  const [floor, setFloor] = useState('1')
  const [roomCount, setRoomCount] = useState(1)
  const [bedCounts, setBedCounts] = useState<number[]>([2])
  const [formError, setFormError] = useState('')

  const changeRoomCount = (count: number) => {
    setRoomCount(count)
    setBedCounts(current => {
      const next = Array.from({ length: count }, (_, index) => current[index] ?? 1)
      let totalBeds = next.reduce((sum, capacity) => sum + capacity, 0)
      for (let index = next.length - 1; totalBeds > 7 && index >= 0; index -= 1) {
        const reduction = Math.min(next[index] - 1, totalBeds - 7)
        next[index] -= reduction
        totalBeds -= reduction
      }
      return next
    })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const flatNumber = flat.trim().toUpperCase()
    if (!flatNumber) {
      setFormError('Enter a flat number.')
      return
    }
    const roomNumbers = bedCounts.map((_, index) => `${flatNumber}-R${index + 1}`)
    if (rooms.some(room => room.flat?.toUpperCase() === flatNumber || roomNumbers.includes(room.number.toUpperCase()))) {
      setFormError(`Flat ${flatNumber} or one of its room numbers already exists.`)
      return
    }

    const createdAt = Date.now()
    onAdd(bedCounts.map((capacity, index) => ({
      id: `FLAT-${createdAt}-${index + 1}`,
      number: roomNumbers[index],
      property: PROPERTIES[0].name,
      floor: Number(floor),
      capacity,
      rent: 9000,
      status: 'Available',
      amenities: ['Attached bath', 'Study table', 'Wi-Fi'],
      flat: flatNumber,
      roomType: (['Hall', 'Middle room', 'Bedroom'] as const)[index] ?? `Room ${index + 1}`,
    })))
  }

  return (
    <Modal title="Create a flat" description="Set the flat number, floor, and the number of beds in each room." onClose={onClose}>
      <form onSubmit={submit} className="form-stack">
        <div className="form-grid">
          <label className="form-field"><span>Flat number <b>*</b></span><input className="form-control" value={flat} onChange={event => { setFlat(event.target.value); setFormError('') }} placeholder="e.g. 205" required autoFocus /></label>
          <label className="form-field"><span>Floor <b>*</b></span><input className="form-control" type="number" min="0" max="20" value={floor} onChange={event => setFloor(event.target.value)} required /></label>
          <label className="form-field"><span>Number of rooms <b>*</b></span><select className="form-control" value={roomCount} onChange={event => changeRoomCount(Number(event.target.value))}>{Array.from({ length: 7 }, (_, index) => index + 1).map(count => <option key={count} value={count}>{count} {count === 1 ? 'room' : 'rooms'}</option>)}</select></label>
        </div>
        <div className="form-grid">
          {bedCounts.map((capacity, index) => {
            const maxCapacity = 7 - bedCounts.reduce((sum, count, roomIndex) => sum + (roomIndex === index ? 0 : count), 0)
            const roomName = (['Hall', 'Middle room', 'Bedroom'] as const)[index] ?? `Room ${index + 1}`
            return <label className="form-field" key={index}><span>Beds in {roomName} <b>*</b></span><select className="form-control" value={capacity} onChange={event => setBedCounts(current => current.map((count, roomIndex) => roomIndex === index ? Number(event.target.value) : count))}>{Array.from({ length: maxCapacity }, (_, bedIndex) => bedIndex + 1).map(count => <option key={count} value={count}>{count} {count === 1 ? 'bed' : 'beds'}</option>)}</select></label>
          })}
        </div>
        {formError && <p className="auth-message auth-message-error" role="alert">{formError}</p>}
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">Create flat <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function FlatNameModal({ flat, rooms, onClose, onSave }: {
  flat: string
  rooms: Room[]
  onClose: () => void
  onSave: (nextName: string) => void
}) {
  const [name, setName] = useState(flat)
  const [formError, setFormError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const nextName = name.trim().toUpperCase()
    if (!nextName) {
      setFormError('Enter a flat name.')
      return
    }
    if (nextName.toLowerCase() !== flat.toLowerCase() && rooms.some(room => room.flat?.toLowerCase() === nextName.toLowerCase())) {
      setFormError(`Flat ${nextName} already exists.`)
      return
    }
    onSave(nextName)
  }

  return (
    <Modal title={`Edit Flat ${flat}`} description="Changing the flat name keeps room numbers and tenant assignments unchanged." onClose={onClose}>
      <form onSubmit={submit} className="form-stack">
        <label className="form-field"><span>Flat name <b>*</b></span><input className="form-control" value={name} onChange={event => { setName(event.target.value); setFormError('') }} required autoFocus /></label>
        {formError && <p className="auth-message auth-message-error" role="alert">{formError}</p>}
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">Save flat name <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function InquiryFormModal({ rooms, inquiry, initialProperty, onClose, onSave }: {
  rooms: Room[]
  inquiry?: Inquiry
  initialProperty?: PropertyName
  onClose: () => void
  onSave: (inquiry: Inquiry) => void
}) {
  const [draft, setDraft] = useState<Inquiry>(() => inquiry ?? {
    id: '',
    name: '',
    phone: '',
    email: '',
    property: initialProperty ?? PROPERTIES[0].name,
    preferredRoom: '',
    message: '',
    status: 'New',
    createdAt: today(),
    followUpDate: today(),
  })
  const update = <K extends keyof Inquiry>(key: K, value: Inquiry[K]) => setDraft(current => ({ ...current, [key]: value }))
  const propertyRooms = rooms.filter(room => room.property === draft.property)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSave({ ...draft, id: draft.id || `INQ-${Date.now()}`, name: draft.name.trim(), phone: draft.phone.trim(), email: draft.email.trim(), preferredRoom: draft.preferredRoom.trim(), message: draft.message.trim() })
  }

  return (
    <Modal title={inquiry ? 'Edit inquiry' : 'New inquiry'} description={inquiry ? `Update the follow-up details for ${inquiry.name}.` : 'Capture a new admission lead and plan the next follow-up.'} onClose={onClose} size="lg">
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label className="form-field"><span>Full name <b>*</b></span><input className="form-control" value={draft.name} onChange={event => update('name', event.target.value)} required autoFocus /></label>
          <label className="form-field"><span>Phone number <b>*</b></span><input className="form-control" value={draft.phone} onChange={event => update('phone', event.target.value)} placeholder="+91 98765 43210" required /></label>
          <label className="form-field"><span>Email address</span><input className="form-control" type="email" value={draft.email} onChange={event => update('email', event.target.value)} placeholder="lead@example.com" /></label>
          <label className="form-field"><span>Interested property <b>*</b></span><select className="form-control" value={draft.property} onChange={event => { update('property', event.target.value as PropertyName); update('preferredRoom', '') }}>{PROPERTIES.map(property => <option key={property.name}>{property.name}</option>)}</select></label>
          <label className="form-field"><span>Preferred room</span><input className="form-control" list="inquiry-room-options" value={draft.preferredRoom} onChange={event => update('preferredRoom', event.target.value)} placeholder="e.g. G-201 or no preference" /><datalist id="inquiry-room-options">{propertyRooms.map(room => <option key={room.id} value={room.number} />)}</datalist></label>
          <label className="form-field"><span>Follow-up date <b>*</b></span><input className="form-control" type="date" value={draft.followUpDate} onChange={event => update('followUpDate', event.target.value)} required /></label>
          <label className="form-field"><span>Inquiry status</span><select className="form-control" value={draft.status} onChange={event => update('status', event.target.value as InquiryStatus)}>{['New', 'Contacted', 'Visit Scheduled', 'Converted', 'Closed'].map(status => <option key={status}>{status}</option>)}</select></label>
          <label className="form-field form-field-full"><span>Requirements or notes</span><textarea className="form-control" rows={3} value={draft.message} onChange={event => update('message', event.target.value)} placeholder="Sharing preference, move-in date, budget, or visit notes..." /></label>
        </div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit">Save inquiry <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function PaymentModal({ residents, initialResidentId, onClose, onRecord }: {
  residents: Resident[]
  initialResidentId?: string
  onClose: () => void
  onRecord: (payment: Payment) => void
}) {
  const dueResidents = residents.filter(resident => resident.rentStatus !== 'Paid')
  const options = dueResidents.length ? dueResidents : residents
  const firstResident = residents.find(resident => resident.id === initialResidentId) ?? options[0]
  const [residentId, setResidentId] = useState(firstResident?.id ?? '')
  const [amount, setAmount] = useState(String(firstResident?.rent ?? 0))
  const [month, setMonth] = useState(getCurrentRentMonth)
  const [method, setMethod] = useState<Payment['method']>('UPI')
  const [paidOn, setPaidOn] = useState(today())

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!residentId) return
    onRecord({ id: `PAY-${Date.now()}`, residentId, month, amount: Number(amount), paidOn, method, status: 'Paid' })
  }

  return (
    <Modal title="Record rent payment" description="Update a resident’s rent and generate a payment entry." onClose={onClose}>
      <form onSubmit={submit} className="form-stack">
        <div className="form-grid">
          <label className="form-field form-field-full"><span>Resident <b>*</b></span>
            <select className="form-control" value={residentId} onChange={event => {
              setResidentId(event.target.value)
              const resident = residents.find(item => item.id === event.target.value)
              if (resident) setAmount(String(resident.rent))
            }} required>
              <option value="">Select resident</option>
              {options.map(resident => <option key={resident.id} value={resident.id}>{resident.name} · {getResidentRoomLabel(resident)} · {formatCurrency(resident.rent)}</option>)}
            </select>
          </label>
          <label className="form-field"><span>Amount received (₹) <b>*</b></span><input className="form-control" type="number" min="1" value={amount} onChange={event => setAmount(event.target.value)} required /></label>
          <label className="form-field"><span>Rent month <b>*</b></span><select className="form-control" value={month} onChange={event => setMonth(event.target.value)}>{getRentMonthOptions().map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Payment method</span><select className="form-control" value={method} onChange={event => setMethod(event.target.value as Payment['method'])}><option>UPI</option><option>Bank transfer</option><option>Cash</option><option>Card</option></select></label>
          <label className="form-field"><span>Payment date</span><input className="form-control" type="date" value={paidOn} onChange={event => setPaidOn(event.target.value)} required /></label>
        </div>
        <div className="payment-confirm"><CreditCard size={20} /><div><strong>Payment will be marked as received</strong><span>The resident’s current rent status will also be updated.</span></div></div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">Record payment <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function WhatsAppReminderModal({ resident, onClose }: { resident: Resident; onClose: () => void }) {
  const [message, setMessage] = useState(() => createRentReminder(resident))
  return (
    <Modal title="WhatsApp rent reminder" description={`Prepare a friendly payment follow-up for ${resident.name}.`} onClose={onClose} size="lg">
      <div className="form-stack">
        <div className="reminder-recipient">
          <Avatar name={resident.name} size="lg" />
          <div><strong>{resident.name}</strong><span>{resident.property} · {getResidentRoomLabel(resident)}</span><small>{resident.phone}</small></div>
          <StatusBadge status={resident.rentStatus} />
        </div>
        <div className="reminder-payment-link">
          <span className="reminder-payment-icon"><CreditCard size={18} /></span>
          <div><strong>UPI payment</strong><span>{PAYMENT_UPI_ID} · {formatCurrency(resident.rent)}</span></div>
          <a className="button button-secondary button-small" href={getUpiPaymentUrl(resident)}>Open UPI app</a>
        </div>
        <label className="form-field"><span>Reminder message</span><textarea className="form-control reminder-message" value={message} onChange={event => setMessage(event.target.value)} rows={11} required /></label>
        <div className="reminder-note"><MessageCircle size={18} /><span>WhatsApp opens with this message and UPI payment link ready to review. Nothing is sent automatically.</span></div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><a className="button button-whatsapp" href={getWhatsAppUrl(resident.phone, message)} target="_blank" rel="noreferrer"><Send size={16} /> Open WhatsApp</a></div>
      </div>
    </Modal>
  )
}

export function NewTenantMessageModal({ resident, onClose }: { resident: Resident; onClose: () => void }) {
  const [message, setMessage] = useState(() => createNewTenantMessage(resident))
  const [requestAadhaar, setRequestAadhaar] = useState(true)
  const whatsappMessage = requestAadhaar ? `${message}\n\n${AADHAAR_UPLOAD_REQUEST}` : message
  return (
    <Modal title="New tenant added" description={`Prepare a welcome message for ${resident.name}.`} onClose={onClose} size="lg">
      <div className="form-stack">
        <div className="reminder-recipient">
          <Avatar name={resident.name} size="lg" />
          <div><strong>{resident.name}</strong><span>{resident.property} · {getResidentRoomLabel(resident)}</span><small>{resident.phone}</small></div>
          <StatusBadge status={resident.status} />
        </div>
        <label className="message-option">
          <input type="checkbox" checked={requestAadhaar} onChange={event => setRequestAadhaar(event.target.checked)} />
          <span><strong>Request Aadhaar or photo ID</strong><small>Include a request for the tenant to attach an ID document in WhatsApp. This is included by default.</small></span>
        </label>
        {requestAadhaar && <div className="message-option-preview"><strong>Included ID request</strong><p>{AADHAAR_UPLOAD_REQUEST}</p></div>}
        <label className="form-field"><span>Welcome message</span><textarea className="form-control reminder-message" value={message} onChange={event => setMessage(event.target.value)} rows={10} required /></label>
        <div className="reminder-note"><MessageCircle size={18} /><span>WhatsApp opens with this message ready to review. Tap Send there, then the tenant can attach their ID in the chat.</span></div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Done</button><a className="button button-whatsapp" href={getWhatsAppUrl(resident.phone, whatsappMessage)} target="_blank" rel="noreferrer"><Send size={16} /> Open WhatsApp to send</a></div>
      </div>
    </Modal>
  )
}

export function ResidentDetailModal({ resident, payments, onClose, onRecordPayment, onSendReminder, onEdit, onLeave, onDelete }: {
  resident: Resident
  payments: Payment[]
  onClose: () => void
  onRecordPayment: () => void
  onSendReminder: () => void
  onEdit: () => void
  onLeave: () => void
  onDelete: () => void
}) {
  const residentPayments = payments.filter(payment => payment.residentId === resident.id).slice(0, 4)
  return (
    <Modal title="Resident profile" description={`${resident.id} · ${resident.property}`} onClose={onClose} size="lg">
      <div className="profile-banner">
        <Avatar name={resident.name} size="xl" />
        <div className="profile-banner-copy"><h3>{resident.name}</h3><p>{resident.occupation || 'Tenant'} · {getResidentRoomLabel(resident)}</p><StatusBadge status={resident.status} /></div>
        <div className="profile-banner-actions">
          <button className="button button-secondary" onClick={onEdit}><Pencil size={15} /> Edit info</button>
          <a className="button button-whatsapp" href={getWhatsAppUrl(resident.phone, AADHAAR_UPLOAD_REQUEST)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Request Aadhaar</a>
          {resident.status === 'Active' && <button className="button button-secondary delete-button" onClick={onLeave}><LogOut size={15} /> Mark as left</button>}
          <button className="button button-secondary delete-button" onClick={onDelete}><Trash2 size={15} /> Delete tenant</button>
          {resident.rentStatus !== 'Paid' && <><button className="button button-whatsapp" onClick={onSendReminder}><MessageCircle size={16} /> Remind</button><button className="button button-primary" onClick={onRecordPayment}><CreditCard size={16} /> Record payment</button></>}
        </div>
      </div>
      <div className="detail-grid">
        <div className="detail-item"><span><Phone size={15} /> Phone</span><a href={`tel:${resident.phone.replaceAll(' ', '')}`}>{resident.phone}</a></div>
        <div className="detail-item"><span><Mail size={15} /> Email</span>{resident.email ? <a href={`mailto:${resident.email}`}>{resident.email}</a> : <strong>Not provided</strong>}</div>
        <div className="detail-item"><span><MapPin size={15} /> Property</span><strong>{resident.property}</strong></div>
        <div className="detail-item"><span><BedDouble size={15} /> Room & bed</span><strong>{getResidentRoomLabel(resident)} · {resident.gender}</strong></div>
        <div className="detail-item"><span><CalendarDays size={15} /> Joined on</span><strong>{formatDate(resident.joined)}</strong></div>
        <div className="detail-item"><span><Clock3 size={15} /> Rent due</span><strong>{formatDate(resident.dueDate)}</strong></div>
        <div className="detail-item"><span><CreditCard size={15} /> Security deposit</span><strong>{formatCurrency(resident.deposit)}</strong></div>
      </div>
      <div className="detail-rent-card"><div><span>Monthly rent</span><strong>{formatCurrency(resident.rent)}</strong></div><div><span>Current status</span><StatusBadge status={resident.rentStatus} /></div></div>
      <ResidentDocuments key={resident.id} residentId={resident.id} />
      <div className="detail-section"><h3>Recent payments</h3>{residentPayments.length ? <div className="mini-table">{residentPayments.map(payment => <div key={payment.id}><span><strong>{payment.month}</strong><small>{payment.method} · {formatDate(payment.paidOn)}</small></span><span><strong>{formatCurrency(payment.amount)}</strong><StatusBadge status={payment.status} /></span></div>)}</div> : <p className="muted">No payment history yet.</p>}</div>
    </Modal>
  )
}

export function RoomDetailModal({ room, rooms, residents, onClose, onAssign, onEditRoom, onViewResident, onDelete }: {
  room: Room
  rooms: Room[]
  residents: Resident[]
  onClose: () => void
  onAssign: (bed?: number) => void
  onEditRoom: (roomId: string) => void
  onViewResident: (residentId: string) => void
  onDelete: (roomId: string) => void
}) {
  const occupants = residents.filter(resident => resident.room === room.number && resident.status === 'Active').sort((a, b) => (a.bed ?? 0) - (b.bed ?? 0) || a.name.localeCompare(b.name))
  const vacant = Math.max(0, room.capacity - occupants.length)
  const beds = room.flat ? getFlatBedNumbers(rooms, room) : []
  return (
    <Modal title={room.flat ? `Flat ${room.flat} · ${room.roomType}` : `Room ${room.number}`} description={`${room.property} · ${room.flat ? `${room.number} · ` : ''}Floor ${room.floor}`} onClose={onClose} size="lg">
      <div className="room-detail-summary">
        <div><span>Occupancy</span><strong>{occupants.length} / {room.capacity} beds</strong></div>
        <div><span>Monthly rent</span><strong>{formatCurrency(room.rent)}</strong></div>
        <div><span>Status</span><StatusBadge status={room.status} /></div>
      </div>
      {room.flat && <div className="detail-section"><div className="detail-section-heading"><div><h3>Bed layout</h3><p className="muted">Select a vacant bed to assign a resident.</p></div><span className="count-badge">{vacant} available</span></div>
        <div className="bed-layout">{beds.map(bedNumber => {
          const occupant = occupants.find(resident => resident.bed === bedNumber)
          return <button className={`bed-card ${occupant ? 'is-occupied' : 'is-available'}`} key={bedNumber} onClick={() => occupant ? onViewResident(occupant.id) : onAssign(bedNumber)} disabled={!occupant && (vacant === 0 || room.status === 'Maintenance')}><span>Bed {String(bedNumber).padStart(2, '0')}</span><strong>{occupant?.name ?? 'Available'}</strong><small>{occupant?.rentStatus ?? 'Assign resident'}</small></button>
        })}</div>
      </div>}
      <div className="detail-section"><div className="detail-section-heading"><div><h3>Current tenants</h3><p className="muted">Select a tenant to edit their admin details.</p></div>{vacant > 0 && room.status !== 'Maintenance' && <button className="text-button" onClick={() => onAssign()}>+ Assign tenant</button>}</div>
        {occupants.length ? <div className="occupant-list">{occupants.map(resident => <button className="occupant-edit-row" key={resident.id} onClick={() => onViewResident(resident.id)} aria-label={`View ${resident.name}`}><Avatar name={resident.name} /><span><strong>{resident.name}</strong><small>{resident.bed ? `Bed ${String(resident.bed).padStart(2, '0')} · ` : ''}{resident.occupation || 'Tenant'}</small></span><StatusBadge status={resident.rentStatus} /><ArrowRight size={14} /></button>)}</div> : <p className="muted">No tenants assigned to this room.</p>}
      </div>
      <div className="detail-section"><h3>Amenities</h3><div className="amenity-list">{room.amenities.map(amenity => <span key={amenity}><CheckCircle2 size={15} />{amenity}</span>)}</div></div>
      <div className="form-actions">
        <button type="button" className="button button-secondary" onClick={() => onEditRoom(room.id)}><Pencil size={15} /> Edit room</button>
        <button type="button" className="button button-secondary delete-button" onClick={() => onDelete(room.id)}><Trash2 size={15} /> Delete room</button>
      </div>
    </Modal>
  )
}

export function SettingsModal({ settings, onClose, onSave }: { settings: AppSettings; onClose: () => void; onSave: (settings: AppSettings) => void }) {
  const [draft, setDraft] = useState(settings)
  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => setDraft(current => ({ ...current, [key]: value }))
  return (
    <Modal title="Workspace preferences" description="Update your contact details and notifications." onClose={onClose}>
      <form className="form-stack" onSubmit={event => { event.preventDefault(); onSave(draft) }}>
        <div className="form-grid">
          <label className="form-field"><span>Owner name</span><input className="form-control" value={draft.managerName} onChange={event => update('managerName', event.target.value)} required /></label>
          <label className="form-field"><span>Email address (optional)</span><input className="form-control" type="email" value={draft.email} onChange={event => update('email', event.target.value)} /></label>
          <label className="form-field"><span>Phone number</span><input className="form-control" value={draft.phone} onChange={event => update('phone', event.target.value)} required /></label>
          <label className="form-field"><span>Office address</span><input className="form-control" value={draft.address} onChange={event => update('address', event.target.value)} required /></label>
        </div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">Save preferences</button></div>
      </form>
    </Modal>
  )
}
