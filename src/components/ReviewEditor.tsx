import { useState } from 'react';
import { ApiError } from '../api/client';
import { useReviewDraft } from '../hooks/useReviewDraft';
import { useSubmitReview } from '../hooks/useReviewMutations';
import type { ReviewForm } from '../types/reviews';
import {
	flattenQuestions,
	isLockError,
	missingRatingIds,
	ratingProgress,
	reviewErrorMessage,
	sectionProgress,
	toDraft,
	visibilityNote,
} from '../utils/reviews';
import { Alert } from './FormControls';
import { ReviewActionBar } from './ReviewActionBar';
import { ReviewQuestionField } from './ReviewQuestionField';
import { SubmitReviewDialog } from './SubmitReviewDialog';

interface ReviewEditorProps {
	form: ReviewForm;
	/** The server says the review is locked. The page loads it again, read-only. */
	onClosed: (code: string, lostChanges: boolean) => void;
	onSubmitted: () => void;
}

/** Moves the focus to the first control of a question, or to its comment box. */
function focusQuestion(questionId: number, selector: string) {
	const block = document.getElementById(`question-${questionId}`);
	if (!block) return;
	block.scrollIntoView?.({ block: 'center' });
	block.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}

/**
 * The form the reviewer fills in. It reads the form once (E4): later loads change only the flags,
 * so nothing the person typed is overwritten.
 */
export function ReviewEditor({ form, onClosed, onSubmitted }: ReviewEditorProps) {
	const [snapshot] = useState(() => {
		const questions = flattenQuestions(form.sections);
		return {
			sections: form.sections,
			questions,
			initial: toDraft(form.sections),
			numbers: new Map(questions.map((q, index) => [q.id, index + 1])),
		};
	});

	const draft = useReviewDraft({
		assignmentId: form.assignment.id,
		questions: snapshot.questions,
		initial: snapshot.initial,
		onClosed,
	});
	const submit = useSubmitReview(form.assignment.id);

	const [tried, setTried] = useState(false);
	const [confirming, setConfirming] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	const progress = ratingProgress(snapshot.questions, draft.draft);
	const missing = missingRatingIds(snapshot.questions, draft.draft);
	const missingSet = new Set(missing);
	const tooLongSet = new Set(draft.tooLongIds);

	function goToMissing(ids: number[]) {
		if (ids[0] !== undefined) focusQuestion(ids[0], 'input[type="radio"]');
	}

	function handleSubmitClick() {
		setSubmitError(null);
		setTried(true);
		if (draft.tooLongIds.length > 0) {
			focusQuestion(draft.tooLongIds[0], 'textarea');
			return;
		}
		if (missing.length > 0) {
			goToMissing(missing);
			return;
		}
		setConfirming(true);
	}

	async function confirmSubmit(canRetry = true): Promise<void> {
		setSubmitting(true);
		setSubmitError(null);
		try {
			const saved = await draft.flush();
			if (!saved) {
				setSubmitError('Your answers could not be saved, so the review was not submitted. Fix the problem shown at the top and try again.');
				return;
			}
			await submit.mutateAsync();
			setConfirming(false);
			onSubmitted();
		} catch (err) {
			if (isLockError(err)) {
				onClosed(err.code, false);
				return;
			}
			if (err instanceof ApiError && err.code === 'REVIEW_INCOMPLETE') {
				if (missing.length > 0) {
					setConfirming(false);
					goToMissing(missing);
					return;
				}
				if (canRetry) {
					// Every rating is filled here, so the server is missing saved rows. Send them all again.
					await draft.resendAll();
					await confirmSubmit(false);
					return;
				}
				setSubmitError('The server could not find all your ratings. Reload the page and try again.');
				return;
			}
			if (err instanceof ApiError && err.code === 'TRY_AGAIN' && canRetry) {
				await confirmSubmit(false);
				return;
			}
			setSubmitError(reviewErrorMessage(err));
		} finally {
			setSubmitting(false);
		}
	}

	const visibility = form.reviewer === null ? visibilityNote(form.assignment.reviewType, form.reviewee.name) : '';

	return (
		<>
			<p className="muted small review-scale">Rate each statement from 1 (lowest) to 5 (highest).</p>

			<ReviewActionBar
				progress={progress}
				state={draft.state}
				tooLongCount={draft.tooLongIds.length}
				missingCount={tried ? missing.length : null}
				busy={submitting}
				onSaveDraft={() => void draft.flush()}
				onSubmit={handleSubmitClick}
				onGoToMissing={() => goToMissing(missing)}
				onRetry={() => void draft.flush()}
			/>

			{tried && missing.length > 0 && (
				<Alert>
					{missing.length === 1
						? '1 rating still needs an answer. It is marked below.'
						: `${missing.length} ratings still need an answer. They are marked below.`}
				</Alert>
			)}
			{tried && draft.tooLongIds.length > 0 && (
				<Alert>
					{draft.tooLongIds.length === 1 ? '1 comment is' : `${draft.tooLongIds.length} comments are`} too long. Shorten{' '}
					{draft.tooLongIds.length === 1 ? 'it' : 'them'} to save and submit.
				</Alert>
			)}

			{snapshot.questions.length === 0 && <p className="state-message">This review has no questions.</p>}

			{snapshot.sections.map((section) => {
				const sectionStats = sectionProgress(section, draft.draft);
				return (
					<section key={section.criterion.id} className="review-section" aria-labelledby={`section-${section.criterion.id}`}>
						<div className="review-section__header">
							<h2 id={`section-${section.criterion.id}`}>{section.criterion.name}</h2>
							{sectionStats.total > 0 && (
								<span className="muted small">
									{sectionStats.rated} of {sectionStats.total} rated
								</span>
							)}
						</div>
						{section.questions.map((question) => (
							<ReviewQuestionField
								key={question.id}
								number={snapshot.numbers.get(question.id) ?? 0}
								question={question}
								answer={draft.draft[question.id] ?? { rating: null, comment: '' }}
								missing={tried && missingSet.has(question.id)}
								tooLong={tooLongSet.has(question.id)}
								onRating={draft.setRating}
								onComment={draft.setComment}
							/>
						))}
					</section>
				);
			})}

			{confirming && (
				<SubmitReviewDialog
					progress={progress}
					visibility={visibility}
					isPending={submitting}
					error={submitError}
					onConfirm={() => void confirmSubmit()}
					onClose={() => {
						if (submitting) return;
						setConfirming(false);
						setSubmitError(null);
					}}
				/>
			)}
			{!confirming && submitError && <Alert>{submitError}</Alert>}
		</>
	);
}
