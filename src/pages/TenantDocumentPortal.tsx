import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { ArrowLeft, Camera, CheckCircle2, Crown, Download, Eye, FileText, IdCard, LoaderCircle, Send, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { formatDate, getWhatsAppUrl, type ResidentDocument } from '../data'
import { MAX_DOCUMENT_SIZE, deleteResidentDocument, listResidentDocuments, saveResidentDocument } from '../residentDocuments'

interface TenantDocumentPortalProps {
  residentId: string
  residentName: string
  roomLabel: string
  ownerPhone: string
  onExitPortal: () => void
}

const formatFileSize = (bytes: number) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

export default function TenantDocumentPortal({
  residentId,
  residentName,
  roomLabel,
  ownerPhone,
  onExitPortal,
}: TenantDocumentPortalProps) {
  const [documents, setDocuments] = useState<ResidentDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [uploadingType, setUploadingType] = useState<'Aadhaar card' | 'Passport size photo' | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [successNote, setSuccessNote] = useState('')

  const documentUrls = useMemo(
    () => new Map(documents.map(doc => [doc.id, URL.createObjectURL(doc.data)])),
    [documents],
  )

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

  const aadhaarDocs = documents.filter(doc => doc.type === 'Aadhaar card')
  const passportPhotoDocs = documents.filter(doc => doc.type === 'Passport size photo')
  const latestPhotoDoc = passportPhotoDocs[0]

  const uploadDoc = async (type: 'Aadhaar card' | 'Passport size photo', event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (type === 'Passport size photo' && file.type === 'application/pdf') {
      setError('Passport size photo must be a JPG or PNG image.')
      return
    }
    setError('')
    setSuccessNote('')
    setUploadingType(type)
    try {
      const saved = await saveResidentDocument(residentId, type, file)
      setDocuments(current => [saved, ...current])
      setSuccessNote(`${type} uploaded successfully!`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The document could not be uploaded.')
    } finally {
      setUploadingType(null)
    }
  }

  const removeDoc = async (doc: ResidentDocument) => {
    if (!window.confirm(`Remove ${doc.name}?`)) return
    setError('')
    setDeletingId(doc.id)
    try {
      await deleteResidentDocument(doc.id)
      setDocuments(current => current.filter(item => item.id !== doc.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The document could not be deleted.')
    } finally {
      setDeletingId(null)
    }
  }

  const ownerConfirmMessage = [
    `Hello, I am ${residentName || 'a new tenant'} (${roomLabel || 'PG Resident'}).`,
    `I have uploaded my KYC documents (${aadhaarDocs.length ? 'Aadhaar Card ✓' : 'Aadhaar Card pending'}, ${passportPhotoDocs.length ? 'Passport Size Photo ✓' : 'Passport Photo pending'}) for ID ${residentId}.`,
    'Please let me know if you also need them attached directly here.',
  ].join('\n')

  return (
    <main className="portal-shell">
      <section className="panel portal-card">
        <div className="portal-header">
          <span className="brand-mark"><Crown size={21} strokeWidth={2.3} /></span>
          <div>
            <span className="page-eyebrow">Vighnaharta Boys PG · KYC Portal</span>
            <h1>Upload your documents</h1>
            <p>Submit your Aadhaar card and passport size photo to complete tenant onboarding.</p>
          </div>
        </div>

        <div className="portal-tenant-banner">
          <div>
            <strong>{residentName || 'New Tenant'}</strong>
            <span>{roomLabel || 'Vighnaharta Boys PG'} · ID {residentId}</span>
          </div>
          <span className="document-private"><ShieldCheck size={14} /> Max {Math.round(MAX_DOCUMENT_SIZE / (1024 * 1024))} MB per file</span>
        </div>

        <div className="kyc-status-pills">
          <span className={`kyc-pill ${aadhaarDocs.length ? 'is-complete' : ''}`}>
            <IdCard size={14} /> Aadhaar Card: {aadhaarDocs.length ? 'Uploaded' : 'Required'}
          </span>
          <span className={`kyc-pill ${passportPhotoDocs.length ? 'is-complete' : ''}`}>
            <Camera size={14} /> Passport Size Photo: {passportPhotoDocs.length ? 'Uploaded' : 'Required'}
          </span>
        </div>

        {error && <div className="document-error" role="alert">{error}</div>}
        {successNote && (
          <div className="payment-confirm" style={{ marginBottom: 14 }}>
            <CheckCircle2 size={18} />
            <div><strong>{successNote}</strong><span>Saved securely to tenant KYC records.</span></div>
          </div>
        )}

        <div className="portal-upload-grid">
          <div className={`portal-upload-card ${aadhaarDocs.length ? 'is-done' : ''}`}>
            <div className="portal-upload-icon"><IdCard size={22} /></div>
            <strong>1. Aadhaar Card</strong>
            <p>Upload clear front &amp; back photo or PDF (JPG, PNG, PDF).</p>
            <label className={`document-upload-button ${uploadingType === 'Aadhaar card' ? 'is-uploading' : ''}`}>
              {uploadingType === 'Aadhaar card' ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}
              <span>{uploadingType === 'Aadhaar card' ? 'Uploading...' : aadhaarDocs.length ? 'Upload Another Page' : 'Choose Aadhaar File'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                disabled={uploadingType !== null}
                onChange={event => { void uploadDoc('Aadhaar card', event) }}
                aria-label="Upload Aadhaar card"
              />
            </label>
          </div>

          <div className={`portal-upload-card ${passportPhotoDocs.length ? 'is-done' : ''}`}>
            {latestPhotoDoc && documentUrls.get(latestPhotoDoc.id) ? (
              <div className="portal-photo-preview">
                <img src={documentUrls.get(latestPhotoDoc.id)} alt="Passport size preview" />
              </div>
            ) : (
              <div className="portal-upload-icon portal-upload-icon-purple"><Camera size={22} /></div>
            )}
            <strong>2. Passport Size Photo</strong>
            <p>Upload a clear recent passport-size face photo (JPG or PNG).</p>
            <label className={`document-upload-button ${uploadingType === 'Passport size photo' ? 'is-uploading' : ''}`}>
              {uploadingType === 'Passport size photo' ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}
              <span>{uploadingType === 'Passport size photo' ? 'Uploading...' : passportPhotoDocs.length ? 'Replace Photo' : 'Choose Passport Photo'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                disabled={uploadingType !== null}
                onChange={event => { void uploadDoc('Passport size photo', event) }}
                aria-label="Upload passport size photo"
              />
            </label>
          </div>
        </div>

        {loading ? (
          <div className="document-loading"><LoaderCircle size={16} className="spin" /> Loading uploaded documents...</div>
        ) : documents.length > 0 && (
          <div className="document-list">
            {documents.map(doc => (
              <article className="document-row" key={doc.id}>
                <span className="document-file-icon">
                  {doc.type === 'Passport size photo' ? <Camera size={18} /> : <FileText size={18} />}
                </span>
                <div className="document-copy">
                  <strong title={doc.name}>{doc.name}</strong>
                  <span>{doc.type} · {formatFileSize(doc.size)} · {formatDate(doc.uploadedAt.slice(0, 10))}</span>
                </div>
                <div className="document-actions">
                  <a href={documentUrls.get(doc.id)} target="_blank" rel="noreferrer"><Eye size={14} /> View</a>
                  <a href={documentUrls.get(doc.id)} download={doc.name}><Download size={14} /> Save</a>
                  <button type="button" onClick={() => { void removeDoc(doc) }} disabled={deletingId === doc.id} aria-label={`Delete ${doc.name}`}>
                    {deletingId === doc.id ? <LoaderCircle size={14} className="spin" /> : <Trash2 size={14} />}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="portal-footer-actions">
          <button type="button" className="button button-secondary" onClick={onExitPortal}>
            <ArrowLeft size={15} /> Back to Dashboard
          </button>
          {ownerPhone && (
            <a className="button button-whatsapp" href={getWhatsAppUrl(ownerPhone, ownerConfirmMessage)} target="_blank" rel="noreferrer">
              <Send size={15} /> Notify PG Owner on WhatsApp
            </a>
          )}
        </div>
      </section>
    </main>
  )
}
