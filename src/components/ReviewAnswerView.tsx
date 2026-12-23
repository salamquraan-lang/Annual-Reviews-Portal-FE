import type { ReviewQuestion } from '../types/reviews';

interface ReviewAnswerViewProps {
	number: number;
	question: ReviewQuestion;
}

/** One question of a locked review, printed as text. */
export function ReviewAnswerView({ number, question }: ReviewAnswerViewProps) {
	const rating = question.answer?.rating ?? null;
	const comment = question.answer?.comment ?? null;
	const answered = rating !== null || comment !== null;

	return (
		<div className="review-question">
			<div className="review-question__head">
				<span className="review-question__number" aria-hidden="true">
					{number}.
				</span>
				<p className="review-question__text">{question.text}</p>
			</div>
			{!answered && <p className="muted review-answer__empty">No answer</p>}
			{rating !== null && (
				<p className="review-answer__rating">
					Rating: <strong>{rating}</strong> out of 5
				</p>
			)}
			{comment !== null && <p className="review-answer__comment">{comment}</p>}
		</div>
	);
}
