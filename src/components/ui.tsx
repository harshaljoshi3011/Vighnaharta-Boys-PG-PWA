import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, Check, ChevronDown, Inbox, X } from 'lucide-react'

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

export interface GlassSelectOption<T extends string = string> {
  value: T
  label: string
  hint?: string
}

export function GlassSelect<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  icon,
  variant = 'filter',
  className = '',
  id,
}: {
  value: T
  options: (GlassSelectOption<T> | T)[]
  onChange: (value: T) => void
  ariaLabel?: string
  icon?: ReactNode
  variant?: 'filter' | 'topbar' | 'form' | 'status'
  className?: string
  id?: string
}) {
  const [open, setOpen] = useState(false)
  const [draggingOption, setDraggingOption] = useState<T | null>(null)
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listId = useId()

  const normalized: GlassSelectOption<T>[] = options.map(item =>
    typeof item === 'string' ? { value: item, label: item } : item,
  )
  const currentOption = normalized.find(item => item.value === value) ?? normalized[0]

  useEffect(() => {
    if (!open) return
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.max(rect.width, 196)
      const viewportW = window.innerWidth
      const viewportH = window.innerHeight
      const estimatedHeight = Math.min(normalized.length * 44 + 20, 300)
      const openUpward = rect.bottom + estimatedHeight > viewportH - 16 && rect.top > estimatedHeight + 16
      const clampedLeft = Math.max(12, Math.min(rect.left, viewportW - width - 12))
      setMenuStyle({
        position: 'fixed',
        left: clampedLeft,
        minWidth: width,
        maxWidth: Math.min(340, viewportW - 24),
        ...(openUpward
          ? { bottom: viewportH - rect.top + 8 }
          : { top: rect.bottom + 8 }),
      })
    }

    updatePosition()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const handleResize = () => updatePosition()
    const handlePointerUp = () => setDraggingOption(null)

    window.addEventListener('keydown', handleKey)
    window.addEventListener('resize', handleResize)
    window.addEventListener('scroll', handleResize, true)
    window.addEventListener('pointerup', handlePointerUp)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('scroll', handleResize, true)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [normalized.length, open])

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`glass-select-trigger glass-select-${variant} ${open ? 'is-open' : ''} ${className}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen(current => !current)}
      >
        {icon && <span className="glass-select-icon">{icon}</span>}
        <span className="glass-select-value">{currentOption?.label ?? value}</span>
        <ChevronDown size={14} className="glass-select-chevron" />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <>
          <div
            className="option-blur-backdrop"
            aria-hidden="true"
            onMouseDown={event => {
              event.preventDefault()
              setOpen(false)
            }}
          />
          <div
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            className={`glass-select-menu ${draggingOption !== null ? 'is-dragging-option' : ''}`}
            style={menuStyle}
          >
            {normalized.map(option => {
              const selected = option.value === value
              const isDragged = draggingOption === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`glass-select-option ${selected ? 'is-selected' : ''} ${isDragged ? 'is-drag-focused' : ''}`}
                  onPointerDown={() => setDraggingOption(option.value)}
                  onPointerEnter={() => {
                    if (draggingOption !== null) setDraggingOption(option.value)
                  }}
                  onClick={() => {
                    onChange(option.value)
                    setDraggingOption(null)
                    setOpen(false)
                  }}
                >
                  <span className="glass-select-option-copy">
                    <strong>{option.label}</strong>
                    {option.hint && <small>{option.hint}</small>}
                  </span>
                  {selected && <Check size={14} className="glass-select-check" />}
                </button>
              )
            })}
          </div>
        </>,
        document.body,
      )}
    </>
  )
}
