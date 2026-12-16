import type { ReviewForm } from '../types/reviews';
import { flattenQuestions } from '../utils/reviews';
import { ReviewAnswerView } from './ReviewAnswerView';

interface ReviewReadOnlyProps {
	form: ReviewForm;
}

/** A locked review: every answer as text. */
export function ReviewReadOnly({ form }: ReviewReadOnlyProps) {
	const numbers = new Map(flattenQuestions(form.sections).map((q, index) => [q.id, index + 1]));

	if (numbers.size === 0) return <p className="state-message">This review has no questions.</p>;

	return (
		<>
			{form.sections.map((section) => (
				<section key={section.criterion.id} className="review-section" aria-labelledby={`section-${section.criterion.id}`}>
					<div className="review-section__header">
						<h2 id={`section-${section.criterion.id}`}>{section.criterion.name}</h2>
					</div>
					{section.questions.map((question) => (
						<ReviewAnswerView key={question.id} number={numbers.get(question.id) ?? 0} question={question} />
					))}
				</section>
			))}
		</>
	);
}
