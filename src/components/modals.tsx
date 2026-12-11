import { useState, type FormEvent } from 'react'
import { ArrowRight, BedDouble, CalendarDays, CheckCircle2, Clock3, Copy, CreditCard, Download, ExternalLink, LogOut, Mail, MapPin, MessageCircle, Pencil, Phone, QrCode, Send, ShieldCheck, Trash2 } from 'lucide-react'
import { EXPENSE_CATEGORIES, INITIAL_PAYMENT_CONFIG, PROPERTIES, PAYMENT_UPI_ID, buildPaymentReferenceCode, createDocumentUploadRequest, createNewTenantMessage, createPaymentReceiptMessage, createRentReminder, formatCurrency, formatDate, getCurrentRentMonth, getFlatBedNumbers, getMonthLabelFromDate, getNextRentDueDate, getRentMonthOptions, getResidentRoomLabel, getTenantDocumentUploadUrl, getUpiPaymentUrl, getWhatsAppUrl, isValidReferenceId, isValidUpiId, normalizeRentDueDate, type AppSettings, type Expense, type ExpenseCategory, type ExpensePaymentMode, type ExpenseStatus, type Inquiry, type InquiryStatus, type MonthlyDispatchEntry, type Payment, type PaymentConfig, type PaymentMethod, type PropertyName, type Resident, type Room } from '../data'
import { buildPaymentCardBlob, buildReceiptCardBlob, copyImageBlobToClipboard, downloadImageBlob } from '../paymentCard'
import { Avatar, Modal, StatusBadge } from './ui'
import { ResidentDocuments } from './ResidentDocuments'

const today = () => new Date().toISOString().slice(0, 10)
export function ResidentFormModal({ rooms, residents, ownerPhone = '', onClose, onSave, initialRoom, initialProperty, initialBed, resident }: {
  rooms: Room[]
  residents: Resident[]
  ownerPhone?: string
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
  const [autoSendWelcome, setAutoSendWelcome] = useState(true)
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
    const savedResident: Resident = {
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
    }
    if (!resident && autoSendWelcome && savedResident.phone) {
      const welcomeMessage = `${createNewTenantMessage(savedResident)}\n\n${createDocumentUploadRequest(savedResident, ownerPhone)}`
      window.open(getWhatsAppUrl(savedResident.phone, welcomeMessage), '_blank', 'noopener,noreferrer')
    }
    onSave(savedResident)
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
          <label className="form-field"><span>Monthly rent (₹) <b>*</b></span><input className="form-control" type="number" min="0" step="1" value={rent} onChange={event => setRent(event.target.value)} required /></label>
          <label className="form-field"><span>Security deposit (₹)</span><input className="form-control" type="number" min="0" step="1" value={deposit} onChange={event => setDeposit(event.target.value)} /></label>
          <label className="form-field"><span>Rent payment status</span><select className="form-control" value={rentStatus} onChange={event => setRentStatus(event.target.value as Resident['rentStatus'])}><option>Paid</option><option>Pending</option><option>Overdue</option></select><small>Admin can mark rent as paid or unpaid.</small></label>
          <label className="form-field"><span>Joining date <b>*</b></span><input className="form-control" type="date" value={joined} onChange={event => setJoined(event.target.value)} required /></label>
        </div>
        {resident ? <ResidentDocuments key={resident.id} residentId={resident.id} /> : (
          <label className="message-option">
            <input type="checkbox" checked={autoSendWelcome} onChange={event => setAutoSendWelcome(event.target.checked)} disabled={!phone.trim()} />
            <span>
              <strong>Send welcome message &amp; document upload link on WhatsApp</strong>
              <small>{phone.trim() ? `Automatically opens WhatsApp for ${phone.trim()} with the welcome message and upload link for Aadhaar card & passport size photo.` : 'Enter a phone number above to enable automatic WhatsApp welcome message.'}</small>
            </span>
          </label>
        )}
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
          {!room?.flat && <label className="form-field"><span>Monthly rent (₹) <b>*</b></span><input className="form-control" type="number" min="0" step="1" value={rent} onChange={event => setRent(event.target.value)} required /></label>}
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

export function PaymentModal({ residents, paymentConfig = INITIAL_PAYMENT_CONFIG, initialResidentId, initialMonth, onClose, onRecord }: {
  residents: Resident[]
  paymentConfig?: PaymentConfig
  initialResidentId?: string
  initialMonth?: string
  onClose: () => void
  onRecord: (payment: Payment, options?: { autoSendReceipt?: boolean }) => void
}) {
  const dueResidents = residents.filter(resident => resident.rentStatus !== 'Paid' || resident.id === initialResidentId)
  const options = dueResidents.length ? dueResidents : residents
  const firstResident = residents.find(resident => resident.id === initialResidentId) ?? options[0]
  const [residentId, setResidentId] = useState(firstResident?.id ?? '')
  const [amount, setAmount] = useState(String(firstResident?.rent ?? 0))
  const [month, setMonth] = useState(initialMonth ?? getCurrentRentMonth())
  const [method, setMethod] = useState<PaymentMethod>(paymentConfig.scannerDataUrl ? 'UPI QR' : 'UPI')
  const [paidOn, setPaidOn] = useState(today())
  const [referenceId, setReferenceId] = useState('')
  const [verifiedChecked, setVerifiedChecked] = useState(false)
  const [sendWhatsAppReceipt, setSendWhatsAppReceipt] = useState(paymentConfig.autoReceiptWhatsApp ?? true)
  const [showScanner, setShowScanner] = useState(false)
  const [formError, setFormError] = useState('')

  const selectedResident = residents.find(item => item.id === residentId)
  const activeUpi = isValidUpiId(paymentConfig.upiId) ? paymentConfig.upiId.trim() : PAYMENT_UPI_ID
  const isDigitalMethod = method !== 'Cash'
  const requiresRef = paymentConfig.requireReferenceId && isDigitalMethod && Number(amount) > 0

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!residentId) return
    const trimmedRef = referenceId.trim()
    if (requiresRef && !isValidReferenceId(trimmedRef)) {
      setFormError('Enter a valid 6–36 character Transaction / UTR Reference ID to verify digital payment.')
      return
    }
    if (trimmedRef && !isValidReferenceId(trimmedRef)) {
      setFormError('Reference ID must be 6–36 letters, numbers, dashes, or underscores.')
      return
    }
    if (!verifiedChecked) {
      setFormError('Please confirm that you verified the received payment before marking the tenant Paid.')
      return
    }
    setFormError('')
    const payment: Payment = {
      id: `PAY-${Date.now()}`,
      residentId,
      month,
      amount: Number(amount),
      paidOn,
      method,
      status: 'Paid',
      referenceId: trimmedRef || (selectedResident ? buildPaymentReferenceCode(selectedResident, month) : undefined),
      verified: true,
      verifiedAt: new Date().toISOString(),
    }
    const canAutoSend = Boolean(sendWhatsAppReceipt && selectedResident?.phone)
    if (canAutoSend && selectedResident) {
      const receiptText = createPaymentReceiptMessage(selectedResident, payment, paymentConfig)
      window.open(getWhatsAppUrl(selectedResident.phone, receiptText), '_blank', 'noopener,noreferrer')
      void buildReceiptCardBlob(selectedResident, payment, paymentConfig).then(blob => {
        if (blob) void copyImageBlobToClipboard(blob)
      })
    }
    onRecord(payment, { autoSendReceipt: canAutoSend })
  }

  return (
    <Modal title="Verify & mark tenant paid" description="Confirm payment mode and transaction reference before settling this tenant’s rent." onClose={onClose} size="lg">
      <form onSubmit={submit} className="form-stack">
        <div className="form-grid">
          <label className="form-field form-field-full"><span>Resident <b>*</b></span>
            <select className="form-control" value={residentId} onChange={event => {
              setResidentId(event.target.value)
              const resident = residents.find(item => item.id === event.target.value)
              if (resident) setAmount(String(resident.rent))
              setFormError('')
            }} required>
              <option value="">Select resident</option>
              {options.map(resident => <option key={resident.id} value={resident.id}>{resident.name} · {getResidentRoomLabel(resident)} · {formatCurrency(resident.rent)}</option>)}
            </select>
          </label>
          <label className="form-field"><span>Amount received (₹) <b>*</b></span><input className="form-control" type="number" min="0" step="1" value={amount} onChange={event => setAmount(event.target.value)} required /></label>
          <label className="form-field"><span>Rent month <b>*</b></span><select className="form-control" value={month} onChange={event => setMonth(event.target.value)}>{getRentMonthOptions().map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Safe payment mode <b>*</b></span><select className="form-control" value={method} onChange={event => { setMethod(event.target.value as PaymentMethod); setFormError('') }}><option value="UPI QR">UPI QR Scanner (Verified)</option><option value="UPI">UPI ID Transfer</option><option value="Bank transfer">Bank transfer (IMPS / NEFT)</option><option value="Cash">Cash (In-person receipt)</option><option value="Card">Card</option></select></label>
          <label className="form-field"><span>Payment date <b>*</b></span><input className="form-control" type="date" value={paidOn} onChange={event => setPaidOn(event.target.value)} required /></label>
          <label className="form-field form-field-full">
            <span>UTR / Transaction Reference ID {requiresRef ? <b>*</b> : '(optional)'}</span>
            <input
              className="form-control"
              value={referenceId}
              onChange={event => { setReferenceId(event.target.value); setFormError('') }}
              placeholder={isDigitalMethod ? 'e.g. 432981029384 (12-digit UTR or UPI ref)' : 'Optional cash receipt reference'}
              required={requiresRef}
            />
            <small>{requiresRef ? 'Required under Safe Payment Mode to prevent duplicate or accidental Paid entries.' : 'Optional receipt note for audit trail.'}</small>
          </label>
        </div>

        {(paymentConfig.scannerDataUrl || activeUpi) && (
          <div className="payment-desk-qr-bar">
            <div>
              <strong>Verified desk UPI: {activeUpi}</strong>
              <small>Payee: {paymentConfig.payeeName || 'Vighnaharta Boys PG'}</small>
            </div>
            <button type="button" className="button button-secondary button-small" onClick={() => setShowScanner(v => !v)}>
              <QrCode size={14} /> {showScanner ? 'Hide QR' : 'Show QR Scanner'}
            </button>
          </div>
        )}

        {showScanner && (
          <div className="payment-desk-qr-preview">
            {paymentConfig.scannerDataUrl
              ? <img src={paymentConfig.scannerDataUrl} alt="Verified PG UPI QR Scanner" />
              : <div className="payment-qr-fallback"><QrCode size={32} /><strong>{activeUpi}</strong><span>No QR image uploaded yet — add one in Payments → UPI &amp; Scanner Setup.</span></div>}
          </div>
        )}

        <label className="message-option">
          <input type="checkbox" checked={verifiedChecked} onChange={event => { setVerifiedChecked(event.target.checked); setFormError('') }} />
          <span>
            <strong>Safe verification confirmation</strong>
            <small>I have verified that {formatCurrency(Number(amount || 0))} was received in my account via {method} before marking {selectedResident?.name ?? 'this tenant'} as Paid.</small>
          </span>
        </label>

        <label className="message-option">
          <input type="checkbox" checked={sendWhatsAppReceipt} onChange={event => setSendWhatsAppReceipt(event.target.checked)} disabled={!selectedResident?.phone} />
          <span>
            <strong>Send automatic receipt on tenant’s WhatsApp</strong>
            <small>{selectedResident?.phone ? `Automatically opens WhatsApp for ${selectedResident.phone} with the verified Paid receipt and copies the PNG receipt card.` : 'Add a phone number to this tenant to enable WhatsApp receipt delivery.'}</small>
          </span>
        </label>

        {formError && <p className="auth-message auth-message-error" role="alert">{formError}</p>}
        <div className="payment-confirm"><ShieldCheck size={20} /><div><strong>Protected payment settlement</strong><span>Logs verified payment mode, reference ID, and marks the tenant Paid for {month}.</span></div></div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary">Confirm &amp; Mark Paid <ArrowRight size={16} /></button></div>
      </form>
    </Modal>
  )
}

export function PaymentReceiptModal({ resident, payment, paymentConfig = INITIAL_PAYMENT_CONFIG, onReceiptSent, onClose, notify }: {
  resident: Resident
  payment: Payment
  paymentConfig?: PaymentConfig
  onReceiptSent?: (paymentId: string) => void
  onClose: () => void
  notify?: (message: string) => void
}) {
  const [message, setMessage] = useState(() => createPaymentReceiptMessage(resident, payment, paymentConfig))
  const [busyAction, setBusyAction] = useState<'download' | 'send' | null>(null)

  const handleDownloadReceiptPng = async () => {
    setBusyAction('download')
    try {
      const blob = await buildReceiptCardBlob(resident, payment, paymentConfig)
      if (blob) {
        downloadImageBlob(blob, `${payment.id.toLowerCase()}-receipt.png`)
        notify?.(`Downloaded PNG receipt for ${resident.name}`)
      }
    } finally {
      setBusyAction(null)
    }
  }

  const handleSendReceiptWhatsApp = async () => {
    setBusyAction('send')
    try {
      const blob = await buildReceiptCardBlob(resident, payment, paymentConfig)
      if (blob && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
        const file = new File([blob], `${payment.id}-receipt.png`, { type: 'image/png' })
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `${resident.property} Rent Receipt — ${payment.month}`,
              text: message,
            })
            onReceiptSent?.(payment.id)
            return
          } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') return
          }
        }
      }
      const copied = blob ? await copyImageBlobToClipboard(blob) : false
      window.open(getWhatsAppUrl(resident.phone, message), '_blank', 'noopener,noreferrer')
      onReceiptSent?.(payment.id)
      if (copied) {
        notify?.('PNG receipt card copied to clipboard — press Ctrl+V in WhatsApp to attach it!')
      }
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <Modal title="Official rent payment receipt" description={`Verified receipt for ${resident.name} (${payment.month}).`} onClose={onClose} size="lg">
      <div className="form-stack">
        <div className="reminder-recipient">
          <Avatar name={resident.name} size="lg" />
          <div>
            <strong>{resident.name}</strong>
            <span>{resident.property} · {getResidentRoomLabel(resident)}</span>
            <small>{resident.phone || 'No phone'} · Receipt {payment.id}</small>
          </div>
          <StatusBadge status="Paid" />
        </div>

        <div className="detail-rent-card" style={{ marginTop: 0 }}>
          <div>
            <span>Amount paid · {payment.method}</span>
            <strong>{formatCurrency(payment.amount)}</strong>
            <small className="muted">Paid on {formatDate(payment.paidOn)}{payment.referenceId ? ` · Ref ${payment.referenceId}` : ''}</small>
          </div>
          <span className="payment-safe-chip"><ShieldCheck size={14} /> Paid &amp; Verified</span>
        </div>

        <label className="form-field"><span>WhatsApp receipt message</span><textarea className="form-control reminder-message" value={message} onChange={event => setMessage(event.target.value)} rows={11} required /></label>
        <div className="reminder-note"><CheckCircle2 size={18} /><span>{payment.receiptSentAt ? `Receipt opened for WhatsApp on ${new Date(payment.receiptSentAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}. You can resend or download the PNG receipt anytime.` : 'Send this verified receipt to the tenant on WhatsApp or download the PNG receipt card.'}</span></div>
        <div className="form-actions form-actions-wrap">
          <button type="button" className="button button-secondary" onClick={onClose}>Done</button>
          <button type="button" className="button button-secondary" disabled={busyAction !== null} onClick={() => { void handleDownloadReceiptPng() }}><Download size={15} /> Download PNG Receipt</button>
          <button type="button" className="button button-whatsapp" disabled={!resident.phone || busyAction !== null} onClick={() => { void handleSendReceiptWhatsApp() }}><Send size={15} /> Send Receipt on WhatsApp</button>
        </div>
      </div>
    </Modal>
  )
}

export function WhatsAppReminderModal({ resident, paymentConfig = INITIAL_PAYMENT_CONFIG, month = getCurrentRentMonth(), onDispatchLogged, onMarkPaid, onClose, notify }: {
  resident: Resident
  paymentConfig?: PaymentConfig
  month?: string
  onDispatchLogged?: (residentId: string, month: string, channel: MonthlyDispatchEntry['channel']) => void
  onMarkPaid?: () => void
  onClose: () => void
  notify?: (message: string) => void
}) {
  const referenceCode = buildPaymentReferenceCode(resident, month)
  const [message, setMessage] = useState(() => createRentReminder(resident, paymentConfig, { month, referenceCode }))
  const [busyAction, setBusyAction] = useState<'download' | 'send' | null>(null)
  const activeUpi = isValidUpiId(paymentConfig.upiId) ? paymentConfig.upiId.trim() : PAYMENT_UPI_ID
  const payeeName = paymentConfig.payeeName.trim() || resident.property

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(activeUpi)
      notify?.(`Copied UPI ID: ${activeUpi}`)
    } catch {
      notify?.(`UPI ID: ${activeUpi}`)
    }
  }

  const handleDownloadSlip = async () => {
    setBusyAction('download')
    try {
      const blob = await buildPaymentCardBlob(resident, paymentConfig, month, referenceCode)
      if (blob) {
        downloadImageBlob(blob, `${resident.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${month.toLowerCase().replace(/\s+/g, '-')}-qr.png`)
        onDispatchLogged?.(resident.id, month, 'Downloaded')
      }
    } finally {
      setBusyAction(null)
    }
  }

  const handleSendScannerAndMessage = async () => {
    setBusyAction('send')
    try {
      const blob = await buildPaymentCardBlob(resident, paymentConfig, month, referenceCode)
      if (blob && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
        const file = new File([blob], `${referenceCode}-scanner.png`, { type: 'image/png' })
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `${resident.property} Rent Payment — ${month}`,
              text: message,
            })
            onDispatchLogged?.(resident.id, month, 'Share')
            return
          } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') return
          }
        }
      }
      const copied = blob ? await copyImageBlobToClipboard(blob) : false
      window.open(getWhatsAppUrl(resident.phone, message), '_blank', 'noopener,noreferrer')
      onDispatchLogged?.(resident.id, month, 'WhatsApp')
      if (copied) {
        notify?.('Scanner card copied to clipboard — press Ctrl+V in WhatsApp to attach it with the message!')
      }
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <Modal title="Send 1st-of-month scanner & payment message" description={`Send the verified QR scanner card and rent payment message to ${resident.name} for ${month}.`} onClose={onClose} size="lg">
      <div className="form-stack">
        <div className="reminder-recipient">
          <Avatar name={resident.name} size="lg" />
          <div><strong>{resident.name}</strong><span>{resident.property} · {getResidentRoomLabel(resident)}</span><small>{resident.phone} · Ref: {referenceCode}</small></div>
          <StatusBadge status={resident.rentStatus} />
        </div>

        <div className="scanner-dispatch-preview">
          <div className="scanner-dispatch-qr">
            {paymentConfig.scannerDataUrl
              ? <img src={paymentConfig.scannerDataUrl} alt="Official UPI QR Scanner" />
              : <div className="scanner-dispatch-placeholder"><QrCode size={28} /><span>No QR image uploaded</span></div>}
          </div>
          <div className="scanner-dispatch-meta">
            <span className="hero-kicker"><span /> Verified Safe Mode</span>
            <strong>{payeeName}</strong>
            <small>UPI ID: {activeUpi}</small>
            <small>Amount: {formatCurrency(resident.rent)} {paymentConfig.lockExactAmount ? '(Amount locked)' : ''}</small>
            <div className="scanner-dispatch-mini-actions">
              <button type="button" className="button button-secondary button-small" onClick={() => { void copyUpi() }}><Copy size={13} /> Copy UPI</button>
              <a className="button button-secondary button-small" href={getUpiPaymentUrl(resident, paymentConfig, referenceCode)}>Open UPI app</a>
            </div>
          </div>
        </div>

        <label className="form-field"><span>1st-of-month payment message</span><textarea className="form-control reminder-message" value={message} onChange={event => setMessage(event.target.value)} rows={10} required /></label>
        <div className="reminder-note"><ShieldCheck size={18} /><span>Includes payee verification, unique reference <strong>{referenceCode}</strong>, and UTR reply prompt. Once payment is received, click <strong>Mark Tenant Paid</strong>.</span></div>
        <div className="form-actions form-actions-wrap">
          {onMarkPaid && <button type="button" className="button button-secondary" onClick={onMarkPaid}><CheckCircle2 size={15} /> Mark Tenant Paid</button>}
          <button type="button" className="button button-secondary" disabled={busyAction !== null} onClick={() => { void handleDownloadSlip() }}><Download size={15} /> Download Scanner PNG</button>
          <button type="button" className="button button-whatsapp" disabled={busyAction !== null} onClick={() => { void handleSendScannerAndMessage() }}><Send size={15} /> Send Scanner &amp; WhatsApp</button>
        </div>
      </div>
    </Modal>
  )
}

export function NewTenantMessageModal({ resident, ownerPhone = '', onPreviewPortal, onClose, notify }: {
  resident: Resident
  ownerPhone?: string
  onPreviewPortal?: (resident: Resident) => void
  onClose: () => void
  notify?: (message: string) => void
}) {
  const [message, setMessage] = useState(() => createNewTenantMessage(resident))
  const [includeUploadLink, setIncludeUploadLink] = useState(true)
  const [uploadLink, setUploadLink] = useState(() => getTenantDocumentUploadUrl(resident, ownerPhone))
  const docUploadSnippet = [
    'Upload your documents here:',
    uploadLink.trim(),
    '',
    'Required documents to upload:',
    '1. Aadhaar Card (clear front & back photo or PDF)',
    '2. Passport Size Photo (clear recent photo)',
  ].join('\n')
  const whatsappMessage = includeUploadLink ? `${message}\n\n${docUploadSnippet}` : message

  const copyUploadLink = async () => {
    try {
      await navigator.clipboard.writeText(uploadLink.trim())
      notify?.('Document upload link copied')
    } catch {
      notify?.('Could not copy link automatically — select and copy it manually')
    }
  }

  return (
    <Modal title="Welcome message & KYC upload link" description={`Welcome ${resident.name} and share their document upload link on WhatsApp.`} onClose={onClose} size="lg">
      <div className="form-stack">
        <div className="reminder-recipient">
          <Avatar name={resident.name} size="lg" />
          <div><strong>{resident.name}</strong><span>{resident.property} · {getResidentRoomLabel(resident)}</span><small>{resident.phone || 'No phone number'}</small></div>
          <StatusBadge status={resident.status} />
        </div>

        <label className="message-option">
          <input type="checkbox" checked={includeUploadLink} onChange={event => setIncludeUploadLink(event.target.checked)} />
          <span>
            <strong>Include document upload link (Aadhaar card &amp; Passport size photo)</strong>
            <small>Sends one direct upload link requesting both Aadhaar Card and Passport Size Photo. Included by default.</small>
          </span>
        </label>

        {includeUploadLink && (
          <div className="message-option-preview">
            <strong>Tenant Document Upload Link</strong>
            <div className="upload-link-row">
              <input className="form-control" value={uploadLink} onChange={event => setUploadLink(event.target.value)} aria-label="Document upload link" />
              <button type="button" className="button button-secondary button-small" onClick={() => { void copyUploadLink() }}><Copy size={13} /> Copy link</button>
              {onPreviewPortal && <button type="button" className="button button-secondary button-small" onClick={() => onPreviewPortal(resident)}><ExternalLink size={13} /> Open portal</button>}
            </div>
            <p>Requests: <strong>1. Aadhaar Card</strong> (front &amp; back / PDF) and <strong>2. Passport Size Photo</strong>.</p>
          </div>
        )}

        <label className="form-field"><span>Welcome message</span><textarea className="form-control reminder-message" value={message} onChange={event => setMessage(event.target.value)} rows={9} required /></label>
        <div className="reminder-note"><MessageCircle size={18} /><span>WhatsApp opens with the welcome message and KYC document upload link ready to send.</span></div>
        <div className="form-actions form-actions-wrap">
          <button type="button" className="button button-secondary" onClick={onClose}>Done</button>
          <a className="button button-whatsapp" href={getWhatsAppUrl(resident.phone, whatsappMessage)} target="_blank" rel="noreferrer"><Send size={16} /> Open WhatsApp to send</a>
        </div>
      </div>
    </Modal>
  )
}

export function ResidentDetailModal({ resident, payments, ownerPhone = '', onClose, onRecordPayment, onSendReminder, onEdit, onLeave, onDelete }: {
  resident: Resident
  payments: Payment[]
  ownerPhone?: string
  onClose: () => void
  onRecordPayment: () => void
  onSendReminder: () => void
  onEdit: () => void
  onLeave: () => void
  onDelete: () => void
}) {
  const residentPayments = payments.filter(payment => payment.residentId === resident.id).slice(0, 4)
  const requestDocsMessage = `Hello ${resident.name.split(' ')[0]},\n\n${createDocumentUploadRequest(resident, ownerPhone)}`
  return (
    <Modal title="Resident profile" description={`${resident.id} · ${resident.property}`} onClose={onClose} size="lg">
      <div className="profile-banner">
        <Avatar name={resident.name} size="xl" />
        <div className="profile-banner-copy"><h3>{resident.name}</h3><p>{resident.occupation || 'Tenant'} · {getResidentRoomLabel(resident)}</p><StatusBadge status={resident.status} /></div>
        <div className="profile-banner-actions">
          <button className="button button-secondary" onClick={onEdit}><Pencil size={15} /> Edit info</button>
          <a className="button button-whatsapp" href={getWhatsAppUrl(resident.phone, requestDocsMessage)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Request Docs</a>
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

export function ExpenseFormModal({
  expense,
  initialProperty,
  onClose,
  onSave,
}: {
  expense?: Expense
  initialProperty?: PropertyName
  onClose: () => void
  onSave: (expense: Expense) => void
}) {
  const [title, setTitle] = useState(expense?.title ?? '')
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? 'Electricity')
  const [property, setProperty] = useState<PropertyName>(expense?.property ?? initialProperty ?? PROPERTIES[0].name)
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '')
  const [date, setDate] = useState(expense?.date ?? today())
  const [paymentMode, setPaymentMode] = useState<ExpensePaymentMode>(expense?.paymentMode ?? 'UPI')
  const [status, setStatus] = useState<ExpenseStatus>(expense?.status ?? 'Paid')
  const [vendor, setVendor] = useState(expense?.vendor ?? '')
  const [notes, setNotes] = useState(expense?.notes ?? '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    onSave({
      id: expense?.id ?? `EXP-${Date.now()}`,
      title: title.trim(),
      category,
      property,
      amount: Math.max(0, Number(amount) || 0),
      date,
      month: getMonthLabelFromDate(date),
      paymentMode,
      vendor: vendor.trim(),
      notes: notes.trim(),
      status,
    })
  }

  return (
    <Modal
      title={expense ? 'Edit expense' : 'Add PG expense'}
      description={expense ? 'Update bill details, amount, or payment status.' : 'Log electricity, water, staff salary, Wi-Fi, repairs, or general PG expenses.'}
      onClose={onClose}
      size="lg"
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label className="form-field form-field-full">
            <span>Expense title <b>*</b></span>
            <input className="form-control" value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. MSEB Electricity Bill, Plumber Visit, Staff Salary" required autoFocus />
          </label>
          <label className="form-field">
            <span>Category <b>*</b></span>
            <select className="form-control" value={category} onChange={event => setCategory(event.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="form-field">
            <span>Amount (₹) <b>*</b></span>
            <input className="form-control" type="number" min="0" step="1" value={amount} onChange={event => setAmount(event.target.value)} placeholder="e.g. 2400" required />
          </label>
          <label className="form-field">
            <span>Expense date <b>*</b></span>
            <input className="form-control" type="date" value={date} onChange={event => setDate(event.target.value)} required />
          </label>
          <label className="form-field">
            <span>Payment mode <b>*</b></span>
            <select className="form-control" value={paymentMode} onChange={event => setPaymentMode(event.target.value as ExpensePaymentMode)}>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank transfer">Bank transfer</option>
              <option value="Card">Card</option>
            </select>
          </label>
          <label className="form-field">
            <span>Status</span>
            <select className="form-control" value={status} onChange={event => setStatus(event.target.value as ExpenseStatus)}>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
            </select>
          </label>
          <label className="form-field">
            <span>Property</span>
            <select className="form-control" value={property} onChange={event => setProperty(event.target.value as PropertyName)}>
              {PROPERTIES.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </label>
          <label className="form-field form-field-full">
            <span>Vendor / Paid to (optional)</span>
            <input className="form-control" value={vendor} onChange={event => setVendor(event.target.value)} placeholder="e.g. MSEDCL, Rajesh Electrician, Airtel Fiber" />
          </label>
          <label className="form-field form-field-full">
            <span>Notes (optional)</span>
            <textarea className="form-control" rows={2} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Bill number, flat/room reference, or remarks..." />
          </label>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary">{expense ? 'Save changes' : 'Add expense'} <ArrowRight size={16} /></button>
        </div>
      </form>
    </Modal>
  )
}
