import type { SaveState } from '../hooks/useReviewDraft';
import type { Progress } from '../utils/reviews';
import { SaveStatus } from './SaveStatus';

interface ReviewActionBarProps {
	progress: Progress;
	state: SaveState;
	tooLongCount: number;
	/** Number of ratings still missing after a submit try. Null before that. */
	missingCount: number | null;
	busy: boolean;
	onSaveDraft: () => void;
	onSubmit: () => void;
	onGoToMissing: () => void;
	onRetry: () => void;
}

/** Stays at the top while scrolling: progress, save state and the two actions (U2, U3). */
export function ReviewActionBar({
	progress,
	state,
	tooLongCount,
	missingCount,
	busy,
	onSaveDraft,
	onSubmit,
	onGoToMissing,
	onRetry,
}: ReviewActionBarProps) {
	return (
		<div className="review-bar" role="region" aria-label="Review progress and actions">
			<div className="review-bar__info">
				<div className="review-progress">
					{progress.total === 0 ? (
						<span>No ratings in this review</span>
					) : (
						<>
							<span>
								{progress.rated} of {progress.total} ratings
							</span>
							<progress max={progress.total} value={progress.rated} aria-label="Ratings done" />
						</>
					)}
				</div>
				<SaveStatus state={state} tooLongCount={tooLongCount} onRetry={onRetry} />
			</div>
			<div className="review-bar__actions">
				{missingCount !== null && missingCount > 0 && (
					<button type="button" className="button" onClick={onGoToMissing}>
						Go to next missing rating ({missingCount})
					</button>
				)}
				<button type="button" className="button" onClick={onSaveDraft} disabled={busy}>
					Save draft
				</button>
				<button type="button" className="button button--primary" onClick={onSubmit} disabled={busy}>
					Submit review
				</button>
			</div>
		</div>
	);
}
