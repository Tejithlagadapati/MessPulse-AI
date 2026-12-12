import { useCallback, useMemo, useState } from 'react'
import { ClipboardList, Plus, Scale } from 'lucide-react'
import { createKitchenRecord, updateKitchenRecord } from '../../../api/kitchen.api.js'
import { PageEmpty, PageError, PageLoading } from '../../../components/states/PageState.jsx'
import { useAsyncResource } from '../../../hooks/useAsyncResource.js'
import { estimateFromRecord, kitchenErrorMessage, loadKitchenRecords } from '../kitchen.data.js'
import { KitchenRecordForm } from '../components/KitchenRecordForm.jsx'

export function KitchenRecordsPage() {
  const loader = useCallback(() => loadKitchenRecords(), [])
  const { data, loading, error, retry } = useAsyncResource(loader)
  const [record, setRecord] = useState(null)
  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const rows = data?.records
  const records = useMemo(() => (rows || []).map((entry) => { const copy = { ...entry }; delete copy.meal; return copy }), [rows])
  const meals = data?.meals || []

  async function save(values, validationError) {
    if (validationError) { setSubmitError(validationError); return }
    setSubmitting(true); setSubmitError('')
    try {
      if (record) {
        const editableFields = { ...values }
        delete editableFields.mealId
        await updateKitchenRecord(record._id, editableFields)
      } else await createKitchenRecord(values)
      setNotice(record ? 'Kitchen record updated.' : 'Kitchen record saved.')
      setRecord(null); setCreating(false); retry()
    } catch (requestError) { setSubmitError(kitchenErrorMessage(requestError)) }
    finally { setSubmitting(false) }
  }

  return <>
    <div className="page-heading"><div><p className="eyebrow">Kitchen operations</p><h1>Kitchen records</h1><p className="page-subtitle">Record prepared quantities, leftovers, shortages and notes. Waste summaries use leftovers as an estimate, not confirmed discards.</p></div><button type="button" className="button button--primary" onClick={() => { setNotice(''); setSubmitError(''); setRecord(null); setCreating((open) => !open) }}><Plus size={15} /> New record</button></div>
    {notice && <p className="feedback-page-success" role="status">{notice}</p>}
    {creating && !loading && <section className="student-section"><KitchenRecordForm meals={meals} records={records} submitting={submitting} error={submitError} onSubmit={save} onCancel={() => setCreating(false)} /></section>}
    {record && <section className="student-section"><KitchenRecordForm key={record._id} meals={meals} records={records} record={record} submitting={submitting} error={submitError} onSubmit={save} onCancel={() => { setRecord(null); setSubmitError('') }} /></section>}
    <section className="student-section"><div className="section-heading"><div><h2>Service records</h2><p>Backend-scoped records for your assigned hostel.</p></div></div>
      {loading && <PageLoading label="Loading kitchen records" />}{error && <PageError message={kitchenErrorMessage(error)} onRetry={retry} />}
      {!loading && !error && rows?.length === 0 && <PageEmpty title="No kitchen records yet" message="Record preparation and leftover quantities after service." icon={ClipboardList} />}
      {!loading && !error && rows?.length > 0 && <div className="kitchen-record-list">{rows.map(({ meal, ...entry }) => { const totals = estimateFromRecord(entry); return <article className="kitchen-record-card" key={entry._id}><div className="record-card-heading"><div><span className="student-meal-icon student-meal-icon--meal"><Scale size={18} /></span><div><h3>{meal ? `${meal.mealType} · ${meal.date}` : 'Meal details unavailable'}</h3><p>{meal?.dishes?.join(' · ') || 'Menu unavailable'}</p></div></div><button type="button" className="button button--quiet" onClick={() => { setSubmitError(''); setCreating(false); setRecord(entry) }}>Edit</button></div><div className="record-totals"><span><small>Prepared</small><strong>{totals.prepared} kg</strong></span><span><small>Estimated served</small><strong>{totals.estimatedServed} kg</strong></span><span><small>Leftover / estimated waste</small><strong>{totals.leftovers} kg</strong></span><span><small>Leftover share</small><strong>{totals.wastePercentage}%</strong></span></div>{entry.shortageOccurred && <p className="shortage-note">Shortage reported{entry.shortageDetails ? ` · ${entry.shortageDetails}` : ''}</p>}{entry.dishes?.length > 0 && <div className="record-dishes">{entry.dishes.map((dish) => <span key={dish.dishName}>{dish.dishName}: {dish.preparedQuantityKg} kg prepared · {dish.leftoverQuantityKg} kg leftover</span>)}</div>}{entry.notes && <p className="record-notes">{entry.notes}</p>}</article> })}</div>}
    </section>
  </>
}
