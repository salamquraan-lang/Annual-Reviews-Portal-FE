import { memo } from 'react';
import type { AnswerDraft, ReviewQuestion } from '../types/reviews';
import { COMMENT_MAX, countCodePoints } from '../utils/reviews';
import { RatingInput } from './RatingInput';

interface ReviewQuestionFieldProps {
	/** Place in the whole form, from 1. */
	number: number;
	question: ReviewQuestion;
	answer: AnswerDraft;
	/** Show the "choose a rating" error (after a submit try). */
	missing: boolean;
	tooLong: boolean;
	onRating: (questionId: number, rating: number | null) => void;
	onComment: (questionId: number, comment: string) => void;
}

/** One editable question: a required rating with an optional comment, or an optional written answer. */
export const ReviewQuestionField = memo(function ReviewQuestionField({
	number,
	question,
	answer,
	missing,
	tooLong,
	onRating,
	onComment,
}: ReviewQuestionFieldProps) {
	const isRating = question.kind === 'rating';
	const textId = `question-${question.id}-text`;
	const errorId = `question-${question.id}-error`;
	const commentId = `question-${question.id}-comment`;
	const counterId = `question-${question.id}-counter`;

	const showCounter = answer.comment.length > COMMENT_MAX * 0.9;
	const length = showCounter ? countCodePoints(answer.comment.trim()) : 0;

	return (
		<div
			id={`question-${question.id}`}
			className={`review-question${missing || tooLong ? ' review-question--problem' : ''}`}
		>
			<div className="review-question__head">
				<span className="review-question__number" aria-hidden="true">
					{number}.
				</span>
				<p className="review-question__text" id={textId}>
					{question.text}
				</p>
				<span className="review-tag">{isRating ? 'Required' : 'Optional'}</span>
			</div>

			{isRating && (
				<>
					<RatingInput
						name={`rating-${question.id}`}
						labelledBy={textId}
						describedBy={missing ? errorId : undefined}
						value={answer.rating}
						invalid={missing}
						onChange={(value) => onRating(question.id, value)}
					/>
					{missing && (
						<p className="field__error" id={errorId}>
							Choose a rating from 1 to 5.
						</p>
					)}
				</>
			)}

			<div className={`field review-comment${tooLong ? ' field--error' : ''}`}>
				{isRating && <label htmlFor={commentId}>Comment (optional)</label>}
				<textarea
					id={commentId}
					rows={3}
					value={answer.comment}
					aria-labelledby={isRating ? undefined : textId}
					aria-describedby={showCounter ? counterId : undefined}
					aria-invalid={tooLong}
					onChange={(e) => onComment(question.id, e.target.value)}
				/>
				{showCounter && (
					<p className={tooLong ? 'field__error' : 'field__hint'} id={counterId}>
						{tooLong
							? `${length.toLocaleString('en-US')} / ${COMMENT_MAX.toLocaleString('en-US')}. Shorten it by ${(length - COMMENT_MAX).toLocaleString('en-US')} to save it.`
							: `${length.toLocaleString('en-US')} / ${COMMENT_MAX.toLocaleString('en-US')}`}
					</p>
				)}
			</div>
		</div>
	);
});
