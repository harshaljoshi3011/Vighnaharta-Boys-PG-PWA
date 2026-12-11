import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { ArrowUpRight, Check, Inbox, X } from 'lucide-react'

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const initials = name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()
  const tone = Array.from(name).reduce((total, letter) => total + letter.charCodeAt(0), 0) % 6
  return <span className={`avatar avatar-${size} avatar-tone-${tone}`} aria-hidden="true">{initials}</span>
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge status-${status.toLowerCase().replaceAll(' ', '-')}`}><span />{status}</span>
}

export function Modal({
  title,
  description,
  onClose,
  children,
  size = 'md',
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  size?: 'sm' | 'md' | 'lg'
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  return (
    <div className="modal-backdrop is-visible" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header className="modal-header">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <span className="page-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  )
}

export function StatCard({
  label,
  value,
  icon,
  tone,
  trend,
  note,
}: {
  label: string
  value: string
  icon: ReactNode
  tone: string
  trend?: string
  note?: string
}) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-icon-${tone}`}>{icon}</div>
      <div className="stat-content">
        <span className="stat-label">{label}</span>
        <strong>{value}</strong>
        <div className="stat-foot">
          {trend && <span className="stat-trend"><ArrowUpRight size={13} />{trend}</span>}
          {note && <span>{note}</span>}
        </div>
      </div>
    </article>
  )
}

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="section-header">
      <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {action}
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Inbox size={24} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button type="button" className={`toggle ${checked ? 'is-on' : ''}`} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}>
      <span>{checked && <Check size={11} strokeWidth={3} />}</span>
    </button>
  )
}

export function ProgressBar({ value, tone = 'sage' }: { value: number; tone?: string }) {
  return (
    <div className={`progress-track progress-${tone}`}>
      <span style={{ '--progress': `${Math.min(100, Math.max(0, value))}%` } as CSSProperties} />
    </div>
  )
}
