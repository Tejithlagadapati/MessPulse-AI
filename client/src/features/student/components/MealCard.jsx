import { Coffee, Moon, Soup, UtensilsCrossed } from 'lucide-react'
import { canSubmitCheckIn, formatCutoffTime, formatMealDate } from '../student.data.js'

const mealIcons = { BREAKFAST: Coffee, LUNCH: Soup, DINNER: Moon }
const statusLabels = { SCHEDULED: 'Scheduled', OPEN: 'Check-in open', CLOSED: 'Service closed', CANCELLED: 'Cancelled' }
const mealLabel = (mealType) => mealType ? `${mealType[0]}${mealType.slice(1).toLowerCase()}` : 'Meal'

export function MealCard({ meal, checkIn, now, pending = false, pendingStatus, notice, onRespond }) {
  const Icon = mealIcons[meal.mealType] || UtensilsCrossed
  const checkInState = canSubmitCheckIn(meal, now)
  const isUnavailable = !checkInState.allowed
  const cutoffPassed = checkInState.reason === 'The check-in cutoff has passed.'

  return (
    <article className="student-meal-card">
      <div className={`student-meal-icon student-meal-icon--${meal.mealType?.toLowerCase() || 'meal'}`} aria-hidden="true"><Icon size={21} strokeWidth={1.7} /></div>
      <div className="student-meal-main">
        <div className="student-meal-heading">
          <div><h2>{mealLabel(meal.mealType)}</h2><p>{formatMealDate(meal.date)}</p></div>
          <span className={`status-pill meal-status meal-status--${meal.status?.toLowerCase() || 'unknown'}`}>{statusLabels[meal.status] || meal.status || 'Status unavailable'}</span>
        </div>
        <div className="student-meal-menu">
          <span className="meal-detail-label">On the menu</span>
          <p>{meal.dishes?.length ? meal.dishes.join(' · ') : 'Menu not posted yet.'}</p>
        </div>
        <div className="student-meal-footer">
          <div className="cutoff-info"><span className="meal-detail-label">Check-in cutoff</span><strong>{formatCutoffTime(meal.cutoffTime)}</strong></div>
          <div className="checkin-panel">
            <span className="meal-detail-label">Your planned response</span>
            {checkIn ? (
              <span className={`response-pill response-pill--${checkIn.status.toLowerCase()}`}>{checkIn.status === 'EAT' ? 'EAT · Joining' : 'SKIP · Not joining'}</span>
            ) : <span className="no-response">No response yet</span>}
            <div className="response-actions" aria-label={`Check in for ${meal.mealType}`}>
              {['EAT', 'SKIP'].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`response-button${checkIn?.status === status ? ' selected' : ''}`}
                  aria-pressed={checkIn?.status === status}
                  disabled={isUnavailable || pending || checkIn?.status === status}
                  onClick={() => onRespond(meal, status)}
                >
                  {pending && pendingStatus === status ? 'Saving…' : status}
                </button>
              ))}
            </div>
            <span className="checkin-hint">{cutoffPassed ? 'Changes are closed after cutoff.' : isUnavailable ? checkInState.reason : checkIn ? 'You can update this before cutoff.' : 'Choose a response before cutoff.'}</span>
          </div>
        </div>
        {notice && <p className={`meal-action-notice meal-action-notice--${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.message}</p>}
      </div>
    </article>
  )
}
