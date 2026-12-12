import { Star } from 'lucide-react'

export function RatingInput({ label, value, onChange, disabled = false, compact = false }) {
  return (
    <div className={`rating-input${compact ? ' rating-input--compact' : ''}`}>
      {label && <span className="rating-label">{label}</span>}
      <div className="rating-stars" role="group" aria-label={label || 'Rating'}>
        {[1, 2, 3, 4, 5].map((rating) => (
          <button key={rating} type="button" aria-label={`${rating} out of 5`} aria-pressed={value === rating} disabled={disabled} onClick={() => onChange(rating)}>
            <Star size={compact ? 17 : 23} strokeWidth={1.8} fill={rating <= value ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        ))}
      </div>
      <span className="rating-value">{value ? `${value} / 5` : 'Choose a rating'}</span>
    </div>
  )
}
