import { useCallback, useMemo } from 'react'
import { ArrowRight, Building2, CalendarDays, ClipboardList, Scale, Utensils } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { formatMealDate, localDateKey } from '../../student/student.data.js'
import { getMealStatusLabel, kitchenErrorMessage } from '../../kitchen/kitchen.data.js'
import { currentAttendanceLabel, loadAdminOverview, mealSummary } from '../admin.data.js'

export function AdminDashboardPage() {
  const today = localDateKey()
  const loader = useCallback(() => loadAdminOverview(today), [today])
  const { data, loading, error, retry } = useAsyncResource(loader)
  const summary = useMemo(() => mealSummary(data?.meals || []), [data])
  const hostelNames = useMemo(() => new Map((data?.hostels || []).map((hostel) => [String(hostel._id), hostel.name])), [data])
  const statusData = useMemo(() => Object.entries(summary.status).map(([status, count]) => ({ status: getMealStatusLabel(status), count })), [summary])

  return <>
    <div className="page-heading"><div><p className="eyebrow">Campus operations</p><h1>Campus overview</h1><p className="page-subtitle">Today’s meal operations across the college · {formatMealDate(today)}.</p></div><span className="today-chip"><CalendarDays size={15} aria-hidden="true" />{formatMealDate(today, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
    {loading && <PageLoading label="Loading campus meal and hostel data" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
    {!loading && !error && data && <>
      <div className="admin-stat-grid"><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--blue"><Utensils size={17} /></span><div><strong>{summary.total}</strong><span>Meals today</span></div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--teal"><ClipboardList size={17} /></span><div><strong>{summary.missingEatCounts ? '—' : summary.eatResponses}</strong><span>Planned EAT responses</span></div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--gold"><Scale size={17} /></span><div><strong>{data.operationsError ? '—' : `${data.operations?.preparedQuantityKg ?? 0} kg`}</strong><span>Recorded preparation today</span>{data.operationsError && <small className="metric-unavailable">{kitchenErrorMessage(data.operationsError)}</small>}</div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--gold"><Scale size={17} /></span><div><strong>{data.operationsError ? '—' : `${data.operations?.leftoverQuantityKg ?? 0} kg`}</strong><span>Leftover · estimated waste</span></div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--blue"><Building2 size={17} /></span><div><strong>{data.hostels.length}</strong><span>Active hostels listed</span></div></article></div>
      {data.operationsError && <PageError message={kitchenErrorMessage(data.operationsError)} onRetry={retry} />}
      <div className="admin-dashboard-grid">
        <section className="student-section admin-chart-card"><div className="section-heading"><div><h2>Today’s meal status</h2><p>Meal counts by current backend status.</p></div></div>{summary.total === 0 ? <PageEmpty title="No meals today" message="Status statistics will appear after meals are scheduled." icon={Utensils} /> : <div className="admin-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={statusData} margin={{ top: 6, right: 8, left: -20, bottom: 3 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e8e3" /><XAxis dataKey="status" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 9 }} axisLine={false} tickLine={false} /><Tooltip /><Bar dataKey="count" name="Meals" fill="#087e78" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div>}</section>
        <section className="student-section admin-participation-card"><div className="section-heading"><div><h2>Participation</h2><p>Planned student responses only.</p></div><ClipboardList size={17} color="var(--teal)" /></div><div className="participation-metric"><strong>{summary.missingEatCounts ? '—' : summary.eatResponses}</strong><span>Current EAT responses across today’s meals</span></div>{summary.missingEatCounts > 0 && <p className="metric-unavailable">{summary.missingEatCounts} meal recommendation count(s) could not be loaded.</p>}<p className="participation-limit">{currentAttendanceLabel()} Current SKIP totals are also not returned by the available admin endpoints.</p></section>
      </div>
      <section className="student-section"><div className="section-heading"><div><h2>Today’s meal schedule</h2><p>Campus-wide menu, status and planned EAT responses.</p></div><Link className="text-link kitchen-heading-link" to="/app/admin/meals">Manage meals <ArrowRight size={14} /></Link></div>
        {summary.total === 0 ? <PageEmpty title="No meals scheduled today" message="Create a meal for an active hostel to publish its service plan." icon={CalendarDays} /> : <div className="admin-meal-list">{data.meals.map((meal) => <article className="admin-meal-row" key={meal._id}><div className="admin-meal-main"><div className="kitchen-meal-title"><h3>{meal.mealType?.[0]}{meal.mealType?.slice(1).toLowerCase()}</h3><span className={`status-pill meal-status meal-status--${meal.status?.toLowerCase()}`}>{getMealStatusLabel(meal.status)}</span></div><p>{meal.dishes?.join(' · ') || 'Menu unavailable'}</p><small>{hostelNames.get(String(meal.hostelId)) || 'Hostel unavailable or inactive'} · Cutoff {meal.cutoffTime ? new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(meal.cutoffTime)) : 'unavailable'}</small></div><div className="admin-meal-eat"><strong>{meal.preparation?.data?.currentEatCount ?? '—'}</strong><span>planned EAT</span></div></article>)}</div>}
      </section>
      <p className="planned-response-note"><Scale size={15} /> Preparation and leftover values are based on kitchen records; leftovers are not confirmed discarded food.</p>
      <p className="planned-response-note"><ClipboardList size={15} /> Planned EAT responses are not verified attendance.</p>
    </>}
  </>
}
