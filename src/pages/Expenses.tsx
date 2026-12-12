import { useState, type FormEvent } from 'react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarDays, Plus } from 'lucide-react'
import { EXPENSE_CATEGORIES, PROPERTIES, formatCurrency, getMonthLabelFromDate, type Expense, type ExpenseCategory, type PropertyName } from '../data'
import { GlassSelect, PageHeader } from '../components/ui'

interface ExpensesProps {
  expenses: Expense[]
  selectedProperty: 'All properties' | PropertyName
  onAddExpense: (expense: Expense) => void
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const todayDate = () => new Date().toISOString().slice(0, 10)

export default function Expenses({ expenses, selectedProperty, onAddExpense }: ExpensesProps) {
  const [currentYear] = useState(() => new Date().getFullYear())
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('Electricity')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayDate)
  const [graphMode, setGraphMode] = useState<'month' | 'year'>('month')
  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()))
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(() => new Date().getMonth())

  const scopedExpenses = expenses.filter(item => selectedProperty === 'All properties' || item.property === selectedProperty)

  const yearSet = new Set<number>([currentYear - 2, currentYear - 1, currentYear, currentYear + 1])
  for (const item of scopedExpenses) {
    const parsedYear = Number(item.date.slice(0, 4))
    if (Number.isFinite(parsedYear) && parsedYear > 2000) yearSet.add(parsedYear)
  }
  const availableYears = Array.from(yearSet).sort((a, b) => a - b)
  const activeYearNum = Number(selectedYear) || currentYear

  const monthChartData = SHORT_MONTHS.map((label, index) => {
    const prefix = `${activeYearNum}-${String(index + 1).padStart(2, '0')}`
    const total = scopedExpenses
      .filter(item => item.date.startsWith(prefix))
      .reduce((sum, item) => sum + item.amount, 0)
    return {
      key: String(index),
      label,
      fullLabel: `${FULL_MONTHS[index]} ${activeYearNum}`,
      amount: total,
    }
  })

  const yearChartData = availableYears.map(yearNum => {
    const prefix = `${yearNum}-`
    const total = scopedExpenses
      .filter(item => item.date.startsWith(prefix))
      .reduce((sum, item) => sum + item.amount, 0)
    return {
      key: String(yearNum),
      label: String(yearNum),
      fullLabel: `Year ${yearNum}`,
      amount: total,
    }
  })

  const activeData = graphMode === 'month' ? monthChartData : yearChartData
  const selectedMonthTotal = monthChartData[selectedMonthIdx]?.amount ?? 0
  const selectedYearTotal = yearChartData.find(item => item.label === String(activeYearNum))?.amount ?? 0

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    const targetProperty = selectedProperty === 'All properties' ? PROPERTIES[0].name : selectedProperty
    const parsedAmount = Math.max(0, Number(amount) || 0)
    const entryDate = date || todayDate()
    const entryYear = Number(entryDate.slice(0, 4))
    const entryMonthIdx = Math.max(0, Math.min(11, Number(entryDate.slice(5, 7)) - 1))

    onAddExpense({
      id: `EXP-${Date.now()}`,
      title: title.trim(),
      category,
      property: targetProperty,
      amount: parsedAmount,
      date: entryDate,
      month: getMonthLabelFromDate(entryDate),
      paymentMode: 'UPI',
      status: 'Paid',
    })

    if (Number.isFinite(entryYear)) setSelectedYear(String(entryYear))
    setSelectedMonthIdx(entryMonthIdx)
    setTitle('')
    setAmount('')
  }

  return (
    <>
      <PageHeader
        eyebrow="PG expenses"
        title="Expenses"
        description="Add an expense and check monthly or yearly spending in one graph."
      />

      <div className="expense-simple-grid">
        <section className="panel expense-add-card">
          <div className="expense-add-head">
            <h2>Add expense</h2>
            <p>Enter title, amount, and date to add to the graph.</p>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="form-field">
              <span>Expense title <b>*</b></span>
              <input
                className="form-control"
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="e.g. Electricity bill, Cleaning, Wi-Fi"
                required
              />
            </label>

            <div className="form-field">
              <span>Category</span>
              <GlassSelect
                value={category}
                options={EXPENSE_CATEGORIES}
                onChange={setCategory}
                variant="form"
                className="expense-form-select"
                ariaLabel="Select expense category"
              />
            </div>

            <label className="form-field">
              <span>Amount (₹) <b>*</b></span>
              <input
                className="form-control"
                type="number"
                min="0"
                step="1"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                placeholder="0"
                required
              />
            </label>

            <label className="form-field">
              <span>Date <b>*</b></span>
              <input
                className="form-control"
                type="date"
                value={date}
                onChange={event => setDate(event.target.value)}
                required
              />
            </label>

            <button type="submit" className="button button-primary expense-add-submit">
              <Plus size={16} /> Add expense
            </button>
          </form>
        </section>

        <section className="panel expense-graph-card">
          <div className="expense-graph-header">
            <div>
              <h2>Month &amp; Year Expenses</h2>
              <p>
                {graphMode === 'month'
                  ? `Monthly expense breakdown for ${activeYearNum}`
                  : 'Yearly total expense comparison'}
              </p>
            </div>

            <div className="expense-graph-controls">
              <div className="tab-list" role="tablist" aria-label="Switch expense graph between month and year">
                <button
                  type="button"
                  role="tab"
                  aria-selected={graphMode === 'month'}
                  className={graphMode === 'month' ? 'is-active' : ''}
                  onClick={() => setGraphMode('month')}
                >
                  Month
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={graphMode === 'year'}
                  className={graphMode === 'year' ? 'is-active' : ''}
                  onClick={() => setGraphMode('year')}
                >
                  Year
                </button>
              </div>

              {graphMode === 'month' && (
                <GlassSelect
                  value={selectedYear}
                  options={availableYears.map(yearNum => String(yearNum))}
                  onChange={setSelectedYear}
                  icon={<CalendarDays size={14} />}
                  ariaLabel="Select year for monthly graph"
                />
              )}
            </div>
          </div>

          <div className="expense-totals-row">
            <div className="expense-total-pill">
              <span>{FULL_MONTHS[selectedMonthIdx]} {activeYearNum}</span>
              <strong>{formatCurrency(selectedMonthTotal)}</strong>
            </div>
            <div className="expense-total-pill is-year">
              <span>Year {activeYearNum} total</span>
              <strong>{formatCurrency(selectedYearTotal)}</strong>
            </div>
          </div>

          <div className="expense-chart-wrap" aria-label="Monthly and yearly expense graph">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={activeData} margin={{ top: 16, right: 12, left: 12, bottom: 4 }}>
                <defs>
                  <linearGradient id="expenseGraphGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e040fb" stopOpacity={0.44} />
                    <stop offset="55%" stopColor="#7c5cff" stopOpacity={0.20} />
                    <stop offset="100%" stopColor="#1b1d23" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseLineStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#2979ff" />
                    <stop offset="50%" stopColor="#7c5cff" />
                    <stop offset="100%" stopColor="#e040fb" />
                  </linearGradient>
                  <filter id="expenseNeonGlow" x="-10%" y="-30%" width="120%" height="160%">
                    <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#7c5cff" floodOpacity="0.65" />
                  </filter>
                </defs>
                <XAxis dataKey="label" stroke="#656b7a" tick={{ fill: '#9197a6', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis hide domain={[0, (dataMax: number) => Math.max(Math.round(dataMax * 1.2), 1000)]} />
                <Tooltip
                  formatter={value => [formatCurrency(Number(value)), 'Expense']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ''}
                  contentStyle={{
                    borderRadius: 16,
                    border: '1px solid rgba(255,255,255,0.14)',
                    background: 'rgba(34, 37, 44, 0.94)',
                    backdropFilter: 'blur(20px)',
                    color: '#ffffff',
                    boxShadow: '0 14px 35px rgba(0, 0, 0, 0.55)',
                    fontSize: 12,
                  }}
                  itemStyle={{ color: '#c084fc', fontWeight: 700 }}
                  labelStyle={{ color: '#9197a6', marginBottom: 4 }}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="url(#expenseLineStroke)"
                  strokeWidth={3}
                  filter="url(#expenseNeonGlow)"
                  fill="url(#expenseGraphGradient)"
                  activeDot={{ r: 5.5, fill: '#c084fc', strokeWidth: 3, stroke: '#1b1d23' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="expense-period-strip">
            {graphMode === 'month'
              ? monthChartData.map((item, index) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`expense-period-pill ${selectedMonthIdx === index ? 'is-active' : ''}`}
                    onClick={() => setSelectedMonthIdx(index)}
                  >
                    <span>{item.label}</span>
                    <strong>{formatCurrency(item.amount)}</strong>
                  </button>
                ))
              : yearChartData.map(item => (
                  <button
                    key={item.key}
                    type="button"
                    className={`expense-period-pill ${selectedYear === item.label ? 'is-active' : ''}`}
                    onClick={() => setSelectedYear(item.label)}
                  >
                    <span>{item.label}</span>
                    <strong>{formatCurrency(item.amount)}</strong>
                  </button>
                ))}
          </div>
        </section>
      </div>
    </>
  )
}
