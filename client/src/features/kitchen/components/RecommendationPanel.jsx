import { AlertTriangle, CheckCircle2, CircleHelp } from 'lucide-react'
import { preparationDishView } from '../kitchen.data.js'

export function RecommendationPanel({ recommendation }) {
  const rows = (recommendation.dishes || []).map(preparationDishView)
  return (
    <div className="kitchen-recommendation">
      <div className="recommendation-summary">
        <div><span>Expected attendance</span><strong>{recommendation.expectedAttendance}</strong></div>
        <div><span>Current EAT responses</span><strong>{recommendation.currentEatCount}</strong></div>
        <div><span>Historical turnout</span><strong>{recommendation.historicalTurnout ?? 'Unavailable'}</strong></div>
        <div><span>Safety buffer</span><strong>{Number(recommendation.safetyBuffer * 100).toFixed(0)}%</strong></div>
      </div>
      {recommendation.appliedWeights && <p className="recommendation-weights">Applied weights · current check-ins {recommendation.appliedWeights.currentCheckIns} · historical turnout {recommendation.appliedWeights.historicalTurnout}</p>}
      {recommendation.configuredWeights && <p className="recommendation-weights">Configured weights · current check-ins {recommendation.configuredWeights.currentCheckIns} · historical turnout {recommendation.configuredWeights.historicalTurnout}</p>}
      <p className="recommendation-explanation">{recommendation.explanation}</p>
      <div className="recommendation-dishes">
        {rows.map((dish) => (
          <div className={`recommendation-dish${dish.missingServingSize ? ' recommendation-dish--missing' : ''}`} key={dish.dishName}>
            <span className="recommendation-dish-icon">{dish.missingServingSize ? <AlertTriangle size={16} aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}</span>
            <div><strong>{dish.dishName}</strong><small>{dish.missingServingSize ? 'MISSING_SERVING_SIZE · no quantity recommendation available' : `Serving size ${dish.servingSize} kg/person`}</small></div>
            <b>{dish.quantity === null ? '—' : `${dish.quantity} kg`}</b>
          </div>
        ))}
      </div>
      <p className="recommendation-note"><CircleHelp size={14} aria-hidden="true" /> Deterministic estimate from the backend. Missing serving sizes are not estimated.</p>
    </div>
  )
}
