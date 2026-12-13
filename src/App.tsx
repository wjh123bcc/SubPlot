import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  ExternalLink,
  FilePlus2,
  LayoutDashboard,
  ListFilter,
  Moon,
  Plus,
  Search,
  Settings as SettingsIcon,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import {
  CartesianGrid,
  Label,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getPlanCostAtMonth, getPlanTimeline } from './billing'
import type { AppSettings, BillingRule, Plan } from './types'
import './App.css'

const STORAGE_KEYS = {
  plans: 'subplot:plans:v1',
  settings: 'subplot:settings:v1',
}

const PLAN_COLORS = ['#d3ec7a', '#76c7b7', '#edaa6b', '#92a9ff', '#ed8f9b', '#c4a4ef']
const DEFAULT_SETTINGS: AppSettings = { theme: 'dark', glass: false }

type BillingMode = 'standard' | 'advanced'
type TimeScale = 'month' | 'year'

function readStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key)
    return stored ? (JSON.parse(stored) as T) : fallback
  } catch {
    return fallback
  }
}

function currency(value: number): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 2,
  }).format(value)
}

function normalizeNumberInput(
  input: HTMLInputElement,
  onNormalized?: (value: number) => void,
  integer = false,
) {
  if (input.value === '') return

  let value = input.valueAsNumber
  if (!Number.isFinite(value)) return
  if (integer) value = Math.ceil(value)
  if (input.min !== '') value = Math.max(value, Number(input.min))
  if (input.max !== '') value = Math.min(value, Number(input.max))

  input.value = String(value)
  onNormalized?.(value)
}

function App() {
  const [plans, setPlans] = useState<Plan[]>(() => readStorage(STORAGE_KEYS.plans, []))
  const [settings, setSettings] = useState<AppSettings>(() => readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS))
  const [search, setSearch] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [planName, setPlanName] = useState('')
  const [billingMode, setBillingMode] = useState<BillingMode>('standard')
  const [firstPrice, setFirstPrice] = useState('')
  const [renewalPrice, setRenewalPrice] = useState('')
  const [periodMonths, setPeriodMonths] = useState(1)
  const [firstDuration, setFirstDuration] = useState(1)
  const [giftMonths, setGiftMonths] = useState(0)
  const [contractMonths, setContractMonths] = useState(0)
  const [deduction, setDeduction] = useState('0')
  const [advancedRules, setAdvancedRules] = useState<BillingRule[]>([
    { startMonth: 1, endMonth: -1, pricePerPeriod: 0, periodMonths: 1 },
  ])
  const [comparisonMonths, setComparisonMonths] = useState(12)
  const [chartMonths, setChartMonths] = useState(36)
  const [timeScale, setTimeScale] = useState<TimeScale>('month')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const chartPanelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.plans, JSON.stringify(plans))
  }, [plans])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    const chartPanel = chartPanelRef.current
    if (!chartPanel) return

    function handleWheel(event: WheelEvent) {
      if (!event.ctrlKey) return
      event.preventDefault()
      setChartMonths((current) => {
        const next = event.deltaY < 0 ? Math.ceil(current * 0.8) : Math.ceil(current * 1.25)
        return Math.max(6, Math.min(240, next))
      })
    }

    chartPanel.addEventListener('wheel', handleWheel, { passive: false })
    return () => chartPanel.removeEventListener('wheel', handleWheel)
  }, [])

  const visiblePlans = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase()
    return plans.filter((plan) => plan.name.toLocaleLowerCase().includes(normalizedSearch))
  }, [plans, search])

  const chartData = useMemo(() => {
    const byMonth = Array.from({ length: chartMonths + 1 }, (_, month) => ({ month })) as Array<Record<string, number>>
    visiblePlans.forEach((plan) => {
      const key = `plan_${plan.id}`
      getPlanTimeline(plan, chartMonths).forEach(({ month, cost }) => {
        byMonth[month][key] = cost
      })
    })
    return byMonth
  }, [chartMonths, visiblePlans])

  const comparisons = useMemo(() => visiblePlans
    .map((plan, index) => ({
      plan,
      index,
      cost: getPlanCostAtMonth(plan, comparisonMonths),
    }))
    .sort((left, right) => left.cost - right.cost), [comparisonMonths, visiblePlans])

  const winner = comparisons[0]

  function resetForm() {
    setPlanName('')
    setFirstPrice('')
    setRenewalPrice('')
    setPeriodMonths(1)
    setFirstDuration(1)
    setGiftMonths(0)
    setContractMonths(0)
    setDeduction('0')
    setAdvancedRules([{ startMonth: 1, endMonth: -1, pricePerPeriod: 0, periodMonths: 1 }])
    setBillingMode('standard')
  }

  function addPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const color = PLAN_COLORS[plans.length % PLAN_COLORS.length]
    const firstTermMonths = Math.max(firstDuration, 1) * periodMonths
    const standardRules: BillingRule[] = [
      {
        startMonth: 1,
        endMonth: firstTermMonths,
        pricePerPeriod: Math.max(Number(firstPrice) || 0, 0),
        periodMonths,
      },
      {
        startMonth: firstTermMonths + 1,
        endMonth: -1,
        pricePerPeriod: Math.max(Number(renewalPrice) || 0, 0),
        periodMonths,
      },
    ]
    const rules = billingMode === 'standard'
      ? standardRules
      : advancedRules.map((rule) => ({
          ...rule,
          startMonth: Math.max(1, Math.ceil(rule.startMonth)),
          endMonth: rule.endMonth < 0 ? -1 : Math.max(Math.ceil(rule.startMonth), Math.ceil(rule.endMonth)),
          pricePerPeriod: Math.max(0, rule.pricePerPeriod),
          periodMonths: rule.periodMonths === 12 ? 12 : 1,
        }))

    setPlans((current) => [...current, {
      id: crypto.randomUUID(),
      name: planName.trim(),
      color,
      rules,
      giftMonths: Math.max(0, giftMonths),
      deduction: Number(deduction) || 0,
      contractMonths: Math.max(0, contractMonths),
    }])
    resetForm()
    setShowForm(false)
  }

  function updateAdvancedRule(index: number, patch: Partial<BillingRule>) {
    setAdvancedRules((current) => current.map((rule, ruleIndex) => (
      ruleIndex === index ? { ...rule, ...patch } : rule
    )))
  }

  return (
    <div className={`workspace ${settings.theme === 'light' ? 'theme-light' : ''} ${settings.glass ? 'glass-on' : ''}`}>
      <aside className="sidebar">
        <a className="brand-mark" href="#home" aria-label="SubPlot 首页">
          <span className="brand-symbol" aria-hidden="true"><span /><span /><span /></span>
          <span className="brand-name">SubPlot</span>
        </a>

        <div className="sidebar-group-label">工作区</div>
        <nav className="sidebar-nav" aria-label="主导航">
          <button className="nav-item active" type="button"><LayoutDashboard size={17} />概览</button>
          <button className="nav-item" type="button" disabled><BarChart3 size={17} />成本分析</button>
          <button className="nav-item" type="button" disabled><ListFilter size={17} />方案管理</button>
        </nav>

        <div className="sidebar-bottom">
          <a className="nav-item" href="https://developer.mozilla.org/zh-CN/docs/Web/API/Window/localStorage" target="_blank" rel="noreferrer">
            <CircleHelp size={17} />关于<ExternalLink className="nav-external" size={13} />
          </a>
          <button className={`nav-item ${showSettings ? 'active' : ''}`} type="button" onClick={() => setShowSettings((value) => !value)}>
            <SettingsIcon size={17} />设置
          </button>
          {showSettings && (
            <section className="settings-panel" aria-label="设置面板">
              <div className="settings-heading">外观设置</div>
              <div className="setting-row">
                <span>{settings.theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}主题</span>
                <div className="segmented-control" role="group" aria-label="主题模式">
                  <button type="button" className={settings.theme === 'dark' ? 'selected' : ''} onClick={() => setSettings((value) => ({ ...value, theme: 'dark' }))}>深色</button>
                  <button type="button" className={settings.theme === 'light' ? 'selected' : ''} onClick={() => setSettings((value) => ({ ...value, theme: 'light' }))}>浅色</button>
                </div>
              </div>
              <label className="setting-row" htmlFor="glass-toggle">
                <span><span className="glass-icon" />毛玻璃</span>
                <input id="glass-toggle" className="switch-input" type="checkbox" checked={settings.glass} onChange={(event) => setSettings((value) => ({ ...value, glass: event.target.checked }))} />
              </label>
            </section>
          )}
        </div>
      </aside>

      <main className="main-area" id="home">
        <header className="topbar">
          <div className="breadcrumb"><span>工作区</span><ChevronDown size={14} /><strong>订阅比较</strong></div>
          <label className="global-search">
            <Search size={16} />
            <input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索服务或方案..." aria-label="搜索服务或方案" />
            <kbd>Ctrl K</kbd>
          </label>
          <button className="avatar-button" type="button" title="本地工作区">S</button>
        </header>

        <div className="content-area">
          <section className="page-heading">
            <div>
              <p className="eyebrow">成本工作区 / 01</p>
              <h1>订阅比较</h1>
              <p className="page-description">看清优惠背后的真实长期成本。</p>
            </div>
            <div className="heading-meta"><span className="status-dot" />本地保存 <span className="meta-divider" />{plans.length} 个方案</div>
          </section>

          <section className="section-block add-section" aria-labelledby="add-heading">
            <div className="section-heading">
              <div><span className="section-index">01</span><h2 id="add-heading">订阅方案</h2></div>
              <span className="section-caption">添加需要比较的服务与计费方式</span>
            </div>
            {!showForm ? (
              <button className="add-trigger" type="button" onClick={() => setShowForm(true)}>
                <span className="add-trigger-icon"><Plus size={19} /></span>
                <span>添加新订阅方案</span>
                <span className="add-trigger-hint">名称、价格与续费规则</span>
                <ChevronDown className="add-trigger-chevron" size={17} />
              </button>
            ) : (
              <form className="plan-form" onSubmit={addPlan}>
                <div className="form-header">
                  <div><FilePlus2 size={17} /><strong>新增比较方案</strong></div>
                  <button className="icon-button" type="button" onClick={() => { setShowForm(false); resetForm() }} aria-label="关闭表单"><X size={17} /></button>
                </div>
                <div className="form-grid form-grid-primary">
                  <label className="field field-wide"><span>服务名称</span><input autoFocus required maxLength={60} value={planName} onChange={(event) => setPlanName(event.target.value)} placeholder="例如：云存储高级版" /></label>
                  <fieldset className="mode-field"><legend>计费模式</legend><div className="segmented-control mode-segmented">
                    <button className={billingMode === 'standard' ? 'selected' : ''} type="button" onClick={() => setBillingMode('standard')}>标准模板</button>
                    <button className={billingMode === 'advanced' ? 'selected' : ''} type="button" onClick={() => setBillingMode('advanced')}>分段高级</button>
                  </div></fieldset>
                </div>

                {billingMode === 'standard' ? (
                  <div className="form-grid billing-fields">
                    <label className="field"><span>首期费用 <small>¥</small></span><input required min="0" step="0.01" type="number" value={firstPrice} onChange={(event) => setFirstPrice(event.target.value)} onBlur={(event) => normalizeNumberInput(event.currentTarget, (value) => setFirstPrice(String(value)))} placeholder="0.00" /></label>
                    <label className="field"><span>续费费用 <small>¥</small></span><input required min="0" step="0.01" type="number" value={renewalPrice} onChange={(event) => setRenewalPrice(event.target.value)} onBlur={(event) => normalizeNumberInput(event.currentTarget, (value) => setRenewalPrice(String(value)))} placeholder="0.00" /></label>
                    <label className="field"><span>计费周期</span><select value={periodMonths} onChange={(event) => setPeriodMonths(Number(event.target.value))}><option value={1}>每月</option><option value={12}>每年</option></select></label>
                    <label className="field"><span>首期持续时长 <small>{periodMonths === 12 ? '年' : '月'}</small></span><input required min="1" max="120" step="1" type="number" value={firstDuration} onChange={(event) => setFirstDuration(Math.max(1, Math.ceil(Number(event.target.value))))} onBlur={(event) => normalizeNumberInput(event.currentTarget, setFirstDuration, true)} /></label>
                  </div>
                ) : (
                  <div className="advanced-rules">
                    <div className="rules-heading"><span>计费规则段</span><span>开始月 / 结束月 / 每周期价格 / 周期</span></div>
                    {advancedRules.map((rule, index) => (
                      <div className="rule-row" key={`rule-${index}`}>
                        <span className="rule-number">{String(index + 1).padStart(2, '0')}</span>
                        <label className="field"><span>开始月</span><input min="1" step="1" type="number" value={rule.startMonth} onChange={(event) => updateAdvancedRule(index, { startMonth: Math.max(1, Math.ceil(Number(event.target.value))) })} onBlur={(event) => normalizeNumberInput(event.currentTarget, (value) => updateAdvancedRule(index, { startMonth: value }), true)} /></label>
                        <label className="field"><span>结束月</span><input min="-1" step="1" type="number" value={rule.endMonth} onChange={(event) => updateAdvancedRule(index, { endMonth: Number(event.target.value) < 0 ? -1 : Math.ceil(Number(event.target.value)) })} onBlur={(event) => normalizeNumberInput(event.currentTarget, (value) => updateAdvancedRule(index, { endMonth: value < 0 ? -1 : value }), true)} /></label>
                        <label className="field"><span>价格 <small>¥</small></span><input min="0" step="0.01" type="number" value={rule.pricePerPeriod} onChange={(event) => updateAdvancedRule(index, { pricePerPeriod: Number(event.target.value) })} onBlur={(event) => normalizeNumberInput(event.currentTarget, (value) => updateAdvancedRule(index, { pricePerPeriod: value }))} /></label>
                        <label className="field"><span>周期</span><select value={rule.periodMonths} onChange={(event) => updateAdvancedRule(index, { periodMonths: Number(event.target.value) })}><option value={1}>每月</option><option value={12}>每年</option></select></label>
                        <button className="icon-button remove-rule" type="button" disabled={advancedRules.length === 1} onClick={() => setAdvancedRules((current) => current.filter((_, ruleIndex) => ruleIndex !== index))} aria-label={`删除第 ${index + 1} 段规则`}><Trash2 size={15} /></button>
                      </div>
                    ))}
                    <button className="text-button" type="button" onClick={() => setAdvancedRules((current) => {
                      const previous = current[current.length - 1]
                      const startMonth = previous.endMonth === -1
                        ? previous.startMonth + 1
                        : Math.max(previous.startMonth, previous.endMonth) + 1
                      const closedRules = previous.endMonth === -1
                        ? current.map((rule, index) => index === current.length - 1 ? { ...rule, endMonth: startMonth - 1 } : rule)
                        : current
                      return [...closedRules, { startMonth, endMonth: -1, pricePerPeriod: 0, periodMonths: previous.periodMonths }]
                    })}><Plus size={15} />添加计费规则段</button>
                    <p className="form-help">结束月设为 -1 表示持续至订阅结束；每周期费用按该段周期扣除。</p>
                  </div>
                )}

                <div className="form-grid offer-fields">
                  <label className="field"><span>合约时长 <small>月</small></span><input min="0" max="240" step="1" type="number" value={contractMonths} onChange={(event) => setContractMonths(Math.max(0, Math.ceil(Number(event.target.value))))} onBlur={(event) => normalizeNumberInput(event.currentTarget, setContractMonths, true)} /></label>
                  <label className="field"><span>赠送时长 <small>月</small></span><input min="0" max="120" step="1" type="number" value={giftMonths} onChange={(event) => setGiftMonths(Math.max(0, Number(event.target.value)))} onBlur={(event) => normalizeNumberInput(event.currentTarget, setGiftMonths, true)} /></label>
                  <label className="field"><span>代金券 / 抵扣金额 <small>¥</small></span><input step="0.01" type="number" value={deduction} onChange={(event) => setDeduction(event.target.value)} onBlur={(event) => normalizeNumberInput(event.currentTarget, (value) => setDeduction(String(value)))} /></label>
                  <p className="offer-note"><CircleHelp size={14} />抵扣额在首月计入，可输入负数表示额外费用。</p>
                </div>
                <div className="form-footer"><button className="secondary-button" type="button" onClick={() => { setShowForm(false); resetForm() }}>取消</button><button className="primary-button" type="submit"><Plus size={16} />加入比较</button></div>
              </form>
            )}
          </section>

          <section className="section-block chart-section" aria-labelledby="chart-heading">
            <div className="section-heading">
              <div><span className="section-index">02</span><h2 id="chart-heading">累计成本曲线</h2></div>
              <div className="chart-controls">
                <div className="segmented-control time-segmented" role="group" aria-label="时间刻度">
                  <button className={timeScale === 'month' ? 'selected' : ''} type="button" onClick={() => setTimeScale('month')}>月</button>
                  <button className={timeScale === 'year' ? 'selected' : ''} type="button" onClick={() => setTimeScale('year')}>年</button>
                </div>
                <span className="chart-range"><Clock3 size={14} />{chartMonths} 个月</span>
              </div>
            </div>
            <div className="chart-panel" ref={chartPanelRef}>
              <div className="chart-axis-title">累计花费 <span>M</span> <i /> 订阅时间 <span>t</span></div>
              {visiblePlans.length ? (
                <div className="chart-canvas">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 20, right: 40, left: 8, bottom: 8 }}>
                      <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 5" vertical />
                      <XAxis
                        dataKey="month"
                        type="number"
                        domain={[0, chartMonths]}
                        tickCount={7}
                        ticks={timeScale === 'year'
                          ? Array.from(
                              { length: Math.floor(chartMonths / (12 * Math.ceil(chartMonths / 72))) + 1 },
                              (_, index) => index * 12 * Math.ceil(chartMonths / 72),
                            )
                          : undefined}
                        allowDecimals={false}
                        tickFormatter={(value: number) => timeScale === 'year' ? `${Math.ceil(value / 12)}年` : `${value}月`}
                        stroke="var(--chart-axis)"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        tickLine={false}
                        allowDataOverflow
                      />
                      <YAxis
                        type="number"
                        domain={['auto', 'auto']}
                        tickFormatter={(value: number) => `${currency(value)}`}
                        stroke="var(--chart-axis)"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        tickLine={false}
                        width={76}
                      />
                      <ReferenceLine y={0} stroke="var(--chart-zero)" strokeDasharray="4 4" />
                      <Tooltip
                        contentStyle={{ background: 'var(--tooltip-bg)', border: '1px solid var(--border-strong)', borderRadius: 6, color: 'var(--text-primary)' }}
                        labelStyle={{ color: 'var(--text-muted)', marginBottom: 5 }}
                        labelFormatter={(value) => `第 ${value} 个月`}
                        formatter={(value) => [currency(Number(value)), '累计花费']}
                      />
                      {visiblePlans.map((plan, index) => (
                        <Line
                          key={plan.id}
                          type="stepAfter"
                          dataKey={`plan_${plan.id}`}
                          name={`${index + 1}. ${plan.name}`}
                          stroke={plan.color}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, strokeWidth: 0 }}
                          isAnimationActive={false}
                          connectNulls
                        />
                      ))}
                      {visiblePlans.map((plan, index) => (
                        <ReferenceDot key={`end-${plan.id}`} x={chartMonths} y={getPlanCostAtMonth(plan, chartMonths)} r={8} fill={plan.color} stroke="var(--chart-dot-stroke)">
                          <Label value={index + 1} fill="#171914" fontSize={9} fontWeight={700} />
                        </ReferenceDot>
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="chart-empty">
                  <div className="chart-empty-grid" aria-hidden="true"><span /><span /><span /></div>
                  <div className="empty-chart-copy"><span className="empty-icon"><BarChart3 size={20} /></span><strong>{plans.length ? '没有匹配的方案' : '等待第一个方案'}</strong><span>{plans.length ? '调整搜索词，查看其他方案。' : '添加服务后，这里会显示逐月累计花费。'}</span></div>
                </div>
              )}
              <div className="chart-bottom-note"><span><span className="axis-zero-marker" />零支出基线</span><span>Ctrl + 滚轮缩放时间范围</span></div>
            </div>
            {visiblePlans.length > 0 && (
              <div className="chart-legend">
                {visiblePlans.map((plan, index) => <span className="legend-item" key={plan.id}><i style={{ backgroundColor: plan.color }} />{index + 1}. {plan.name}</span>)}
              </div>
            )}
          </section>

          <section className="section-block compare-section" aria-labelledby="compare-heading">
            <div className="section-heading">
              <div><span className="section-index">03</span><h2 id="compare-heading">方案与智能比价</h2></div>
              <label className="duration-input"><span>计划使用</span><input type="number" min="1" max="240" step="1" value={comparisonMonths} onChange={(event) => setComparisonMonths(Math.max(1, Math.min(240, Math.ceil(Number(event.target.value)))))} onBlur={(event) => normalizeNumberInput(event.currentTarget, setComparisonMonths, true)} /><span>个月</span></label>
            </div>

            <div className="comparison-layout">
              <div className="plan-list">
                <div className="list-header"><span>方案</span><span>计费规则</span><span>合约时长</span><span>操作</span></div>
                {visiblePlans.length ? visiblePlans.map((plan) => {
                  const originalIndex = plans.findIndex((item) => item.id === plan.id)
                  return (
                    <div className={`plan-row ${winner?.plan.id === plan.id ? 'recommended-row' : ''}`} key={plan.id}>
                      <div className="plan-name-cell"><span className="plan-index" style={{ color: plan.color, borderColor: `${plan.color}55` }}>{originalIndex + 1}</span><span className="plan-color" style={{ backgroundColor: plan.color }} /><strong>{plan.name}</strong>{winner?.plan.id === plan.id && <span className="best-tag"><Check size={11} />最低</span>}</div>
                      <div className="rule-summary">{plan.rules.map((rule, ruleIndex) => <span key={ruleIndex}>{rule.startMonth}–{rule.endMonth === -1 ? '∞' : rule.endMonth} 月 · {currency(rule.pricePerPeriod)}/{rule.periodMonths === 12 ? '年' : '月'}</span>)}</div>
                      <div className="contract-cell">{plan.contractMonths > 0 ? `${plan.contractMonths} 个月` : '无固定合约'}</div>
                      <button className="icon-button delete-plan" type="button" onClick={() => setPlans((current) => current.filter((item) => item.id !== plan.id))} aria-label={`删除 ${plan.name}`}><Trash2 size={15} /></button>
                    </div>
                  )
                }) : <div className="list-empty">{plans.length ? '没有符合搜索条件的方案。' : '尚未添加方案。添加一项服务，即可开始对比。'}</div>}
                <button className="list-add-button" type="button" onClick={() => { setShowForm(true); document.getElementById('add-heading')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}><Plus size={16} />添加新方案</button>
              </div>

              <aside className="smart-result">
                <div className="result-heading"><span className="result-icon"><ArrowDownWideNarrow size={16} /></span><span>最低累计花费</span></div>
                {winner ? (
                  <>
                    <div className="result-cost">{currency(winner.cost)}</div>
                    <div className="result-plan"><i style={{ backgroundColor: winner.plan.color }} />方案 {plans.findIndex((plan) => plan.id === winner.plan.id) + 1} <strong>{winner.plan.name}</strong></div>
                    {comparisons.some(({ plan }) => plan.contractMonths > comparisonMonths) && (
                      <div className="contract-warning"><AlertTriangle size={14} /><span>部分方案使用时长短于合约期，比较结果仅供参考。</span></div>
                    )}
                    <div className="result-footnote">按 {comparisonMonths} 个月计算，包含赠送时长与抵扣。</div>
                  </>
                ) : <div className="result-empty">添加至少一个方案<br />即可计算长期成本。</div>}
              </aside>
            </div>
          </section>
          <footer className="page-footer"><span>SubPlot</span><span>所有数据仅保存在此设备</span></footer>
        </div>
      </main>
    </div>
  )
}

export default App