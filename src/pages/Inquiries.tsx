import { useState } from 'react'
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock3, Mail, MessageCircle, MessageSquareText, Pencil, Phone, Plus, Search, Trash2, UsersRound } from 'lucide-react'
import { formatDate, getWhatsAppUrl, type Inquiry, type InquiryStatus, type PropertyName } from '../data'
import { Avatar, EmptyState, GlassSelect, PageHeader, StatCard } from '../components/ui'

interface InquiriesProps {
  inquiries: Inquiry[]
  selectedProperty: 'All properties' | PropertyName
  onAdd: () => void
  onEdit: (inquiryId: string) => void
  onDelete: (inquiryId: string) => void
  onStatusChange: (inquiryId: string, status: InquiryStatus) => void
}

export default function Inquiries({ inquiries, selectedProperty, onAdd, onEdit, onDelete, onStatusChange }: InquiriesProps) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'All' | InquiryStatus>('All')
  const scoped = inquiries.filter(inquiry => selectedProperty === 'All properties' || inquiry.property === selectedProperty)
  const filtered = scoped.filter(inquiry => {
    const query = search.toLowerCase().trim()
    return (status === 'All' || inquiry.status === status) && (!query || [inquiry.name, inquiry.phone, inquiry.email, inquiry.property, inquiry.preferredRoom, inquiry.id].some(value => value.toLowerCase().includes(query)))
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
  const followUps = scoped.filter(inquiry => !['Converted', 'Closed'].includes(inquiry.status) && inquiry.followUpDate <= new Date().toISOString().slice(0, 10)).length

  return (
    <>
      <PageHeader eyebrow="Admin admissions desk" title="Inquiries" description="Track new leads, schedule visits, and keep every follow-up in one place.">
        <button className="button button-primary" onClick={onAdd}><Plus size={17} /> Add inquiry</button>
      </PageHeader>

      <div className="stats-grid stats-grid-four">
        <StatCard label="Total inquiries" value={String(scoped.length)} icon={<MessageSquareText size={21} />} tone="sage" note={selectedProperty === 'All properties' ? 'All properties' : selectedProperty} />
        <StatCard label="New leads" value={String(scoped.filter(inquiry => inquiry.status === 'New').length)} icon={<UsersRound size={21} />} tone="blue" note="Awaiting first contact" />
        <StatCard label="Follow-ups due" value={String(followUps)} icon={<Clock3 size={21} />} tone="amber" note="Needs attention" />
        <StatCard label="Converted" value={String(scoped.filter(inquiry => inquiry.status === 'Converted').length)} icon={<CheckCircle2 size={21} />} tone="lavender" note="Admissions completed" />
      </div>

      <section className="panel list-panel inquiries-panel">
        <div className="list-toolbar">
          <div><h2 className="panel-title">Inquiry inbox</h2><p className="panel-subtitle">{filtered.length} {filtered.length === 1 ? 'inquiry' : 'inquiries'} in this view</p></div>
          <div className="filter-row">
            <label className="search-field"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search inquiries..." aria-label="Search inquiries" />{search && <button onClick={() => setSearch('')} aria-label="Clear search">×</button>}</label>
            <GlassSelect
              value={status}
              options={[
                { value: 'All', label: 'All status' },
                { value: 'New', label: 'New' },
                { value: 'Contacted', label: 'Contacted' },
                { value: 'Visit Scheduled', label: 'Visit Scheduled' },
                { value: 'Converted', label: 'Converted' },
                { value: 'Closed', label: 'Closed' },
              ]}
              onChange={setStatus}
              ariaLabel="Filter inquiries by status"
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table inquiries-table">
            <thead><tr><th>Lead</th><th>Contact</th><th>Property & preference</th><th>Follow-up</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {filtered.map(inquiry => <tr key={inquiry.id}>
                <td><button className="person-cell" onClick={() => onEdit(inquiry.id)}><Avatar name={inquiry.name} size="sm" /><span><strong>{inquiry.name}</strong><small>{inquiry.id}</small></span></button></td>
                <td><div className="two-line-cell"><a href={`tel:${inquiry.phone.replaceAll(' ', '')}`}><Phone size={12} /> {inquiry.phone}</a>{inquiry.email && <a href={`mailto:${inquiry.email}`}><Mail size={12} /> {inquiry.email}</a>}</div></td>
                <td><div className="two-line-cell"><strong>{inquiry.property}</strong><small>{inquiry.preferredRoom || 'No room preference'}</small></div></td>
                <td><div className="two-line-cell"><span className="payment-method"><CalendarDays size={14} />{formatDate(inquiry.followUpDate)}</span><small>Added {formatDate(inquiry.createdAt, true)}</small></div></td>
                <td><select className={`inquiry-status-select status-${inquiry.status.toLowerCase().replaceAll(' ', '-')}`} value={inquiry.status} onChange={event => onStatusChange(inquiry.id, event.target.value as InquiryStatus)} aria-label={`Update status for ${inquiry.name}`}>{['New', 'Contacted', 'Visit Scheduled', 'Converted', 'Closed'].map(item => <option key={item}>{item}</option>)}</select></td>
                <td><div className="row-actions"><a className="icon-button whatsapp-icon" href={getWhatsAppUrl(inquiry.phone, `Hello ${inquiry.name.split(' ')[0]}, this is Vighnaharta Boys. I’m following up on your room inquiry.`)} target="_blank" rel="noreferrer" aria-label={`Contact ${inquiry.name} on WhatsApp`} title="Contact on WhatsApp"><MessageCircle size={17} /></a><button className="icon-button" onClick={() => onEdit(inquiry.id)} aria-label={`Edit inquiry from ${inquiry.name}`} title="Edit inquiry"><Pencil size={16} /></button><button className="icon-button delete-button" onClick={() => onDelete(inquiry.id)} aria-label={`Delete inquiry from ${inquiry.name}`} title="Delete inquiry"><Trash2 size={16} /></button></div></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {!filtered.length && <EmptyState title={scoped.length ? 'No inquiries found' : 'No inquiries yet'} description={scoped.length ? 'Try another search or status filter.' : 'Add your first admission inquiry to start tracking follow-ups.'} action={<button className="button button-primary" onClick={onAdd}><Plus size={16} /> Add inquiry</button>} />}
        <footer className="table-footer"><span>Showing {filtered.length} inquiries</span><button className="text-button" onClick={onAdd}>New admission inquiry <ArrowUpRight size={14} /></button></footer>
      </section>
    </>
  )
}
