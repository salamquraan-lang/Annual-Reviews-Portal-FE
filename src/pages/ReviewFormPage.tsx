import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/FormControls';
import { ReviewEditor } from '../components/ReviewEditor';
import { ReviewReadOnly } from '../components/ReviewReadOnly';
import { ReviewStatusBadge } from '../components/ReviewStatusBadge';
import { useMyAssignments } from '../hooks/useMyWork';
import { useReviewForm } from '../hooks/useReviews';
import { formatDate } from '../utils/cycles';
import { REVIEW_TYPE_LABELS } from '../utils/questionBank';
import { lockNotice, nextToDo, reviewErrorMessage, revieweeLabel, visibilityNote } from '../utils/reviews';
import { parseIdParam } from '../utils/scoring';

/** The address can change from one review to the next without leaving this page, so the view starts again. */
export function ReviewFormPage() {
	const { assignmentId } = useParams();
	const id = parseIdParam(assignmentId);
	return <ReviewFormView key={id ?? 'invalid'} id={id} />;
}

function NotFoundState() {
	return (
		<div className="card center">
			<h1>Review not found</h1>
			<p className="muted">This review could not be found.</p>
			<Link to="/my-reviews">Back to my reviews</Link>
		</div>
	);
}

interface Lock {
	/** How many times the server locked this review while the page was open. Remounts the editor. */
	count: number;
	lostChanges: boolean;
	/** The form is loaded again after a lock. Until it is, the old form must not be shown as editable. */
	state: 'reloading' | 'reloaded' | 'failed';
}

function ReviewFormView({ id }: { id: number | null }) {
	const { user } = useAuth();
	const { data: form, isPending, isError, error, refetch } = useReviewForm(id);
	const [lock, setLock] = useState<Lock | null>(null);
	const [justSubmitted, setJustSubmitted] = useState(false);
	const doneRef = useRef<HTMLDivElement>(null);
	const myWork = useMyAssignments(justSubmitted);

	const reload = useCallback(async () => {
		const result = await refetch();
		setLock((current) => (current ? { ...current, state: result.isSuccess ? 'reloaded' : 'failed' } : current));
	}, [refetch]);

	const handleClosed = useCallback(
		(_code: string, lostChanges: boolean) => {
			setLock((current) => ({ count: (current?.count ?? 0) + 1, lostChanges, state: 'reloading' }));
			void reload();
		},
		[reload],
	);

	useEffect(() => {
		if (justSubmitted) doneRef.current?.focus();
	}, [justSubmitted]);

	// The server never says why a review is hidden, so neither does this page.
	if (id === null || (isError && error instanceof ApiError && error.status === 404)) return <NotFoundState />;
	if (isPending || lock?.state === 'reloading') return <p className="state-message">Loading the review…</p>;
	if (!form || lock?.state === 'failed') {
		return (
			<div className="state-message state-message--error">
				<p>{error ? reviewErrorMessage(error) : 'Could not load the review.'}</p>
				<button
					type="button"
					className="button"
					onClick={() => {
						setLock((current) => (current ? { ...current, state: 'reloading' } : current));
						void reload();
					}}
				>
					Try again
				</button>
			</div>
		);
	}

	const { assignment, cycle, reviewee, reviewer } = form;
	const about = reviewee.id === user?.id ? 'yourself' : reviewee.name;
	const notice = lockNotice(form, lock?.lostChanges ?? false);
	const next = justSubmitted && myWork.data ? nextToDo(myWork.data.items, assignment.id) : null;

	return (
		<>
			<p className="small">
				<Link to="/my-reviews">← My reviews</Link>
			</p>

			<div className="page-header">
				<h1>{REVIEW_TYPE_LABELS[assignment.reviewType]}</h1>
				<div className="page-header__actions">
					<ReviewStatusBadge status={assignment.status} overdue={assignment.overdue} />
				</div>
			</div>
			<p className="page-intro muted">
				About {about} · {cycle.name} · ends {formatDate(cycle.endDate)}
				{reviewer ? ` · Written by ${reviewer.name}` : ''}
			</p>

			{justSubmitted && (
				<div ref={doneRef} tabIndex={-1} className="review-done">
					<Alert kind="success">
						<strong>Your review was submitted.</strong> It can no longer be edited.
						<div className="review-done__links">
							{next && <Link to={`/reviews/${next.id}`}>Next review: {revieweeLabel(next, user?.id)}</Link>}
							<Link to="/my-reviews">Back to my reviews</Link>
						</div>
					</Alert>
				</div>
			)}

			{assignment.editable ? (
				<>
					{reviewer === null && (
						<Alert kind="info">{visibilityNote(assignment.reviewType, reviewee.name)}</Alert>
					)}
					{lock?.lostChanges && (
						<Alert kind="info">The review was locked for a moment. Changes you made after the last save were not kept.</Alert>
					)}
					<ReviewEditor
						key={`${assignment.id}-${lock?.count ?? 0}`}
						form={form}
						onClosed={handleClosed}
						onSubmitted={() => setJustSubmitted(true)}
					/>
				</>
			) : (
				<>
					{!justSubmitted && notice && <Alert kind="info">{notice}</Alert>}
					<ReviewReadOnly form={form} />
				</>
			)}
		</>
	);
}
