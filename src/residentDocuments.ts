import type { ResidentDocument, ResidentDocumentType } from './data'

const DATABASE_NAME = 'vighnaharta-boys-documents'
const DATABASE_VERSION = 1
const STORE_NAME = 'resident-documents'
export const MAX_DOCUMENT_SIZE = 3 * 1024 * 1024
export const RESIDENT_DOCUMENT_TYPES: ResidentDocumentType[] = ['Aadhaar card', 'Passport size photo', 'Photo ID', 'Address proof', 'Other']

let databasePromise: Promise<IDBDatabase> | undefined

const openDatabase = () => {
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' })
          store.createIndex('residentId', 'residentId', { unique: false })
        }
      }
      request.onsuccess = () => {
        const database = request.result
        database.onversionchange = () => {
          database.close()
          databasePromise = undefined
        }
        resolve(database)
      }
      request.onerror = () => {
        databasePromise = undefined
        reject(request.error ?? new Error('Document storage could not be opened.'))
      }
    })
  }
  return databasePromise
}

const resolveMimeType = (file: File) => {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (file.type === 'application/pdf' || extension === 'pdf') return 'application/pdf'
  if (file.type === 'image/jpeg' || extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  if (file.type === 'image/png' || extension === 'png') return 'image/png'
  throw new Error('Choose a JPG, PNG, or PDF file.')
}

export const listResidentDocuments = async (residentId: string) => {
  const database = await openDatabase()
  return new Promise<ResidentDocument[]>((resolve, reject) => {
    const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).index('residentId').getAll(IDBKeyRange.only(residentId))
    request.onsuccess = () => resolve((request.result as ResidentDocument[]).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)))
    request.onerror = () => reject(request.error ?? new Error('Documents could not be loaded.'))
  })
}

export const saveResidentDocument = async (residentId: string, type: ResidentDocumentType, file: File) => {
  const mimeType = resolveMimeType(file)
  if (!file.size) throw new Error('The selected file is empty.')
  if (file.size > MAX_DOCUMENT_SIZE) throw new Error('The file is larger than 3 MB. Choose a smaller file.')

  const data = new Blob([await file.arrayBuffer()], { type: mimeType })
  const record: ResidentDocument = {
    id: crypto.randomUUID(),
    residentId,
    type,
    name: file.name.trim(),
    mimeType,
    size: file.size,
    uploadedAt: new Date().toISOString(),
    data,
  }
  const database = await openDatabase()
  return new Promise<ResidentDocument>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(record)
    transaction.oncomplete = () => resolve(record)
    transaction.onerror = () => reject(transaction.error ?? new Error('The document could not be saved.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('The document upload was cancelled.'))
  })
}

export const deleteResidentDocument = async (documentId: string) => {
  const database = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).delete(documentId)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('The document could not be deleted.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('The document deletion was cancelled.'))
  })
}

export const deleteResidentDocuments = async (residentId: string) => {
  const database = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.index('residentId').openKeyCursor(IDBKeyRange.only(residentId))
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      store.delete(cursor.primaryKey)
      cursor.continue()
    }
    request.onerror = () => reject(request.error ?? new Error('Resident documents could not be deleted.'))
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Resident documents could not be deleted.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Resident document deletion was cancelled.'))
  })
}
