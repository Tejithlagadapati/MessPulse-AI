import { useCallback } from 'react'
import { ArrowRight, CalendarDays, ClipboardList, Utensils, Scale } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getKitchenDashboard } from '../../../api/kitchen.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { localDateKey, formatMealDate } from '../../student/student.data.js'
import { getMealStatusLabel, kitchenErrorMessage, loadKitchenDashboard, localDayBounds } from '../kitchen.data.js'

export function KitchenDashboardPage() {
  const today = localDateKey()
  const loader = useCallback(() => loadKitchenDashboard(today), [today])
  const { data: meals, loading, error, retry } = useAsyncResource(loader)
  const operationalLoader = useCallback(() => getKitchenDashboard(localDayBounds(today)), [today])
  const { data: operations, loading: operationsLoading, error: operationsError, retry: retryOperations } = useAsyncResource(operationalLoader)
  const totalEats = (meals || []).reduce((sum, meal) => sum + (meal.preparation?.recommendation?.currentEatCount || 0), 0)
  const unresolvedCount = (meals || []).filter((meal) => meal.preparation?.error).length

  return <>
    <div className="page-heading"><div><p className="eyebrow">Kitchen operations</p><h1>Today at a glance</h1><p className="page-subtitle">Meals and planned student responses for {formatMealDate(today)}.</p></div><span className="today-chip"><CalendarDays size={15} aria-hidden="true" />{formatMealDate(today, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
    {!loading && !error && meals && <div className="kitchen-dashboard-stats"><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--blue"><Utensils size={17} aria-hidden="true" /></span><div><strong>{meals.length}</strong><span>Meals today</span></div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--teal"><ClipboardList size={17} aria-hidden="true" /></span><div><strong>{unresolvedCount ? '—' : totalEats}</strong><span>Meal EAT responses · planned</span></div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--gold"><Scale size={17} aria-hidden="true" /></span><div><strong>{operationsLoading ? '…' : operationsError ? '—' : `${operations?.preparedQuantityKg ?? 0} kg`}</strong><span>Recorded preparation today</span>{operationsError && <button className="inline-retry" type="button" onClick={retryOperations}>Retry operational totals</button>}</div></article><article className="student-stat-card"><span className="student-stat-icon student-stat-icon--gold"><Scale size={17} aria-hidden="true" /></span><div><strong>{operationsLoading ? '…' : operationsError ? '—' : `${operations?.leftoverQuantityKg ?? 0} kg`}</strong><span>Leftover · estimated waste</span></div></article></div>}
    <section className="student-section"><div className="section-heading"><div><h2>Today’s service</h2><p>Meal status, cutoff and current planned EAT count.{unresolvedCount > 0 ? ` ${unresolvedCount} meal count${unresolvedCount === 1 ? ' is' : 's are'} unavailable.` : ''}</p></div><Link className="text-link kitchen-heading-link" to="/app/kitchen/meals">Manage meals <ArrowRight size={14} aria-hidden="true" /></Link></div>
      {loading && <PageLoading label="Loading hostel meals and check-in counts" />}
      {error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
      {!loading && !error && meals?.length === 0 && <PageEmpty title="No meals scheduled today" message="Create a meal to start tracking today’s kitchen operations." icon={Utensils} />}
      {!loading && !error && meals?.length > 0 && <div className="kitchen-today-list">{meals.map((meal) => <article className="kitchen-today-card" key={meal._id}><div className="kitchen-today-copy"><div className="kitchen-meal-title"><h3>{meal.mealType?.[0]}{meal.mealType?.slice(1).toLowerCase()}</h3><span className={`status-pill meal-status meal-status--${meal.status?.toLowerCase()}`}>{getMealStatusLabel(meal.status)}</span></div><p>{meal.dishes?.join(' · ') || 'Menu unavailable'}</p><small>Check-in cutoff · {meal.cutoffTime ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(meal.cutoffTime)) : 'Unavailable'}</small></div><div className="kitchen-planned-count"><strong>{meal.preparation?.recommendation?.currentEatCount ?? '—'}</strong><span>planned EAT</span>{meal.preparation?.error && <small title={kitchenErrorMessage(meal.preparation.error)}>Count unavailable</small>}</div><div className="kitchen-card-links"><Link to={`/app/kitchen/preparation/${meal._id}`}>Preparation plan</Link><Link to={`/app/kitchen/feedback?meal=${meal._id}`}>Feedback</Link></div></article>)}</div>}
    </section>
    <p className="planned-response-note"><Scale size={15} aria-hidden="true" /> Waste summaries use recorded leftovers as an estimate; they do not confirm discarded food.</p>
    <p className="planned-response-note"><ClipboardList size={15} aria-hidden="true" /> EAT counts are planned responses and do not confirm attendance.</p>
  </>
}
