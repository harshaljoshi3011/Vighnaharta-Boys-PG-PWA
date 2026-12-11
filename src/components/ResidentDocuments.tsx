import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Camera, Download, Eye, FileText, IdCard, LoaderCircle, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { formatDate, type ResidentDocument, type ResidentDocumentType } from '../data'
import { MAX_DOCUMENT_SIZE, RESIDENT_DOCUMENT_TYPES, deleteResidentDocument, listResidentDocuments, saveResidentDocument } from '../residentDocuments'

const formatFileSize = (bytes: number) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

export function ResidentDocuments({ residentId }: { residentId: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [documents, setDocuments] = useState<ResidentDocument[]>([])
  const [documentType, setDocumentType] = useState<ResidentDocumentType>('Aadhaar card')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const documentUrls = useMemo(() => new Map(documents.map(document => [document.id, URL.createObjectURL(document.data)])), [documents])

  useEffect(() => {
    let active = true
    listResidentDocuments(residentId)
      .then(items => {
        if (active) setDocuments(items)
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Documents could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [residentId])

  useEffect(() => () => {
    documentUrls.forEach(url => URL.revokeObjectURL(url))
  }, [documentUrls])

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const saved = await saveResidentDocument(residentId, documentType, file)
      setDocuments(current => [saved, ...current])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The document could not be uploaded.')
    } finally {
      setUploading(false)
    }
  }

  const remove = async (document: ResidentDocument) => {
    if (!window.confirm(`Delete ${document.name} from this tenant's documents?`)) return
    setError('')
    setDeletingId(document.id)
    try {
      await deleteResidentDocument(document.id)
      setDocuments(current => current.filter(item => item.id !== document.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The document could not be deleted.')
    } finally {
      setDeletingId(null)
    }
  }

  const hasAadhaar = documents.some(doc => doc.type === 'Aadhaar card')
  const hasPassportPhoto = documents.some(doc => doc.type === 'Passport size photo')

  return (
    <section className="tenant-documents" aria-labelledby={`documents-${residentId}`}>
      <div className="document-section-heading">
        <div><h3 id={`documents-${residentId}`}>Documents</h3><p>Upload and manage this tenant’s Aadhaar card and passport size photo.</p></div>
        <span className="document-private"><ShieldCheck size={14} /> Private · this browser</span>
      </div>
      <div className="kyc-status-pills" style={{ marginBottom: 12 }}>
        <span className={`kyc-pill ${hasAadhaar ? 'is-complete' : ''}`}><IdCard size={13} /> Aadhaar Card: {hasAadhaar ? 'Uploaded' : 'Pending'}</span>
        <span className={`kyc-pill ${hasPassportPhoto ? 'is-complete' : ''}`}><Camera size={13} /> Passport Size Photo: {hasPassportPhoto ? 'Uploaded' : 'Pending'}</span>
      </div>
      {error && <div className="document-error" role="alert">{error}</div>}
      <div className="document-upload-panel">
        <div className="form-field"><span>Document type</span>
          <select className="form-control" value={documentType} onChange={event => setDocumentType(event.target.value as ResidentDocumentType)} disabled={uploading}>
            {RESIDENT_DOCUMENT_TYPES.map(type => <option key={type}>{type}</option>)}
          </select>
          {(documentType === 'Aadhaar card' || documentType === 'Passport size photo') && (
            <button type="button" className="text-button document-aadhaar-upload" onClick={() => inputRef.current?.click()} disabled={uploading}>
              <Upload size={13} /> Upload {documentType.toLowerCase()}
            </button>
          )}
        </div>
        <label className={`document-upload-button ${uploading ? 'is-uploading' : ''}`}>
          {uploading ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}
          <span>{uploading ? 'Uploading...' : 'Choose file to upload'}</span>
          <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={upload} disabled={uploading} aria-label="Upload resident document" />
        </label>
        <small>JPG, PNG, or PDF · maximum {Math.round(MAX_DOCUMENT_SIZE / (1024 * 1024))} MB. Files stay on this device.</small>
      </div>
      {loading ? <div className="document-loading"><LoaderCircle size={16} className="spin" /> Loading documents...</div> : documents.length ? (
        <div className="document-list">
          {documents.map(document => (
            <article className="document-row" key={document.id}>
              <span className="document-file-icon">{document.type === 'Passport size photo' ? <Camera size={18} /> : <FileText size={18} />}</span>
              <div className="document-copy"><strong title={document.name}>{document.name}</strong><span>{document.type} · {formatFileSize(document.size)} · {formatDate(document.uploadedAt.slice(0, 10))}</span></div>
              <div className="document-actions">
                <a href={documentUrls.get(document.id)} target="_blank" rel="noreferrer" aria-label={`View ${document.name}`}><Eye size={15} /> View</a>
                <a href={documentUrls.get(document.id)} download={document.name} aria-label={`Download ${document.name}`}><Download size={15} /> Download</a>
                <button type="button" onClick={() => remove(document)} disabled={deletingId === document.id} aria-label={`Delete ${document.name}`} title="Delete document">{deletingId === document.id ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}</button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="document-empty"><FileText size={18} /><span>No documents uploaded yet. Add the tenant’s Aadhaar card when available.</span></div>}
    </section>
  )
}
