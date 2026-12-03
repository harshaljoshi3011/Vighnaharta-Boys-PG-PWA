export type Page = 'Overview' | 'Tenants' | 'Rooms' | 'Flats' | 'Payments' | 'Inquiries' | 'History' | 'Settings'
export type PropertyName = 'Vighnaharta Boys'
export type Gender = 'Boys'
export type PropertyType = Gender
export type RentStatus = 'Paid' | 'Pending' | 'Overdue'
export type RoomStatus = 'Occupied' | 'Available' | 'Maintenance'
export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue'

export interface Resident {
  id: string
  name: string
  gender: Gender
  property: PropertyName
  room: string
  bed?: number
  rent: number
  deposit: number
  joined: string
  dueDate: string
  rentStatus: RentStatus
  phone: string
  email: string
  occupation: string
  status: 'Active' | 'Inactive'
}

export type ResidentDocumentType = 'Aadhaar card' | 'Photo ID' | 'Address proof' | 'Other'

export interface ResidentDocument {
  id: string
  residentId: string
  type: ResidentDocumentType
  name: string
  mimeType: string
  size: number
  uploadedAt: string
  data: Blob
}

export interface Room {
  id: string
  number: string
  property: PropertyName
  floor: number
  capacity: number
  rent: number
  status: RoomStatus
  amenities: string[]
  flat?: string
  roomType?: string
}

export const getOrderedFlatRooms = (rooms: Room[], flat: string) => rooms
  .filter(room => room.flat === flat)
  .sort((a, b) => {
    const position = (room: Room) => {
      const generatedPosition = room.number.match(/-R(\d+)$/i)
      if (generatedPosition) return Number(generatedPosition[1]) - 1
      const roomName = room.roomType?.trim().toLowerCase() ?? ''
      if (roomName === 'hall' || roomName === 'first room') return 0
      if (roomName === 'middle room') return 1
      if (roomName === 'bedroom') return 2
      const numberedRoom = roomName.match(/^room\s*(\d+)$/)
      return numberedRoom ? Number(numberedRoom[1]) - 1 : Number.MAX_SAFE_INTEGER
    }
    return position(a) - position(b) || a.number.localeCompare(b.number, undefined, { numeric: true })
  })

export const getFlatBedNumbers = (rooms: Room[], room: Room) => {
  if (!room.flat) return []
  let firstBedNumber = 1
  for (const flatRoom of getOrderedFlatRooms(rooms, room.flat)) {
    const bedNumbers = Array.from({ length: flatRoom.capacity }, (_, index) => firstBedNumber + index)
    if (flatRoom.id === room.id) return bedNumbers
    firstBedNumber += flatRoom.capacity
  }
  return []
}

export type DeletedRecordCategory = 'Room' | 'Flat' | 'Tenant'

export interface DeletedRecord {
  id: string
  category: DeletedRecordCategory
  name: string
  property: PropertyName
  summary: string
  deletedAt: string
}

export interface Payment {
  id: string
  residentId: string
  month: string
  amount: number
  paidOn: string | null
  method: 'UPI' | 'Bank transfer' | 'Cash' | 'Card' | 'Manual'
  status: PaymentStatus
}

export type InquiryStatus = 'New' | 'Contacted' | 'Visit Scheduled' | 'Converted' | 'Closed'

export interface Inquiry {
  id: string
  name: string
  phone: string
  email: string
  property: PropertyName
  preferredRoom: string
  message: string
  status: InquiryStatus
  createdAt: string
  followUpDate: string
}

export interface AppSettings {
  managerName: string
  email: string
  phone: string
  address: string
  rentReminders: boolean
  inquiryAlerts: boolean
}



export const PROPERTIES: {
  name: PropertyName
  gender: PropertyType
  shortName: string
  address: string
  color: string
}[] = [
  {
    name: 'Vighnaharta Boys',
    gender: 'Boys',
    shortName: 'Vighnaharta',
    address: '12th Main, Koramangala, Bengaluru',
    color: 'sage',
  },
]

export const isManagedProperty = (property: PropertyName) => PROPERTIES.some(item => item.name === property)
export const isBoysResident = (resident: Resident) => resident.gender === 'Boys' && isManagedProperty(resident.property)

export const INITIAL_RESIDENTS: Resident[] = []

export const INITIAL_ROOMS: Room[] = []

export const INITIAL_PAYMENTS: Payment[] = [
  ...INITIAL_RESIDENTS.map((resident, index) => ({
    id: `PAY-${1101 + index}`,
    residentId: resident.id,
    month: 'November 2026',
    amount: resident.rent,
    paidOn: resident.rentStatus === 'Paid' ? `2026-11-${String(2 + (index % 24)).padStart(2, '0')}` : null,
    method: (['UPI', 'Bank transfer', 'Cash', 'Card'] as const)[index % 4],
    status: resident.rentStatus,
  })),
  ...INITIAL_RESIDENTS.slice(0, 10).map((resident, index) => ({
    id: `PAY-${1201 + index}`,
    residentId: resident.id,
    month: 'October 2026',
    amount: resident.rent,
    paidOn: `2026-10-${String(2 + index).padStart(2, '0')}`,
    method: (['UPI', 'Bank transfer', 'Cash', 'Card'] as const)[(index + 1) % 4],
    status: 'Paid' as const,
  })),
]

export const getRentMonthOptions = (count = 3) => Array.from({ length: count }, (_, index) => {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() - index)
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date)
})

export const getCurrentRentMonth = () => getRentMonthOptions(1)[0]

export const INITIAL_INQUIRIES: Inquiry[] = []

export const INITIAL_SETTINGS: AppSettings = {
  managerName: 'PRASHANT DASWADKAR',
  email: '',
  phone: '9646941111',
  address: 'DHONE Residency, Audumbar Colony, near D-Mart, Karvenagar, Pune 411052, Maharashtra',
  rentReminders: true,
  inquiryAlerts: true,
}

export const REVENUE_DATA = [
  { month: 'Jun', collected: 78000, pending: 24000 },
  { month: 'Jul', collected: 82500, pending: 20000 },
  { month: 'Aug', collected: 80000, pending: 26000 },
  { month: 'Sep', collected: 86500, pending: 18500 },
  { month: 'Oct', collected: 90000, pending: 22000 },
  { month: 'Nov', collected: 92000, pending: 26000 },
]

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)

export const formatCompactCurrency = (value: number) => {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`
  return formatCurrency(value)
}

export const formatDate = (value: string | null, short = false) => {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-IN', short
    ? { day: '2-digit', month: 'short' }
    : { day: '2-digit', month: 'short', year: 'numeric' }
  ).format(new Date(`${value}T12:00:00`))
}

export const getNextRentDueDate = () => {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

export const normalizeRentDueDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)
  ? `${value.slice(0, 7)}-01`
  : getNextRentDueDate()

export const getResidentRoomLabel = (resident: Resident) => resident.room
  ? `Room ${resident.room}${resident.bed ? ` · Bed ${String(resident.bed).padStart(2, '0')}` : ''}`
  : 'No room assigned'

export const downloadCsv = (filename: string, rows: (string | number)[][]) => {
  const content = rows.map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n')
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const PAYMENT_UPI_ID = 'unknown1132@ybl'

export const createRentReminder = (resident: Resident) => [
  `Hello ${resident.name.split(' ')[0]},`,
  '',
  `This is a friendly rent reminder from ${resident.property}.`,
  resident.room ? `Room: ${resident.room}` : 'Room: Not assigned',
  ...(resident.room && resident.bed ? [`Bed: ${String(resident.bed).padStart(2, '0')}`] : []),
  `Amount due: ${formatCurrency(resident.rent)}`,
  `Due date: ${formatDate(resident.dueDate)}`,
  '',
  'Our records show that your rent is still pending. Please complete the payment at your earliest convenience.',
  '',
  `Pay via UPI: ${PAYMENT_UPI_ID}`,
  `UPI payment link: ${getUpiPaymentUrl(resident)}`,
  '',
  'Thank you.',
].join('\n')

export const getUpiPaymentUrl = (resident: Resident) => {
  const params = new URLSearchParams({
    pa: PAYMENT_UPI_ID,
    pn: resident.property,
    am: resident.rent.toFixed(2),
    cu: 'INR',
    tn: resident.room ? `Rent payment - Room ${resident.room}${resident.bed ? ` Bed ${String(resident.bed).padStart(2, '0')}` : ''}` : 'Rent payment',
  })
  return `upi://pay?${params.toString()}`
}

export const AADHAAR_UPLOAD_REQUEST = [
  'Please upload a clear photo or PDF of your Aadhaar card or another government-issued photo ID in this WhatsApp chat for identity verification.',
  'Include the front and back if the document has two sides. You can attach it as an image or document.',
].join('\n')

export const createNewTenantMessage = (resident: Resident) => [
  `Hello ${resident.name.split(' ')[0]},`,
  '',
  `Welcome to ${resident.property}! Your tenant registration is complete.`,
  resident.room ? `Room: ${resident.room}${resident.bed ? ` · Bed ${String(resident.bed).padStart(2, '0')}` : ''}` : 'Room: Not assigned',
  `Monthly rent: ${formatCurrency(resident.rent)}`,
  `Joining date: ${formatDate(resident.joined)}`,
  `Next rent due date: ${formatDate(resident.dueDate)}`,
  '',
  'Thank you,',
  `${resident.property} Management`,
].join('\n')

export const getWhatsAppUrl = (phone: string, message: string) => {
  const digits = phone.replace(/\D/g, '')
  const internationalNumber = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${internationalNumber}?text=${encodeURIComponent(message)}`
}
