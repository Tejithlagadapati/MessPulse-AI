import { MessageSquareText, Sparkles, Star } from 'lucide-react'
import { PageEmpty } from '../../../components/states/PageState.jsx'
import { feedbackInsightView } from '../kitchen.data.js'

export function FeedbackInsightPanel({ insight }) {
  const view = feedbackInsightView(insight)
  return <>
    <div className="feedback-insight-stats"><article><span>Responses</span><strong>{view.count}</strong></article><article><span>Average overall rating</span><strong>{view.overallAverage === null ? 'No ratings' : <>{view.overallAverage}<small> / 5</small></>}</strong></article></div>
    {view.dishAverages.length > 0 && <div className="feedback-dish-averages"><h3>Dish ratings</h3>{view.dishAverages.map((dish) => <div key={dish.dishName}><span>{dish.dishName}</span><strong><Star size={14} fill="currentColor" /> {dish.average}/5 <small>({dish.count})</small></strong></div>)}</div>}
    {!view.aiDigestAvailable && <div className="ai-digest-unavailable"><Sparkles size={17} aria-hidden="true" /><div><strong>AI digest unavailable</strong><p>No AI digest endpoint is currently provided. These insights show only the real ratings and comments returned by the backend.</p></div></div>}
    {view.comments.length === 0 ? <PageEmpty title="No feedback submitted yet" message="Student comments and ratings will appear here after feedback is submitted." icon={MessageSquareText} /> : <div className="kitchen-comments"><h3>Student comments</h3>{view.comments.map((entry, index) => <article className="kitchen-comment" key={`${entry.overallRating}-${index}`}><div className="comment-rating" aria-label={`${entry.overallRating} out of 5 stars`}>{'★'.repeat(entry.overallRating)}<span>{'★'.repeat(5 - entry.overallRating)}</span></div>{entry.comment ? <p>“{entry.comment}”</p> : <p className="comment-no-text">Rating submitted without a comment.</p>}{entry.dishRatings.length > 0 && <small>{entry.dishRatings.map((dish) => `${dish.dishName}: ${dish.rating}/5`).join(' · ')}</small>}</article>)}</div>}
  </>
}
