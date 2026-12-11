import { useCallback, useEffect, useRef, useState } from 'react'
import { BedDouble, Bell, Building2, CheckCircle2, ChevronDown, CircleHelp, Clock3, Crown, History as HistoryIcon, Home, LayoutDashboard, LogOut, Menu, MessageSquareText, ReceiptIndianRupee, Search, Settings, Users, WalletCards, X, type LucideIcon } from 'lucide-react'
import { INITIAL_ADMIN_ACCOUNTS, INITIAL_EXPENSES, INITIAL_INQUIRIES, INITIAL_PAYMENT_CONFIG, INITIAL_PAYMENTS, INITIAL_RESIDENTS, INITIAL_ROOMS, INITIAL_SETTINGS, PROPERTIES, buildPaymentReferenceCode, formatCurrency, formatDate, getCurrentRentMonth, getFlatBedNumbers, getResidentRoomLabel, getTenantDocumentUploadUrl, isBoysResident, isManagedProperty, normalizeRentDueDate, type AdminAccount, type AppSettings, type AuthSession, type DeletedRecord, type Expense, type Inquiry, type InquiryStatus, type MonthlyDispatchEntry, type Page, type Payment, type PaymentConfig, type PaymentStatus, type PropertyName, type RentStatus, type Resident, type Room } from './data'
import { supabase } from './supabaseClient'
import { Avatar, GlassSelect } from './components/ui'
import { ExpenseFormModal, FlatFormModal, FlatNameModal, InquiryFormModal, NewTenantMessageModal, PaymentModal, PaymentReceiptModal, ResidentDetailModal, ResidentFormModal, RoomDetailModal, RoomFormModal, SettingsModal, WhatsAppReminderModal } from './components/modals'
import { deleteResidentDocuments } from './residentDocuments'
import Dashboard from './pages/Dashboard'
import Expenses from './pages/Expenses'
import Flats from './pages/Flats'
import History from './pages/History'
import Inquiries from './pages/Inquiries'
import LoginPage from './pages/LoginPage'
import Rooms from './pages/Rooms'
import Tenants from './pages/Tenants'
import Payments from './pages/Payments'
import SettingsPage from './pages/SettingsPage'
import TenantDocumentPortal from './pages/TenantDocumentPortal'

interface SupabaseTenantRow {
  'Tenant ID': string
  'Full name': string
  'Gender': string | null
  'Phone number': string | null
  'Email': string | null
  'Occupation': string | null
  'Property': string | null
  'Flat': number | null
  'Room name': string | null
  'Room number': string | null
  'Bed number': number | null
  'Monthly rent (INR)': number | null
  'Security deposit (INR)': number | null
  'Rent status': string | null
  'Tenant status': string | null
  'Joining date': string | null
  'Next rent due date': string | null
}

const normalizeRoomNumber = (rawRoom: string | null, flat: number | null, roomName: string | null) => {
  const value = (rawRoom || '').trim()
  if (!value) return ''
  if (value.includes('-')) return value
  const name = (roomName || '').trim().toLowerCase()
  if (flat) {
    if (name === 'hall') return `${flat}-R1`
    if (name === 'middle' || name === 'middle room') return `${flat}-R2`
    if (name === 'bedroom') return `${flat}-R3`
  }
  return value
}

const formatRoomType = (rawType: string | null) => {
  const val = (rawType || '').trim().toLowerCase()
  if (val === 'hall') return 'Hall'
  if (val === 'middle' || val === 'middle room') return 'Middle room'
  if (val === 'bedroom') return 'Bedroom'
  return rawType ? rawType.charAt(0).toUpperCase() + rawType.slice(1) : undefined
}

const mapRowToResident = (row: SupabaseTenantRow): Resident => ({
  id: row['Tenant ID'],
  name: row['Full name'] || 'Unnamed Tenant',
  gender: 'Boys',
  property: 'Vighnaharta Boys',
  room: normalizeRoomNumber(row['Room number'], row['Flat'], row['Room name']),
  bed: row['Bed number'] ?? undefined,
  rent: Number(row['Monthly rent (INR)'] ?? 0),
  deposit: Number(row['Security deposit (INR)'] ?? 0),
  joined: row['Joining date'] || new Date().toISOString().slice(0, 10),
  dueDate: normalizeRentDueDate(row['Next rent due date'] || ''),
  rentStatus: (['Paid', 'Pending', 'Overdue'].includes(row['Rent status'] || '') ? row['Rent status'] : 'Paid') as RentStatus,
  phone: row['Phone number'] ? String(row['Phone number']) : '',
  email: row['Email'] || '',
  occupation: row['Occupation'] || 'Student',
  status: row['Tenant status'] === 'Inactive' ? 'Inactive' : 'Active',
})

const mapResidentToRow = (resident: Resident, rooms: Room[]): SupabaseTenantRow => {
  const matchedRoom = rooms.find(r => r.number === resident.room)
  const flatNum = matchedRoom?.flat
    ? Number(matchedRoom.flat)
    : Number(resident.room.split('-')[0]) || null

  return {
    'Tenant ID': resident.id,
    'Full name': resident.name,
    'Gender': resident.gender,
    'Phone number': resident.phone || null,
    'Email': resident.email || null,
    'Occupation': resident.occupation || null,
    'Property': resident.property,
    'Flat': flatNum,
    'Room name': matchedRoom?.roomType ? matchedRoom.roomType.toLowerCase() : null,
    'Room number': resident.room || null,
    'Bed number': resident.bed ?? null,
    'Monthly rent (INR)': resident.rent,
    'Security deposit (INR)': resident.deposit,
    'Rent status': resident.rentStatus,
    'Tenant status': resident.status,
    'Joining date': resident.joined || null,
    'Next rent due date': resident.dueDate || null,
  }
}

const buildRoomsFromSupabaseRows = (rows: SupabaseTenantRow[], existingRooms: Room[]): Room[] => {
  const roomMap = new Map<string, Room>(existingRooms.map(r => [r.number, r]))
  rows.forEach(row => {
    const roomNum = normalizeRoomNumber(row['Room number'], row['Flat'], row['Room name'])
    if (!roomNum) return
    const flatStr = row['Flat'] ? String(row['Flat']) : roomNum.split('-')[0]
    const floor = flatStr.startsWith('3') ? 3 : flatStr.startsWith('2') ? 2 : 1
    const existing = roomMap.get(roomNum)
    const rName = (row['Room name'] || '').toLowerCase()
    const defaultCap = rName === 'bedroom' ? 3 : 2
    if (existing) {
      roomMap.set(roomNum, {
        ...existing,
        status: row['Tenant status'] !== 'Inactive' ? 'Occupied' : existing.status,
      })
    } else {
      roomMap.set(roomNum, {
        id: `ROOM-${roomNum}`,
        number: roomNum,
        property: 'Vighnaharta Boys',
        floor,
        capacity: defaultCap,
        rent: Number(row['Monthly rent (INR)'] ?? 6000),
        status: row['Tenant status'] !== 'Inactive' ? 'Occupied' : 'Available',
        amenities: ['Attached bath', 'Study table', 'Wi-Fi'],
        flat: flatStr,
        roomType: formatRoomType(row['Room name']),
      })
    }
  })
  return Array.from(roomMap.values())
}

type ModalState =
  | { type: 'add-resident'; room?: string; property?: PropertyName; bed?: number }
  | { type: 'new-resident-message'; residentId: string }
  | { type: 'edit-resident'; residentId: string }
  | { type: 'add-room' }
  | { type: 'add-flat' }
  | { type: 'edit-flat'; flat: string }
  | { type: 'edit-room'; roomId: string }
  | { type: 'payment'; residentId?: string; month?: string }
  | { type: 'receipt'; paymentId: string }
  | { type: 'resident'; residentId: string }
  | { type: 'reminder'; residentId: string; month?: string }
  | { type: 'room'; roomId: string }
  | { type: 'add-inquiry' }
  | { type: 'edit-inquiry'; inquiryId: string }
  | { type: 'add-expense' }
  | { type: 'edit-expense'; expenseId: string }
  | { type: 'preferences' }
  | null

const NAV_ITEMS: { page: Page; icon: LucideIcon }[] = [
  { page: 'Overview', icon: LayoutDashboard },
  { page: 'Tenants', icon: Users },
  { page: 'Flats', icon: Home },
  { page: 'Payments', icon: WalletCards },
  { page: 'Expenses', icon: ReceiptIndianRupee },
  { page: 'Inquiries', icon: MessageSquareText },
  { page: 'History', icon: HistoryIcon },
]

const migrateManagedRecords = <T extends { property: PropertyName }>(records: T[]) => records
  .map(record => (record.property as string) === 'Greenwood Residency' ? { ...record, property: 'Vighnaharta Boys' as const } : record)
  .filter(record => isManagedProperty(record.property))
const migrateResidents = (records: Resident[]) => migrateManagedRecords(records)
  .filter(resident => resident.gender === 'Boys')
  .map(resident => ({
    ...resident,
    deposit: Number.isFinite(resident.deposit) ? resident.deposit : 0,
    dueDate: normalizeRentDueDate(resident.dueDate),
  }))
const migrateSettings = (settings: AppSettings): AppSettings => {
  const migrated = {
    ...INITIAL_SETTINGS,
    ...settings,
    inquiryAlerts: settings.inquiryAlerts ?? true,
  }
  if (settings.managerName === 'Harsh Verma') {
    return {
      ...migrated,
      managerName: INITIAL_SETTINGS.managerName,
      email: INITIAL_SETTINGS.email,
      phone: INITIAL_SETTINGS.phone,
      address: INITIAL_SETTINGS.address,
    }
  }
  return migrated
}

const migratePaymentConfig = (config: PaymentConfig): PaymentConfig => ({
  ...INITIAL_PAYMENT_CONFIG,
  ...config,
  autoReceiptWhatsApp: config.autoReceiptWhatsApp ?? true,
})

function usePersistentState<T>(key: string, initialValue: T, migrate?: (value: T) => T, legacyKey?: string) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key) ?? (legacyKey ? localStorage.getItem(legacyKey) : null)
      if (!saved) return initialValue
      const parsed = JSON.parse(saved) as T
      return migrate ? migrate(parsed) : parsed
    } catch {
      return initialValue
    }
  })
  const [loaded] = useState(true)
  const syncStatus = 'saved'
  const syncError = ''

  useEffect(() => {
    if (!loaded) return
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, loaded, value])

  return [value, setValue, loaded, { status: syncStatus, error: syncError }] as const
}

const getPortalParamsFromLocation = () => {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const residentId = params.get('doc-upload')?.trim()
  if (!residentId) return null
  return {
    residentId,
    residentName: params.get('name')?.trim() || 'Tenant',
    roomLabel: params.get('room')?.trim() || 'Vighnaharta Boys PG',
    ownerPhone: params.get('owner')?.trim() || '',
  }
}

const migrateAdminAccounts = (saved: AdminAccount[]): AdminAccount[] => {
  const source = Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_ADMIN_ACCOUNTS
  const hasMain = source.some(item => item.id === 'main_admin')
  const baseMain = INITIAL_ADMIN_ACCOUNTS[0]
  const normalized = source.map(item => {
    const starter = INITIAL_ADMIN_ACCOUNTS.find(def => def.id === item.id)
    const isMain = item.id === 'main_admin' || item.role === 'main_admin'
    const isLegacyDefaultMain = isMain && item.username === 'admin' && item.password === 'admin123'
    return {
      id: item.id,
      role: isMain ? ('main_admin' as const) : ('subadmin' as const),
      roleLabel: isMain ? 'Main Admin' : 'Subadmin',
      name: item.name || starter?.name || 'Admin',
      username: isLegacyDefaultMain ? baseMain.username : (item.username || starter?.username || item.id),
      email: item.email ?? starter?.email ?? '',
      phone: item.phone ?? starter?.phone ?? '',
      password: isLegacyDefaultMain ? baseMain.password : (item.password || starter?.password || baseMain.password),
      active: isMain ? true : (item.active ?? true),
      ...(isMain ? { isPermanent: true } : {}),
    }
  })
  return hasMain ? normalized : [baseMain, ...normalized]
}

export default function App() {
  const [portalParams, setPortalParams] = useState(getPortalParamsFromLocation)
  const [adminAccounts, setAdminAccounts] = usePersistentState<AdminAccount[]>('vighnaharta-admin-accounts-v1', INITIAL_ADMIN_ACCOUNTS, migrateAdminAccounts)
  const [authSession, setAuthSession] = usePersistentState<AuthSession | null>('vighnaharta-auth-session-v1', null)

  useEffect(() => {
    const sync = () => setPortalParams(getPortalParamsFromLocation())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  if (portalParams) {
    return (
      <TenantDocumentPortal
        residentId={portalParams.residentId}
        residentName={portalParams.residentName}
        roomLabel={portalParams.roomLabel}
        ownerPhone={portalParams.ownerPhone}
        onExitPortal={() => {
          const cleanUrl = window.location.pathname
          window.history.replaceState({}, '', cleanUrl)
          setPortalParams(null)
        }}
      />
    )
  }

  const activeAccount = authSession
    ? adminAccounts.find(account => account.id === authSession.accountId && account.active)
    : undefined

  if (!activeAccount) {
    return (
      <LoginPage
        accounts={adminAccounts}
        onLogin={account => {
          setAuthSession({
            accountId: account.id,
            role: account.role,
            roleLabel: account.roleLabel,
            name: account.name,
            username: account.username,
            loggedInAt: new Date().toISOString(),
          })
        }}
        onResetPassword={(accountId, nextPassword) => {
          setAdminAccounts(current => current.map(account => account.id === accountId ? { ...account, password: nextPassword } : account))
        }}
      />
    )
  }

  return (
    <Workspace
      currentAccount={activeAccount}
      adminAccounts={adminAccounts}
      onSaveAdminAccounts={setAdminAccounts}
      onLogout={() => setAuthSession(null)}
    />
  )
}

function Workspace({
  currentAccount,
  adminAccounts,
  onSaveAdminAccounts,
  onLogout,
}: {
  currentAccount: AdminAccount
  adminAccounts: AdminAccount[]
  onSaveAdminAccounts: (accounts: AdminAccount[]) => void
  onLogout: () => void
}) {
  const [page, setPage] = useState<Page>('Overview')
  const [selectedProperty, setSelectedProperty] = useState<'All properties' | PropertyName>('All properties')
  const [residents, setResidents, residentsLoaded] = usePersistentState<Resident[]>('vighnaharta-residents-v1', INITIAL_RESIDENTS, migrateResidents)
  const [rooms, setRooms, roomsLoaded] = usePersistentState<Room[]>('vighnaharta-rooms-v2', INITIAL_ROOMS)
  const [payments, setPayments, paymentsLoaded] = usePersistentState<Payment[]>('vighnaharta-payments-v1', INITIAL_PAYMENTS)
  const [inquiries, setInquiries, inquiriesLoaded] = usePersistentState<Inquiry[]>('vighnaharta-inquiries-v1', INITIAL_INQUIRIES, migrateManagedRecords)
  const [settings, setSettings, settingsLoaded] = usePersistentState<AppSettings>('vighnaharta-settings-v1', INITIAL_SETTINGS, migrateSettings, 'nivasa-settings-v1')
  const [paymentConfig, setPaymentConfig, paymentConfigLoaded] = usePersistentState<PaymentConfig>('vighnaharta-payment-config-v1', INITIAL_PAYMENT_CONFIG, migratePaymentConfig)
  const [monthlyDispatches, setMonthlyDispatches, dispatchesLoaded] = usePersistentState<MonthlyDispatchEntry[]>('vighnaharta-payment-dispatches-v1', [])
  const [expenses, setExpenses, expensesLoaded] = usePersistentState<Expense[]>('vighnaharta-expenses-v1', INITIAL_EXPENSES, migrateManagedRecords)
  const [deletionHistory, setDeletionHistory] = usePersistentState<DeletedRecord[]>('vighnaharta-deletion-history-v1', [])
  const [modal, setModal] = useState<ModalState>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [supabaseSynced, setSupabaseSynced] = useState(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const topbarRef = useRef<HTMLElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const workspaceLoaded = residentsLoaded && roomsLoaded && paymentsLoaded && inquiriesLoaded && settingsLoaded && paymentConfigLoaded && dispatchesLoaded && expensesLoaded

  const closeModal = useCallback(() => setModal(null), [])
  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 3500)
  }, [])

  // Load all tenants from Supabase on startup
  useEffect(() => {
    let active = true
    async function loadFromSupabase() {
      const { data, error } = await supabase
        .from('tenants')
        .select('*')
        .order('Flat', { ascending: true })
        .order('Room number', { ascending: true })
        .order('Bed number', { ascending: true })

      if (!active) return
      if (error) {
        console.error('Supabase fetch error:', error.message)
        notify(`Supabase sync warning: ${error.message}`)
        return
      }
      if (data && data.length > 0) {
        const rows = data as SupabaseTenantRow[]
        const mappedResidents = rows.map(mapRowToResident)
        setResidents(mappedResidents)
        setRooms(currentRooms => buildRoomsFromSupabaseRows(rows, currentRooms))

        const currentMonth = getCurrentRentMonth()
        setPayments(currentPayments => {
          const existingIds = new Set(currentPayments.filter(p => p.month === currentMonth).map(p => p.residentId))
          const newPayments: Payment[] = mappedResidents
            .filter(r => !existingIds.has(r.id))
            .map(r => ({
              id: `PAY-${r.id}`,
              residentId: r.id,
              month: currentMonth,
              amount: r.rent,
              paidOn: r.rentStatus === 'Paid' ? r.joined : null,
              method: 'UPI',
              status: r.rentStatus,
            }))
          return [...newPayments, ...currentPayments]
        })
        setSupabaseSynced(true)
      }
    }
    void loadFromSupabase()
    return () => { active = false }
  }, [notify, setPayments, setResidents, setRooms])

  useEffect(() => {
    const migrationKey = 'vighnaharta-flat-bed-numbers-v1'
    if (!workspaceLoaded || localStorage.getItem(migrationKey)) return
    setResidents(current => current.map(resident => {
      const room = rooms.find(item => item.number === resident.room)
      if (!room?.flat || !resident.bed) return resident
      const flatBedNumber = getFlatBedNumbers(rooms, room)[resident.bed - 1]
      return flatBedNumber ? { ...resident, bed: flatBedNumber } : resident
    }))
    localStorage.setItem(migrationKey, 'true')
  }, [rooms, setResidents, workspaceLoaded])

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  useEffect(() => {
    const markUnpaidRent = () => {
      const today = new Date()
      const month = getCurrentRentMonth()
      const cycleKey = 'vighnaharta-current-rent-cycle'
      if (localStorage.getItem(cycleKey) !== month) {
        setPayments(current => {
          const currentMonthPayments = new Map(current.filter(payment => payment.month === month).map(payment => [payment.residentId, payment]))
          const additions = residents
            .filter(resident => resident.status === 'Active' && !currentMonthPayments.has(resident.id))
            .map(resident => ({
              id: `PAY-${Date.now()}-${resident.id}`,
              residentId: resident.id,
              month,
              amount: resident.rent,
              paidOn: null,
              method: 'Manual' as const,
              status: 'Pending' as const,
            }))
          return [...additions, ...current]
        })
        setResidents(current => current.map(resident => {
          if (resident.status !== 'Active') return resident
          const payment = payments.find(item => item.residentId === resident.id && item.month === month)
          const rentStatus = payment?.status === 'Paid' ? 'Paid' : payment?.status === 'Overdue' ? 'Overdue' : 'Pending'
          const currentDueDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
          return { ...resident, rentStatus, dueDate: currentDueDate }
        }))
        localStorage.setItem(cycleKey, month)
        return
      }
      if (today.getDate() === 1 && paymentConfig.firstOfMonthReminder) {
        const firstDayAlertKey = `vighnaharta-first-of-month-alert-${month}`
        if (!localStorage.getItem(firstDayAlertKey)) {
          const unsentCount = residents.filter(resident => resident.status === 'Active' && resident.rentStatus !== 'Paid').length
          if (unsentCount > 0) {
            notify(`1st of ${month}: ${unsentCount} tenant${unsentCount === 1 ? '' : 's'} ready for scanner & payment message dispatch`)
          }
          localStorage.setItem(firstDayAlertKey, 'true')
        }
      }
      if (today.getDate() < 15) return
      const markerKey = `vighnaharta-unpaid-month-${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
      if (localStorage.getItem(markerKey)) return

      const unpaidResidents = residents.filter(resident => {
        if (resident.status !== 'Active') return false
        const payment = payments.find(item => item.residentId === resident.id && item.month === month)
        return payment?.status !== 'Paid'
      })
      if (unpaidResidents.length) {
        const unpaidIds = new Set(unpaidResidents.map(resident => resident.id))
        setPayments(current => {
          const currentMonthPayments = new Map(current.filter(payment => payment.month === month).map(payment => [payment.residentId, payment]))
          const additions = unpaidResidents
            .filter(resident => !currentMonthPayments.has(resident.id))
            .map(resident => ({
              id: `PAY-${Date.now()}-${resident.id}`,
              residentId: resident.id,
              month,
              amount: resident.rent,
              paidOn: null,
              method: 'Manual' as const,
              status: 'Overdue' as const,
            }))
          return [
            ...current.map(payment => payment.month === month && unpaidIds.has(payment.residentId)
              ? { ...payment, status: 'Overdue' as const, paidOn: null }
              : payment),
            ...additions,
          ]
        })
        setResidents(current => current.map(resident => unpaidIds.has(resident.id) ? { ...resident, rentStatus: 'Overdue' } : resident))
        notify(`${unpaidResidents.length} tenant${unpaidResidents.length === 1 ? '' : 's'} marked unpaid for ${month}`)
      }
      localStorage.setItem(markerKey, 'true')
    }

    markUnpaidRent()
    const interval = window.setInterval(markUnpaidRent, 60_000)
    return () => window.clearInterval(interval)
  }, [notify, paymentConfig.firstOfMonthReminder, payments, residents, setPayments, setResidents])

  useEffect(() => {
    localStorage.removeItem('nivasa-residents-v1')
    localStorage.removeItem('nivasa-payments-v1')
    localStorage.removeItem('nivasa-complaints-v1')
    localStorage.removeItem('nivasa-staff-v1')
    localStorage.removeItem('nivasa-reports-v1')
    localStorage.removeItem('nivasa-rooms-v2')
    localStorage.removeItem('vighnaharta-rooms-v1')
    localStorage.removeItem('nivasa-settings-v1')
  }, [])

  useEffect(() => {
    const closeDropdowns = (event: MouseEvent) => {
      if (!topbarRef.current?.contains(event.target as Node)) {
        setNotificationsOpen(false)
        setProfileOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', closeDropdowns)
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      } else if (event.key === 'Escape') {
        setNotificationsOpen(false)
        setProfileOpen(false)
        setSearch('')
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => {
      document.removeEventListener('mousedown', closeDropdowns)
      window.removeEventListener('keydown', handleShortcut)
    }
  }, [])

  const navigate = (nextPage: Page, property?: PropertyName) => {
    if (property) setSelectedProperty(property)
    setPage(nextPage)
    setSidebarOpen(false)
    setNotificationsOpen(false)
    setProfileOpen(false)
    setSearch('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const addResident = (resident: Resident) => {
    const rentMonth = getCurrentRentMonth()
    setResidents(current => [resident, ...current])
    void supabase.from('tenants').insert([mapResidentToRow(resident, rooms)]).then(({ error }) => {
      if (error) notify(`Saved locally, but Supabase sync failed: ${error.message}`)
    })
    setPayments(current => current.some(payment => payment.residentId === resident.id && payment.month === rentMonth) ? current : [{
      id: `PAY-${Date.now()}`,
      residentId: resident.id,
      month: rentMonth,
      amount: resident.rent,
      paidOn: resident.rentStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : null,
      method: 'UPI',
      status: resident.rentStatus,
    }, ...current])
    if (resident.room) setRooms(current => current.map(room => room.number === resident.room ? { ...room, status: 'Occupied' } : room))
    setModal({ type: 'new-resident-message', residentId: resident.id })
    notify(resident.room ? `${resident.name} added to room ${resident.room}` : `${resident.name} added without a room assignment`)
  }

  const saveResident = (updatedResident: Resident) => {
    const previousResident = residents.find(resident => resident.id === updatedResident.id)
    const rentMonth = getCurrentRentMonth()
    setResidents(current => current.map(resident => resident.id === updatedResident.id ? updatedResident : resident))
    void supabase.from('tenants').update(mapResidentToRow(updatedResident, rooms)).eq('Tenant ID', updatedResident.id).then(({ error }) => {
      if (error) notify(`Supabase update failed: ${error.message}`)
    })
    setPayments(current => {
      const existing = current.find(payment => payment.residentId === updatedResident.id && payment.month === rentMonth)
      if (existing) return current.map(payment => payment.id === existing.id ? {
        ...payment,
        amount: updatedResident.rent,
        status: updatedResident.rentStatus,
        paidOn: updatedResident.rentStatus === 'Paid' ? payment.paidOn ?? new Date().toISOString().slice(0, 10) : null,
      } : payment)
      return [{ id: `PAY-${Date.now()}`, residentId: updatedResident.id, month: rentMonth, amount: updatedResident.rent, paidOn: updatedResident.rentStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : null, method: 'UPI', status: updatedResident.rentStatus }, ...current]
    })
    setRooms(current => current.map(room => {
      if (updatedResident.room && room.number === updatedResident.room && previousResident?.room !== updatedResident.room && updatedResident.status === 'Active' && room.status !== 'Maintenance') return { ...room, status: 'Occupied' }
      if (room.number === previousResident?.room && previousResident.room !== updatedResident.room) {
        const stillOccupied = residents.some(resident => resident.id !== updatedResident.id && resident.room === room.number && resident.status === 'Active')
        return { ...room, status: room.status === 'Maintenance' ? 'Maintenance' : stillOccupied ? 'Occupied' : 'Available' }
      }
      return room
    }))
    closeModal()
    notify(`${updatedResident.name}'s information updated`)
  }

  const leaveResident = (residentId: string) => {
    const resident = residents.find(item => item.id === residentId)
    if (!resident || resident.status === 'Inactive') return
    if (!window.confirm(`Mark ${resident.name} as left? They will be removed from active tenant lists and any assigned bed will be freed. Payment history will be kept.`)) return
    setResidents(current => current.map(item => item.id === residentId ? { ...item, status: 'Inactive' } : item))
    void supabase.from('tenants').update({ 'Tenant status': 'Inactive' }).eq('Tenant ID', residentId)
    setRooms(current => current.map(room => {
      if (room.number !== resident.room) return room
      const stillOccupied = residents.some(other => other.id !== residentId && other.room === room.number && other.status === 'Active')
      return { ...room, status: room.status === 'Maintenance' ? 'Maintenance' : stillOccupied ? 'Occupied' : 'Available' }
    }))
    if (modal?.type === 'resident' && modal.residentId === residentId) closeModal()
    notify(`${resident.name} marked as left`)
  }

  const addRoom = (room: Room) => {
    setRooms(current => [room, ...current])
    closeModal()
    notify(`Room ${room.number} created successfully`)
  }

  const addFlat = (flatRooms: Room[]) => {
    setRooms(current => [...flatRooms, ...current])
    closeModal()
    notify(`Flat ${flatRooms[0].flat} created with ${flatRooms.length} ${flatRooms.length === 1 ? 'room' : 'rooms'}`)
  }

  const logDeletedRecords = (records: Omit<DeletedRecord, 'id' | 'deletedAt'>[]) => {
    const deletedAt = new Date().toISOString()
    setDeletionHistory(current => [
      ...records.map(record => ({ ...record, id: crypto.randomUUID(), deletedAt })),
      ...current,
    ])
  }

  const renameFlat = (previousName: string, nextName: string) => {
    if (rooms.some(room => room.flat?.toLowerCase() === nextName.toLowerCase() && room.flat.toLowerCase() !== previousName.toLowerCase())) {
      notify(`Flat ${nextName} already exists`)
      return
    }
    setRooms(current => current.map(room => room.flat === previousName ? { ...room, flat: nextName } : room))
    closeModal()
    notify(`Flat renamed to ${nextName}`)
  }

  const saveRoom = (updatedRoom: Room) => {
    const previousRoom = rooms.find(room => room.id === updatedRoom.id)
    if (!previousRoom) return
    setRooms(current => current.map(room => room.id === updatedRoom.id ? updatedRoom : room))
    setResidents(current => current.map(resident => resident.room === previousRoom.number && resident.property === previousRoom.property
      ? { ...resident, room: updatedRoom.number, property: updatedRoom.property }
      : resident))
    closeModal()
    notify(`Room ${updatedRoom.number} updated`)
  }

  const deleteRoom = (roomId: string) => {
    const room = rooms.find(item => item.id === roomId)
    if (!room) return
    const assignedResidents = residents.filter(resident => resident.room === room.number && resident.property === room.property)
    const message = `Delete Room ${room.number}? ${assignedResidents.length} ${assignedResidents.length === 1 ? 'tenant will' : 'tenants will'} be unassigned. Tenant and payment records will be kept. This deletion will be recorded in History.`
    if (!window.confirm(message)) return
    setResidents(current => current.map(resident => resident.room === room.number && resident.property === room.property ? { ...resident, room: '', bed: undefined } : resident))
    setRooms(current => current.filter(item => item.id !== roomId))
    logDeletedRecords([{
      category: 'Room',
      name: room.number,
      property: room.property,
      summary: `${room.flat ? `Flat ${room.flat} · ` : ''}Floor ${room.floor} · ${room.capacity} beds · ${assignedResidents.length} tenant assignments cleared`,
    }])
    if (modal?.type === 'room' && modal.roomId === roomId) closeModal()
    notify(`Room ${room.number} deleted`)
  }

  const deleteFlat = (flat: string) => {
    const flatRooms = rooms.filter(room => room.flat === flat)
    if (!flatRooms.length) return
    const roomNumbers = new Set(flatRooms.map(room => room.number))
    const assignedResidents = residents.filter(resident => roomNumbers.has(resident.room) && flatRooms.some(room => room.property === resident.property))
    const message = `Delete Flat ${flat} and its ${flatRooms.length} ${flatRooms.length === 1 ? 'room' : 'rooms'}? ${assignedResidents.length} ${assignedResidents.length === 1 ? 'tenant will' : 'tenants will'} be unassigned; their tenant and payment records will be kept. This deletion will be recorded in History.`
    if (!window.confirm(message)) return
    setRooms(current => current.filter(room => room.flat !== flat))
    setResidents(current => current.map(resident => roomNumbers.has(resident.room) && flatRooms.some(room => room.property === resident.property)
      ? { ...resident, room: '', bed: undefined }
      : resident))
    logDeletedRecords([
      {
        category: 'Flat',
        name: flat,
        property: flatRooms[0].property,
        summary: `${flatRooms.length} rooms removed · ${assignedResidents.length} tenant assignments cleared`,
      },
      ...flatRooms.map(room => ({
        category: 'Room' as const,
        name: room.number,
        property: room.property,
        summary: `Flat ${flat} · Floor ${room.floor} · ${room.capacity} beds`,
      })),
    ])
    if (modal?.type === 'room' && flatRooms.some(room => room.id === modal.roomId)) closeModal()
    notify(`Flat ${flat} and its rooms deleted`)
  }

  const deleteTenant = async (residentId: string) => {
    const resident = residents.find(item => item.id === residentId)
    if (!resident) return
    const residentPayments = payments.filter(payment => payment.residentId === residentId)
    const message = `Permanently delete tenant ${resident.name}? Their resident documents and ${residentPayments.length} payment ${residentPayments.length === 1 ? 'record will' : 'records will'} be deleted. A deletion entry will remain in History.`
    if (!window.confirm(message)) return
    try {
      await deleteResidentDocuments(residentId)
    } catch (reason) {
      notify(`Tenant was not deleted because resident documents could not be removed: ${reason instanceof Error ? reason.message : 'Unknown storage error.'}`)
      return
    }
    setResidents(current => current.filter(item => item.id !== residentId))
    void supabase.from('tenants').delete().eq('Tenant ID', residentId)
    setPayments(current => current.filter(payment => payment.residentId !== residentId))
    logDeletedRecords([{
      category: 'Tenant',
      name: resident.name,
      property: resident.property,
      summary: `${getResidentRoomLabel(resident)} · ${residentPayments.length} payment records deleted`,
    }])
    if ((modal?.type === 'resident' || modal?.type === 'edit-resident') && modal.residentId === residentId) closeModal()
    notify(`Tenant ${resident.name} deleted`)
  }

  const recordPayment = (payment: Payment, options?: { autoSendReceipt?: boolean }) => {
    const finalPayment: Payment = {
      ...payment,
      receiptSentAt: options?.autoSendReceipt ? new Date().toISOString() : payment.receiptSentAt,
    }
    const nextPayments = [finalPayment, ...payments.filter(item => !(item.residentId === finalPayment.residentId && item.month === finalPayment.month))]
    setPayments(nextPayments)
    setResidents(current => current.map(resident => {
      if (resident.id !== finalPayment.residentId) return resident
      const unpaid = nextPayments.filter(item => item.residentId === resident.id && item.month === getCurrentRentMonth() && item.status !== 'Paid')
      const rentStatus = unpaid.some(item => item.status === 'Overdue') ? 'Overdue' : unpaid.length ? 'Pending' : 'Paid'
      void supabase.from('tenants').update({ 'Rent status': rentStatus }).eq('Tenant ID', resident.id)
      return { ...resident, rentStatus }
    }))
    setModal({ type: 'receipt', paymentId: finalPayment.id })
    notify(options?.autoSendReceipt
      ? `Payment of ${formatCurrency(finalPayment.amount)} marked Paid & receipt opened on WhatsApp`
      : `Payment of ${formatCurrency(finalPayment.amount)} marked Paid — receipt ready`)
  }

  const markReceiptSent = (paymentId: string) => {
    const sentAt = new Date().toISOString()
    setPayments(current => current.map(item => item.id === paymentId ? { ...item, receiptSentAt: sentAt } : item))
    notify('Official rent receipt logged as sent')
  }

  const setManualPaymentStatus = (residentId: string, month: string, status: Extract<PaymentStatus, 'Paid' | 'Pending'>) => {
    const resident = residents.find(item => item.id === residentId)
    if (!resident) return
    const paymentStatus: PaymentStatus = status === 'Paid' ? 'Paid' : 'Pending'
    const existing = payments.find(item => item.residentId === residentId && item.month === month)
    const updatedPayment: Payment = {
      id: existing?.id ?? `PAY-${Date.now()}`,
      residentId,
      month,
      amount: existing?.amount ?? resident.rent,
      paidOn: paymentStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : null,
      method: 'Manual',
      status: paymentStatus,
    }
    setPayments(current => [updatedPayment, ...current.filter(item => item.id !== existing?.id)])
    if (month === getCurrentRentMonth()) {
      setResidents(current => current.map(item => item.id === residentId ? { ...item, rentStatus: paymentStatus } : item))
      void supabase.from('tenants').update({ 'Rent status': paymentStatus }).eq('Tenant ID', residentId)
    }
    notify(`${resident.name} marked ${paymentStatus === 'Paid' ? 'paid' : 'unpaid'} for ${month}`)
  }

  const addInquiry = (inquiry: Inquiry) => {
    setInquiries(current => [inquiry, ...current])
    closeModal()
    notify(`Inquiry from ${inquiry.name} added`)
  }

  const saveInquiry = (inquiry: Inquiry) => {
    setInquiries(current => current.map(item => item.id === inquiry.id ? inquiry : item))
    closeModal()
    notify(`${inquiry.name}'s inquiry updated`)
  }

  const deleteInquiry = (inquiryId: string) => {
    const inquiry = inquiries.find(item => item.id === inquiryId)
    if (!inquiry || !window.confirm(`Delete the inquiry from ${inquiry.name}?`)) return
    setInquiries(current => current.filter(item => item.id !== inquiryId))
    notify('Inquiry deleted')
  }

  const updateInquiryStatus = (inquiryId: string, status: InquiryStatus) => {
    setInquiries(current => current.map(item => item.id === inquiryId ? { ...item, status } : item))
    notify(`Inquiry marked as ${status.toLowerCase()}`)
  }

  const addExpense = (expense: Expense) => {
    setExpenses(current => [expense, ...current])
    closeModal()
    notify(`Expense "${expense.title}" added (${formatCurrency(expense.amount)})`)
  }

  const saveExpense = (expense: Expense) => {
    setExpenses(current => current.map(item => item.id === expense.id ? expense : item))
    closeModal()
    notify(`Expense "${expense.title}" updated`)
  }

  const saveSettings = (nextSettings: AppSettings) => {
    setSettings(nextSettings)
    notify('Workspace settings saved')
    if (modal?.type === 'preferences') closeModal()
  }

  const savePaymentConfig = (nextConfig: PaymentConfig) => {
    setPaymentConfig(nextConfig)
    notify('UPI ID & scanner payment setup saved')
  }

  const markDispatchSent = (residentId: string, month: string, channel: MonthlyDispatchEntry['channel']) => {
    const resident = residents.find(item => item.id === residentId)
    const referenceCode = resident ? buildPaymentReferenceCode(resident, month) : `VBP-${Date.now()}`
    const entry: MonthlyDispatchEntry = {
      residentId,
      month,
      sentAt: new Date().toISOString(),
      channel,
      referenceCode,
    }
    setMonthlyDispatches(current => [
      entry,
      ...current.filter(item => !(item.residentId === residentId && item.month === month)),
    ])
    if (resident) {
      notify(`Scanner & payment message logged for ${resident.name}`)
    }
  }

  const openResident = (residentId: string) => setModal({ type: 'resident', residentId })
  const openEditResident = (residentId: string) => setModal({ type: 'edit-resident', residentId })
  const openRoom = (roomId: string) => setModal({ type: 'room', roomId })
  const openInquiry = (inquiryId: string) => setModal({ type: 'edit-inquiry', inquiryId })

  const visibleResidents = residents.filter(isBoysResident)
  const visibleRooms = rooms.filter(room => isManagedProperty(room.property)).map(room => {
    if (room.status === 'Maintenance') return room
    const occupied = visibleResidents.some(resident => resident.room === room.number && resident.status === 'Active')
    return { ...room, status: occupied ? 'Occupied' as const : 'Available' as const }
  })
  const visibleResidentIds = new Set(visibleResidents.map(resident => resident.id))
  const visiblePayments = payments.filter(payment => visibleResidentIds.has(payment.residentId))
  const visibleInquiries = inquiries.filter(inquiry => isManagedProperty(inquiry.property))
  const visibleExpenses = expenses.filter(expense => isManagedProperty(expense.property))
  const newInquiries = visibleInquiries.filter(inquiry => inquiry.status === 'New')
  const pendingResidents = visibleResidents.filter(resident => resident.status === 'Active' && resident.rentStatus !== 'Paid')
  const query = search.trim().toLowerCase()
  const residentResults = query ? visibleResidents.filter(resident => [resident.name, resident.room, resident.phone, resident.email, resident.bed ? String(resident.bed) : ''].some(value => value.toLowerCase().includes(query))).slice(0, 4) : []
  const roomResults = query ? visibleRooms.filter(room => [room.number, room.property].some(value => value.toLowerCase().includes(query))).slice(0, 3) : []
  const inquiryResults = query ? visibleInquiries.filter(inquiry => [inquiry.name, inquiry.phone, inquiry.email, inquiry.property, inquiry.id].some(value => value.toLowerCase().includes(query))).slice(0, 3) : []
  const expenseResults = query ? visibleExpenses.filter(expense => [expense.title, expense.category, expense.vendor ?? '', expense.notes ?? '', expense.id].some(value => value.toLowerCase().includes(query))).slice(0, 3) : []
  const hasTopbarMenuOpen = notificationsOpen || profileOpen || Boolean(query)

  const renderPage = () => {
    switch (page) {
      case 'Overview':
        return <Dashboard residents={visibleResidents} rooms={visibleRooms} payments={visiblePayments} inquiries={visibleInquiries} selectedProperty={selectedProperty} managerName={settings.managerName} onNavigate={navigate} onSelectProperty={setSelectedProperty} onAddResident={() => setModal({ type: 'add-resident' })} onViewResident={openResident} onAddInquiry={() => setModal({ type: 'add-inquiry' })} />
      case 'Tenants':
        return <Tenants residents={visibleResidents} rooms={visibleRooms} selectedProperty={selectedProperty} onAdd={() => setModal({ type: 'add-resident' })} onView={openResident} onEdit={openEditResident} onLeave={leaveResident} onDelete={id => { void deleteTenant(id) }} />
      case 'Rooms':
        return <Rooms rooms={visibleRooms} residents={visibleResidents} selectedProperty={selectedProperty} onAdd={() => setModal({ type: 'add-room' })} onView={openRoom} onAssign={room => setModal({ type: 'add-resident', room })} onEditRoom={roomId => setModal({ type: 'edit-room', roomId })} onViewResident={openResident} onDelete={deleteRoom} />
      case 'Flats':
        return <Flats rooms={visibleRooms} residents={visibleResidents} selectedProperty={selectedProperty} onCreateFlat={() => setModal({ type: 'add-flat' })} onEditFlat={flat => setModal({ type: 'edit-flat', flat })} onDeleteFlat={deleteFlat} onAddResident={() => setModal({ type: 'add-resident' })} onView={openRoom} onAssign={(room, bed) => setModal({ type: 'add-resident', room, bed })} />
      case 'Payments':
        return <Payments residents={visibleResidents} payments={visiblePayments} selectedProperty={selectedProperty} paymentConfig={paymentConfig} monthlyDispatches={monthlyDispatches} onSavePaymentConfig={savePaymentConfig} onRecord={(residentId, month) => setModal({ type: 'payment', residentId, month })} onSendReceipt={paymentId => setModal({ type: 'receipt', paymentId })} onViewResident={openResident} onEditResident={openEditResident} onSendReminder={(residentId, month) => setModal({ type: 'reminder', residentId, month })} onSetManualStatus={setManualPaymentStatus} onNavigate={navigate} notify={notify} />
      case 'Expenses':
        return <Expenses expenses={visibleExpenses} selectedProperty={selectedProperty} onAddExpense={addExpense} />
      case 'Inquiries':
        return <Inquiries inquiries={visibleInquiries} selectedProperty={selectedProperty} onAdd={() => setModal({ type: 'add-inquiry' })} onEdit={openInquiry} onDelete={deleteInquiry} onStatusChange={updateInquiryStatus} />
      case 'History':
        return <History records={deletionHistory} />
      case 'Settings':
        return (
          <SettingsPage
            settings={settings}
            onSave={saveSettings}
            notify={notify}
            currentAccount={currentAccount}
            adminAccounts={adminAccounts}
            onSaveAdminAccounts={next => {
              onSaveAdminAccounts(next)
              notify('Admin & subadmin login accounts saved')
            }}
          />
        )
    }
  }

  const renderModal = () => {
    if (!modal) return null
    if (modal.type === 'add-resident') return <ResidentFormModal rooms={visibleRooms} residents={visibleResidents} ownerPhone={settings.phone} initialRoom={modal.room} initialProperty={modal.property} initialBed={modal.bed} onClose={closeModal} onSave={addResident} />
    if (modal.type === 'new-resident-message') {
      const resident = visibleResidents.find(item => item.id === modal.residentId)
      return resident ? <NewTenantMessageModal resident={resident} ownerPhone={settings.phone} onPreviewPortal={item => { window.open(getTenantDocumentUploadUrl(item, settings.phone), '_blank', 'noopener,noreferrer') }} onClose={closeModal} notify={notify} /> : null
    }
    if (modal.type === 'edit-resident') {
      const resident = visibleResidents.find(item => item.id === modal.residentId)
      return resident ? <ResidentFormModal rooms={visibleRooms} residents={visibleResidents} ownerPhone={settings.phone} resident={resident} onClose={closeModal} onSave={saveResident} /> : null
    }
    if (modal.type === 'add-room') return <RoomFormModal onClose={closeModal} onAdd={addRoom} />
    if (modal.type === 'add-flat') return <FlatFormModal rooms={visibleRooms} onClose={closeModal} onAdd={addFlat} />
    if (modal.type === 'edit-flat') return <FlatNameModal flat={modal.flat} rooms={visibleRooms} onClose={closeModal} onSave={nextName => renameFlat(modal.flat, nextName)} />
    if (modal.type === 'edit-room') {
      const room = visibleRooms.find(item => item.id === modal.roomId)
      if (!room) return null
      const activeOccupants = visibleResidents.filter(resident => resident.room === room.number && resident.status === 'Active').length
      const otherFlatBeds = room.flat ? visibleRooms.filter(item => item.flat === room.flat && item.id !== room.id).reduce((sum, item) => sum + item.capacity, 0) : 0
      return <RoomFormModal room={room} activeOccupants={activeOccupants} flatBedCapacity={room.flat ? Math.max(room.capacity, 7 - otherFlatBeds) : undefined} onClose={closeModal} onSave={saveRoom} />
    }
    if (modal.type === 'payment') return <PaymentModal residents={visibleResidents} paymentConfig={paymentConfig} initialResidentId={modal.residentId} initialMonth={modal.month} onClose={closeModal} onRecord={recordPayment} />
    if (modal.type === 'receipt') {
      const payment = visiblePayments.find(item => item.id === modal.paymentId)
      const resident = payment ? visibleResidents.find(item => item.id === payment.residentId) : undefined
      return payment && resident ? <PaymentReceiptModal resident={resident} payment={payment} paymentConfig={paymentConfig} onReceiptSent={markReceiptSent} onClose={closeModal} notify={notify} /> : null
    }
    if (modal.type === 'add-inquiry') return <InquiryFormModal rooms={visibleRooms} initialProperty={selectedProperty === 'All properties' ? undefined : selectedProperty} onClose={closeModal} onSave={addInquiry} />
    if (modal.type === 'edit-inquiry') {
      const inquiry = visibleInquiries.find(item => item.id === modal.inquiryId)
      return inquiry ? <InquiryFormModal rooms={visibleRooms} inquiry={inquiry} onClose={closeModal} onSave={saveInquiry} /> : null
    }
    if (modal.type === 'add-expense') return <ExpenseFormModal initialProperty={selectedProperty === 'All properties' ? undefined : selectedProperty} onClose={closeModal} onSave={addExpense} />
    if (modal.type === 'edit-expense') {
      const expense = visibleExpenses.find(item => item.id === modal.expenseId)
      return expense ? <ExpenseFormModal expense={expense} onClose={closeModal} onSave={saveExpense} /> : null
    }
    if (modal.type === 'preferences') return <SettingsModal settings={settings} onClose={closeModal} onSave={saveSettings} />
    if (modal.type === 'resident') {
      const resident = visibleResidents.find(item => item.id === modal.residentId)
      return resident ? <ResidentDetailModal resident={resident} payments={visiblePayments} ownerPhone={settings.phone} onClose={closeModal} onRecordPayment={() => setModal({ type: 'payment', residentId: resident.id })} onSendReminder={() => setModal({ type: 'reminder', residentId: resident.id })} onEdit={() => openEditResident(resident.id)} onLeave={() => leaveResident(resident.id)} onDelete={() => { void deleteTenant(resident.id) }} /> : null
    }
    if (modal.type === 'reminder') {
      const resident = visibleResidents.find(item => item.id === modal.residentId)
      return resident ? <WhatsAppReminderModal resident={resident} paymentConfig={paymentConfig} month={modal.month} onDispatchLogged={markDispatchSent} onMarkPaid={() => setModal({ type: 'payment', residentId: resident.id, month: modal.month })} onClose={closeModal} notify={notify} /> : null
    }
    const room = visibleRooms.find(item => item.id === modal.roomId)
    return room ? <RoomDetailModal room={room} rooms={visibleRooms} residents={visibleResidents} onClose={closeModal} onAssign={bed => setModal({ type: 'add-resident', room: room.number, bed })} onEditRoom={roomId => setModal({ type: 'edit-room', roomId })} onViewResident={openResident} onDelete={deleteRoom} /> : null
  }

  if (!workspaceLoaded) {
    return <main className="auth-screen"><p className="auth-loading">Loading your saved workspace...</p></main>
  }

  return (
    <div className={`app-shell ${hasTopbarMenuOpen ? 'has-topbar-menu' : ''}`}>
      {sidebarOpen && <button className="sidebar-overlay" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <button className="brand" onClick={() => navigate('Overview')} aria-label="Vighnaharta Boys home">
          <span className="brand-mark"><Crown size={21} strokeWidth={2.3} /></span>
          <span className="brand-copy"><strong>vighnaharta</strong><small>BOYS PG</small></span>
        </button>
        <button className="mobile-sidebar-close icon-button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={20} /></button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <div className="nav-group"><span className="nav-label">Workspace</span>{NAV_ITEMS.map(item => {
            const Icon = item.icon
            return <button key={item.page} className={`nav-item ${page === item.page ? 'is-active' : ''}`} onClick={() => navigate(item.page)}><Icon size={19} /><span>{item.page}</span>{item.page === 'Inquiries' && newInquiries.length > 0 && <span className="nav-badge">{newInquiries.length}</span>}</button>
          })}</div>
        </nav>

        <div className="sidebar-bottom">
          <div className="workspace-status" title="Connected to Supabase cloud database."><span className="status-pulse" /><div><strong>{supabaseSynced ? 'Supabase connected' : 'Workspace saved'}</strong><small>{supabaseSynced ? 'Live cloud database synced' : 'Saved locally in this browser'}</small></div></div>
          <button className={`nav-item ${page === 'Settings' ? 'is-active' : ''}`} onClick={() => navigate('Settings')}><Settings size={19} /><span>Settings</span></button>
          <button className="sidebar-profile" onClick={() => navigate('Settings')}><Avatar name={currentAccount.name} /><span><strong>{currentAccount.name}</strong><small>{currentAccount.roleLabel}</small></span><ChevronDown size={15} /></button>
          <button type="button" className="nav-item sidebar-logout" onClick={onLogout}><LogOut size={18} /><span>Sign out</span></button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar" ref={topbarRef}>
          <button className="mobile-menu-button icon-button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="breadcrumb"><span>Vighnaharta Boys</span><i>/</i><strong>{page}</strong></div>

          <nav className="pill-dock" aria-label="Quick navigation">
            <button type="button" className={`pill-dock-btn ${page === 'Overview' ? 'is-active' : ''}`} onClick={() => navigate('Overview')} aria-label="Dashboard overview" title="Overview"><Home size={17} /></button>
            <button type="button" className={`pill-dock-btn ${query ? 'is-active' : ''}`} onClick={() => searchInputRef.current?.focus()} aria-label="Quick search" title="Search (⌘K)"><Search size={17} /></button>
            <button type="button" className={`pill-dock-btn ${page === 'Expenses' ? 'is-active' : ''}`} onClick={() => navigate('Expenses')} aria-label="Expenses" title="Expenses"><ReceiptIndianRupee size={17} /></button>
            <button type="button" className={`pill-dock-btn ${page === 'Inquiries' ? 'is-active' : ''}`} onClick={() => navigate('Inquiries')} aria-label="Inquiries" title="Inquiries"><MessageSquareText size={17} /></button>
            <button type="button" className={`pill-dock-btn ${page === 'Settings' ? 'is-active' : ''}`} onClick={() => navigate('Settings')} aria-label="Settings" title="Settings"><Settings size={17} /></button>
          </nav>

          <div className="topbar-actions">
            <div className="global-search" data-dropdown>
              <Search size={17} />
              <input ref={searchInputRef} value={search} onChange={event => setSearch(event.target.value)} onFocus={() => { setNotificationsOpen(false); setProfileOpen(false) }} placeholder="Search tenants, rooms, expenses..." aria-label="Search tenants, rooms, expenses, and inquiries" />
              <kbd>⌘ K</kbd>
              {query && <div className="search-results">
                {!residentResults.length && !roomResults.length && !inquiryResults.length && !expenseResults.length && <div className="search-empty">No matches for “{search}”</div>}
                {residentResults.length > 0 && <div className="search-group"><span>Tenants</span>{residentResults.map(resident => <button key={resident.id} onClick={() => openResident(resident.id)}><Avatar name={resident.name} size="sm" /><span><strong>{resident.name}</strong><small>{resident.property} · {getResidentRoomLabel(resident)}</small></span></button>)}</div>}
                {roomResults.length > 0 && <div className="search-group"><span>Rooms</span>{roomResults.map(room => <button key={room.id} onClick={() => { navigate(room.flat ? 'Flats' : 'Rooms'); openRoom(room.id) }}><span className="search-result-icon"><BedDouble size={16} /></span><span><strong>{room.flat ? `Flat ${room.flat} · ${room.roomType}` : `Room ${room.number}`}</strong><small>{room.property}</small></span></button>)}</div>}
                {expenseResults.length > 0 && <div className="search-group"><span>Expenses</span>{expenseResults.map(expense => <button key={expense.id} onClick={() => { navigate('Expenses'); setModal({ type: 'edit-expense', expenseId: expense.id }); setSearch('') }}><span className="search-result-icon"><ReceiptIndianRupee size={16} /></span><span><strong>{expense.title}</strong><small>{expense.category} · {formatCurrency(expense.amount)}</small></span></button>)}</div>}
                {inquiryResults.length > 0 && <div className="search-group"><span>Inquiries</span>{inquiryResults.map(inquiry => <button key={inquiry.id} onClick={() => { navigate('Inquiries'); openInquiry(inquiry.id) }}><span className="search-result-icon"><MessageSquareText size={16} /></span><span><strong>{inquiry.name}</strong><small>{inquiry.phone} · {inquiry.status}</small></span></button>)}</div>}
              </div>}
            </div>

            <div className="topbar-property-select-wrap">
              <GlassSelect
                value={selectedProperty}
                options={['All properties', ...PROPERTIES.map(property => property.name)]}
                onChange={setSelectedProperty}
                icon={<Building2 size={15} />}
                variant="topbar"
                ariaLabel="Select property"
              />
            </div>

            <div className="notification-wrap" data-dropdown>
              <button className={`icon-button notification-button ${notificationsOpen ? 'is-active' : ''}`} onClick={() => { setNotificationsOpen(value => !value); setProfileOpen(false); setSearch('') }} aria-label="Open notifications"><Bell size={19} />{newInquiries.length + pendingResidents.length > 0 && <span />}</button>
              {notificationsOpen && <div className="topbar-dropdown notifications-dropdown"><div className="dropdown-heading"><strong>Notifications</strong><span>{newInquiries.length + pendingResidents.length} new</span></div>
                {newInquiries.slice(0, 2).map(inquiry => <button className="notification-item" key={inquiry.id} onClick={() => { navigate('Inquiries'); openInquiry(inquiry.id) }}><span className="notification-icon notification-sage"><MessageSquareText size={17} /></span><span><strong>New inquiry from {inquiry.name}</strong><small>{inquiry.property} · {formatDate(inquiry.createdAt, true)}</small></span></button>)}
                {pendingResidents.slice(0, 2).map(resident => <button className="notification-item" key={resident.id} onClick={() => { navigate('Payments'); openEditResident(resident.id) }}><span className="notification-icon notification-amber"><Clock3 size={17} /></span><span><strong>Rent due from {resident.name}</strong><small>{formatCurrency(resident.rent)} · {getResidentRoomLabel(resident)}</small></span></button>)}
                <button className="dropdown-footer" onClick={() => navigate('Inquiries')}>View all updates <ChevronDown size={14} /></button>
              </div>}
            </div>

            <div className="profile-wrap" data-dropdown>
              <button className="topbar-profile" onClick={() => { setProfileOpen(value => !value); setNotificationsOpen(false); setSearch('') }} aria-label="Open profile menu"><Avatar name={currentAccount.name} size="sm" /><span>{currentAccount.roleLabel}</span><ChevronDown size={14} /></button>
              {profileOpen && <div className="topbar-dropdown profile-dropdown"><div className="profile-dropdown-heading"><Avatar name={currentAccount.name} /><span><strong>{currentAccount.name}</strong><small>{currentAccount.roleLabel} · @{currentAccount.username}</small></span></div>{currentAccount.role === 'main_admin' && <button onClick={() => navigate('Settings')}><Users size={16} /> Admin profile &amp; add subadmin</button>}<button onClick={() => setModal({ type: 'preferences' })}><Settings size={16} /> Workspace preferences</button><button onClick={() => navigate('Settings')}><CircleHelp size={16} /> Help &amp; settings</button><div className="profile-dropdown-divider" /><button className="logout-action-btn" onClick={onLogout}><LogOut size={16} /> Sign out</button></div>}
            </div>
          </div>
        </header>

        {hasTopbarMenuOpen && (
          <div
            className="topbar-option-blur"
            aria-hidden="true"
            onMouseDown={() => {
              setNotificationsOpen(false)
              setProfileOpen(false)
              setSearch('')
            }}
          />
        )}

        <main className="main-content">{renderPage()}</main>
        <footer className="app-footer"><span>© 2026 Vighnaharta Boys</span><span className="creator-credit">Created by Harshal Joshi</span></footer>
      </div>

      {renderModal()}
      {toast && <div className="toast" role="status"><CheckCircle2 size={19} /><span>{toast}</span><button onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={15} /></button></div>}
    </div>
  )
}
