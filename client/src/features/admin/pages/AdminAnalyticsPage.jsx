import { useCallback, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesCombined } from 'lucide-react'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { localDateKey } from '../../student/student.data.js'
import { kitchenErrorMessage } from '../../kitchen/kitchen.data.js'
import { aggregateOperationalSeries, loadAdminAnalytics } from '../admin.data.js'

function daysBefore(days, dateKey) {
  const date = new Date(`${dateKey}T12:00:00`)
  date.setDate(date.getDate() - days)
  return localDateKey(date)
}

export function AdminAnalyticsPage() {
  const today = localDateKey()
  const [filters, setFilters] = useState({ from: daysBefore(6, today), to: today, hostelId: '' })
  const loader = useCallback(() => loadAdminAnalytics(filters), [filters])
  const { data, loading, error, retry } = useAsyncResource(loader)
  const series = useMemo(() => data ? aggregateOperationalSeries(data.records, data.hostels) : { dateWise: [], hostelWise: [] }, [data])

  return <>
    <div className="page-heading"><div><p className="eyebrow">Campus operations</p><h1>Operational analytics</h1><p className="page-subtitle">Metrics are derived from persisted kitchen records. Date range applies to record creation time.</p></div></div>
    <section className="student-section"><div className="section-heading"><div><h2>Filters</h2><p>Hostel filtering is enforced by the API for record data and meal browsing.</p></div></div><div className="admin-analytics-filters"><label className="field-label">From<input className="form-control" type="date" value={filters.from} max={filters.to} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label><label className="field-label">To<input className="form-control" type="date" value={filters.to} min={filters.from} max={today} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label><label className="field-label">Hostel<select className="form-control" value={filters.hostelId} onChange={(event) => setFilters((current) => ({ ...current, hostelId: event.target.value }))}><option value="">All hostels</option>{data?.hostels.map((hostel) => <option value={hostel._id} key={hostel._id}>{hostel.name}</option>)}</select></label></div></section>
    {loading && <PageLoading label="Loading campus kitchen analytics" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
    {!loading && !error && data && <>
      <div className="admin-analytics-stats"><article><span>Prepared</span><strong>{data.summary.preparedQuantityKg} kg</strong></article><article><span>Estimated served</span><strong>{data.summary.servedQuantityKg} kg</strong></article><article><span>Leftovers · estimated waste</span><strong>{data.summary.leftoverQuantityKg} kg</strong></article><article><span>Leftover share</span><strong>{data.summary.wastePercentage}%</strong></article></div>
      <div className="admin-dashboard-grid"><section className="student-section admin-chart-card"><div className="section-heading"><div><h2>Recorded quantities by date</h2><p>Based on kitchen record timestamps in the selected range.</p></div></div>{series.dateWise.length === 0 ? <PageEmpty title="No kitchen records for this period" message="Date trends will appear when records exist in this range." icon={ChartNoAxesCombined} /> : <div className="admin-chart admin-chart--tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={series.dateWise} margin={{ top: 8, right: 8, left: -18, bottom: 3 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e8e3" /><XAxis dataKey="date" tick={{ fontSize: 8 }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} /><Tooltip /><Legend wrapperStyle={{ fontSize: 9 }} /><Bar dataKey="prepared" name="Prepared kg" fill="#087e78" radius={[4, 4, 0, 0]} /><Bar dataKey="leftovers" name="Leftover kg (estimate)" fill="#d87960" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>}</section>
        <section className="student-section admin-chart-card"><div className="section-heading"><div><h2>Recorded preparation by hostel</h2><p>Aggregated from actual records in the selected period.</p></div></div>{series.hostelWise.length === 0 ? <PageEmpty title="No hostel records for this period" message="Hostel metrics will appear when kitchen records exist." icon={ChartNoAxesCombined} /> : <div className="admin-chart admin-chart--tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={series.hostelWise} layout="vertical" margin={{ top: 5, right: 12, left: 5, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e7e8e3" /><XAxis type="number" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="hostel" width={100} tick={{ fontSize: 8 }} axisLine={false} tickLine={false} /><Tooltip /><Legend wrapperStyle={{ fontSize: 9 }} /><Bar dataKey="prepared" name="Prepared kg" fill="#587e9b" radius={[0, 4, 4, 0]} /><Bar dataKey="leftovers" name="Leftover kg (estimate)" fill="#d87960" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>}</section></div>
      <p className="planned-response-note">These charts summarize stored preparation and leftover values. Leftovers are estimates, not confirmed discarded food. No attendance rate is available from these records.</p>
      <section className="student-section"><div className="section-heading"><div><h2>Meal-wise kitchen records</h2><p>One row per record returned by the existing API.</p></div></div>{data.records.length === 0 ? <PageEmpty title="No meal records" message="No records match the selected date and hostel filters." icon={ChartNoAxesCombined} /> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Record date</th><th>Meal</th><th>Hostel</th><th>Prepared</th><th>Leftover estimate</th><th>Estimated served</th></tr></thead><tbody>{data.records.map((record) => <tr key={record._id}><td>{record.createdAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(record.createdAt)) : 'Unavailable'}</td><td>{record.meal ? `${record.meal.date} · ${record.meal.mealType}` : 'Meal unavailable'}</td><td>{series.hostelWise.find((item) => item.hostelId === String(record.hostelId))?.hostel || 'Hostel unavailable'}</td><td>{record.prepared} kg</td><td>{record.leftovers} kg</td><td>{record.estimatedServed} kg</td></tr>)}</tbody></table></div>}</section>
    </>}
  </>
}
