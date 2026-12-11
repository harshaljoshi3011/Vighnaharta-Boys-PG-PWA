export type Page = 'Overview' | 'Tenants' | 'Rooms' | 'Flats' | 'Payments' | 'Expenses' | 'Inquiries' | 'History' | 'Settings'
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

export type ResidentDocumentType = 'Aadhaar card' | 'Passport size photo' | 'Photo ID' | 'Address proof' | 'Other'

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

export type DeletedRecordCategory = 'Room' | 'Flat' | 'Tenant' | 'Expense'

export interface DeletedRecord {
  id: string
  category: DeletedRecordCategory
  name: string
  property: PropertyName
  summary: string
  deletedAt: string
}

export type PaymentMethod = 'UPI QR' | 'UPI' | 'Bank transfer' | 'Cash' | 'Card' | 'Manual'

export interface Payment {
  id: string
  residentId: string
  month: string
  amount: number
  paidOn: string | null
  method: PaymentMethod
  status: PaymentStatus
  referenceId?: string
  verified?: boolean
  verifiedAt?: string
  receiptSentAt?: string
}

export interface PaymentConfig {
  upiId: string
  payeeName: string
  scannerDataUrl: string
  scannerFileName: string
  scannerUpdatedAt: string
  requireReferenceId: boolean
  lockExactAmount: boolean
  firstOfMonthReminder: boolean
  autoReceiptWhatsApp: boolean
}

export interface MonthlyDispatchEntry {
  residentId: string
  month: string
  sentAt: string
  channel: 'WhatsApp' | 'Share' | 'Downloaded'
  referenceCode: string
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

export type ExpenseCategory =
  | 'Electricity'
  | 'Water'
  | 'Maintenance'
  | 'Staff Salary'
  | 'Wi-Fi & Internet'
  | 'Housekeeping'
  | 'Groceries & Food'
  | 'Repairs'
  | 'Other'

export type ExpensePaymentMode = 'UPI' | 'Cash' | 'Bank transfer' | 'Card'
export type ExpenseStatus = 'Paid' | 'Pending'

export interface Expense {
  id: string
  title: string
  category: ExpenseCategory
  property: PropertyName
  amount: number
  date: string
  month: string
  paymentMode: ExpensePaymentMode
  vendor?: string
  notes?: string
  status: ExpenseStatus
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Electricity',
  'Water',
  'Maintenance',
  'Staff Salary',
  'Wi-Fi & Internet',
  'Housekeeping',
  'Groceries & Food',
  'Repairs',
  'Other',
]

export const INITIAL_EXPENSES: Expense[] = []

export const getMonthLabelFromDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return getCurrentRentMonth()
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(`${value}T12:00:00`))
}

export type AdminRole = 'main_admin' | 'subadmin'

export interface AdminAccount {
  id: string
  role: AdminRole
  roleLabel: string
  name: string
  username: string
  email: string
  phone: string
  password: string
  active: boolean
  isPermanent?: boolean
}

export interface AuthSession {
  accountId: string
  role: AdminRole
  roleLabel: string
  name: string
  username: string
  loggedInAt: string
}

export const normalizePhoneDigits = (value: string) => {
  const digits = value.replace(/\D/g, '')
  return digits.length > 10 ? digits.slice(-10) : digits
}

export const INITIAL_ADMIN_ACCOUNTS: AdminAccount[] = [
  {
    id: 'main_admin',
    role: 'main_admin',
    roleLabel: 'Main Admin',
    name: 'PRASHANT DASWADKAR',
    username: 'harshal143',
    email: '',
    phone: '9646941111',
    password: 'Vhjoshi@143',
    active: true,
    isPermanent: true,
  },
  {
    id: 'subadmin_1',
    role: 'subadmin',
    roleLabel: 'Subadmin',
    name: 'Subadmin 1',
    username: 'subadmin1',
    email: '',
    phone: '',
    password: 'sub123',
    active: true,
  },
  {
    id: 'subadmin_2',
    role: 'subadmin',
    roleLabel: 'Subadmin',
    name: 'Subadmin 2',
    username: 'subadmin2',
    email: '',
    phone: '',
    password: 'sub2123',
    active: true,
  },
]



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

export const INITIAL_PAYMENT_CONFIG: PaymentConfig = {
  upiId: PAYMENT_UPI_ID,
  payeeName: 'Vighnaharta Boys PG',
  scannerDataUrl: '',
  scannerFileName: '',
  scannerUpdatedAt: '',
  requireReferenceId: true,
  lockExactAmount: true,
  firstOfMonthReminder: true,
  autoReceiptWhatsApp: true,
}

export const isValidUpiId = (value: string) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(value.trim())

export const isValidReferenceId = (value: string) => /^[a-zA-Z0-9\-_]{6,36}$/.test(value.trim())

export const buildPaymentReferenceCode = (resident: Resident, month: string) => {
  const parsed = new Date(`${month} 1`)
  const ym = Number.isNaN(parsed.getTime())
    ? new Date().toISOString().slice(0, 7).replace('-', '')
    : `${parsed.getFullYear()}${String(parsed.getMonth() + 1).padStart(2, '0')}`
  const suffix = resident.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '0001'
  return `VBP-${ym}-${suffix}`
}

export const getFirstOfMonthDateLabel = (month = getCurrentRentMonth()) => `1st ${month}`

export const createRentReminder = (
  resident: Resident,
  config: PaymentConfig = INITIAL_PAYMENT_CONFIG,
  options?: { month?: string; referenceCode?: string },
) => {
  const month = options?.month ?? getCurrentRentMonth()
  const activeUpi = isValidUpiId(config.upiId) ? config.upiId.trim() : PAYMENT_UPI_ID
  const payeeName = config.payeeName.trim() || resident.property
  const refCode = options?.referenceCode ?? buildPaymentReferenceCode(resident, month)
  const hasScanner = Boolean(config.scannerDataUrl)

  return [
    `Hello ${resident.name.split(' ')[0]},`,
    '',
    `Monthly rent notice for ${month} (Due: 1st ${month}) from ${resident.property}.`,
    resident.room ? `Room: ${resident.room}` : 'Room: Not assigned',
    ...(resident.room && resident.bed ? [`Bed: ${String(resident.bed).padStart(2, '0')}`] : []),
    `Amount due: ${formatCurrency(resident.rent)}`,
    `Reference ID: ${refCode}`,
    '',
    hasScanner
      ? 'Please scan the attached official QR Scanner or pay securely via the verified UPI details below:'
      : 'Please pay securely via the verified UPI details below:',
    `Payee Name: ${payeeName}`,
    `Verified UPI ID: ${activeUpi}`,
    `Verified UPI link: ${getUpiPaymentUrl(resident, config, refCode)}`,
    '',
    `Safety Check: Confirm payee "${payeeName}" and amount ${formatCurrency(resident.rent)} before approving.`,
    'Once paid, please share your payment screenshot or 12-digit UTR / Transaction ID in this chat so we can verify and mark your rent as Paid.',
    '',
    'Thank you.',
  ].join('\n')
}

export const createPaymentReceiptMessage = (
  resident: Resident,
  payment: Payment,
  config: PaymentConfig = INITIAL_PAYMENT_CONFIG,
) => {
  const payeeName = config.payeeName.trim() || resident.property
  const activeUpi = isValidUpiId(config.upiId) ? config.upiId.trim() : PAYMENT_UPI_ID
  return [
    `OFFICIAL RENT PAYMENT RECEIPT — ${resident.property}`,
    '',
    `Hello ${resident.name.split(' ')[0]},`,
    'Your rent payment has been received and verified.',
    '',
    `Receipt No: ${payment.id}`,
    `Tenant: ${resident.name}`,
    `Room: ${getResidentRoomLabel(resident)}`,
    `Rent Month: ${payment.month}`,
    `Amount Paid: ${formatCurrency(payment.amount)}`,
    `Payment Date: ${formatDate(payment.paidOn)}`,
    `Payment Mode: ${payment.method}`,
    `Transaction / Ref ID: ${payment.referenceId || 'Verified'}`,
    `Payee / UPI: ${payeeName} (${activeUpi})`,
    'Status: PAID & VERIFIED',
    '',
    'Thank you for your timely payment!',
    `${payeeName}`,
  ].join('\n')
}

export const getUpiPaymentUrl = (
  resident: Resident,
  config: PaymentConfig = INITIAL_PAYMENT_CONFIG,
  referenceCode?: string,
) => {
  const activeUpi = isValidUpiId(config.upiId) ? config.upiId.trim() : PAYMENT_UPI_ID
  const payeeName = config.payeeName.trim() || resident.property
  const noteParts = [
    resident.room ? `Rent Room ${resident.room}${resident.bed ? ` Bed ${String(resident.bed).padStart(2, '0')}` : ''}` : 'PG Rent',
    referenceCode ?? buildPaymentReferenceCode(resident, getCurrentRentMonth()),
  ]
  const params = new URLSearchParams({
    pa: activeUpi,
    pn: payeeName,
    ...(config.lockExactAmount && resident.rent > 0 ? { am: resident.rent.toFixed(2) } : {}),
    cu: 'INR',
    tn: noteParts.join(' | '),
  })
  return `upi://pay?${params.toString()}`
}

export const AADHAAR_UPLOAD_REQUEST = [
  'Please upload your required KYC documents:',
  '1. Aadhaar Card (clear photo or PDF, front & back)',
  '2. Passport Size Photo (clear recent photo)',
].join('\n')

export const getTenantDocumentUploadUrl = (resident: Resident, ownerPhone = '', customBaseUrl = '') => {
  const base = customBaseUrl.trim() || (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'http://localhost:5173/')
  try {
    const url = new URL(base)
    url.searchParams.set('doc-upload', resident.id)
    url.searchParams.set('name', resident.name)
    url.searchParams.set('room', getResidentRoomLabel(resident))
    if (ownerPhone.trim()) url.searchParams.set('owner', ownerPhone.trim())
    return url.toString()
  } catch {
    const params = new URLSearchParams({
      'doc-upload': resident.id,
      name: resident.name,
      room: getResidentRoomLabel(resident),
      ...(ownerPhone.trim() ? { owner: ownerPhone.trim() } : {}),
    })
    return `${base}?${params.toString()}`
  }
}

export const createDocumentUploadRequest = (resident: Resident, ownerPhone = '', customBaseUrl = '') => [
  'Upload your documents here:',
  getTenantDocumentUploadUrl(resident, ownerPhone, customBaseUrl),
  '',
  'Required documents to upload:',
  '1. Aadhaar Card (clear front & back photo or PDF)',
  '2. Passport Size Photo (clear recent photo)',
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
