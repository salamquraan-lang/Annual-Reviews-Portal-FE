import type { SaveState } from '../hooks/useReviewDraft';
import { COMMENT_MAX, formatSavedTime } from '../utils/reviews';

interface SaveStatusProps {
	state: SaveState;
	tooLongCount: number;
	onRetry: () => void;
}

function text(state: SaveState, tooLongCount: number): string {
	switch (state.kind) {
		case 'saving':
			return 'Saving…';
		case 'saved':
			return state.savedAt ? `All changes saved at ${formatSavedTime(state.savedAt)}` : 'All changes saved';
		case 'error':
			return `Not saved. ${state.message ?? ''}`.trim();
		case 'paused':
			return 'Saving paused for a minute (too many saves). Your text is kept.';
		case 'dirty': {
			const base = 'Unsaved changes. Saving shortly…';
			if (tooLongCount === 0) return base;
			const limit = COMMENT_MAX.toLocaleString('en-US');
			const what = tooLongCount === 1 ? '1 comment is' : `${tooLongCount} comments are`;
			return `${base} ${what} over ${limit} characters and will not be saved.`;
		}
		default:
			return 'Changes are saved automatically.';
	}
}

/** The save state, always visible (U2). Announced politely to screen readers. */
export function SaveStatus({ state, tooLongCount, onRetry }: SaveStatusProps) {
	return (
		<div className={`save-status save-status--${state.kind}`}>
			<span role="status" aria-live="polite">
				{text(state, tooLongCount)}
			</span>
			{state.kind === 'error' && (
				<>
					{' '}
					<button type="button" className="link-button" onClick={onRetry}>
						Retry
					</button>
				</>
			)}
			{state.kind === 'paused' && (
				<>
					{' '}
					<button type="button" className="link-button" onClick={onRetry}>
						Save now
					</button>
				</>
			)}
		</div>
	);
}
