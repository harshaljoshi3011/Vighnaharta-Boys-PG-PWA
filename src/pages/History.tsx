import { useState } from 'react'
import { DoorOpen, Home, ReceiptIndianRupee, Users } from 'lucide-react'
import { type DeletedRecord, type DeletedRecordCategory } from '../data'
import { EmptyState, PageHeader } from '../components/ui'

type HistoryFilter = 'All' | DeletedRecordCategory

const CATEGORY_ICONS = {
  Room: DoorOpen,
  Flat: Home,
  Tenant: Users,
  Expense: ReceiptIndianRupee,
}

export default function History({ records }: { records: DeletedRecord[] }) {
  const [filter, setFilter] = useState<HistoryFilter>('All')
  const filteredRecords = records
    .filter(record => filter === 'All' || record.category === filter)
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
  const categories: HistoryFilter[] = ['All', 'Room', 'Flat', 'Tenant', 'Expense']
  const countFor = (category: HistoryFilter) => category === 'All'
    ? records.length
    : records.filter(record => record.category === category).length

  return (
    <>
      <PageHeader eyebrow="Workspace activity" title="Deleted history" description="Review deleted rooms, flats, and tenant records." />
      <section className="panel list-panel">
        <div className="list-toolbar">
          <div><h2 className="panel-title">Deleted records</h2><p className="panel-subtitle">{filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}</p></div>
          <div className="tab-list" role="tablist" aria-label="Filter deleted records">
            {categories.map(category => <button key={category} type="button" role="tab" aria-selected={filter === category} className={filter === category ? 'is-active' : ''} onClick={() => setFilter(category)}>{category === 'All' ? 'All deleted' : `${category}s`}<span>{countFor(category)}</span></button>)}
          </div>
        </div>
        {filteredRecords.length ? <div className="history-record-list">
          {filteredRecords.map(record => {
            const Icon = CATEGORY_ICONS[record.category]
            return <article className="history-record" key={record.id}>
              <span className="history-record-icon"><Icon size={18} /></span>
              <div className="history-record-copy">
                <strong>{record.category}: {record.name}</strong>
                <small>{record.property} · {record.summary}</small>
              </div>
              <time dateTime={record.deletedAt}>{new Date(record.deletedAt).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
            </article>
          })}
        </div> : <EmptyState title={filter === 'All' ? 'No deleted records yet' : `No deleted ${filter.toLowerCase()}s`} description="Confirmed deletions will appear here, grouped by record type." />}
      </section>
    </>
  )
}
