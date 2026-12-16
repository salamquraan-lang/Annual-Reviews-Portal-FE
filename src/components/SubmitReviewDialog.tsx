import type { Progress } from '../utils/reviews';
import { ConfirmDialog } from './ConfirmDialog';

interface SubmitReviewDialogProps {
	progress: Progress;
	/** Who can read the review (U13). */
	visibility: string;
	isPending: boolean;
	error?: string | null;
	onConfirm: () => void;
	onClose: () => void;
}

/** The one confirmation: submitting cannot be undone (U5). Saving a draft never asks. */
export function SubmitReviewDialog({ progress, visibility, isPending, error, onConfirm, onClose }: SubmitReviewDialogProps) {
	const comments = progress.commented === 1 ? '1 comment' : `${progress.commented} comments`;
	return (
		<ConfirmDialog
			title="Submit this review?"
			confirmLabel="Submit review"
			busyLabel="Submitting…"
			isPending={isPending}
			error={error}
			onConfirm={onConfirm}
			onClose={onClose}
		>
			<p>
				You rated {progress.rated} of {progress.total} questions
				{progress.commented > 0 ? ` and wrote ${comments}` : ''}.
			</p>
			<p>
				<strong>You cannot change this review after you submit it.</strong>
			</p>
			<p className="muted small">{visibility}</p>
		</ConfirmDialog>
	);
}
