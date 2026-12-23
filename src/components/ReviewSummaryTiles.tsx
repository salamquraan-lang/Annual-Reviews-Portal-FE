import type { ReviewStatusFilter } from '../types/reviews';
import { STATUS_FILTER_LABELS, type countAssignments } from '../utils/reviews';

interface ReviewSummaryTilesProps {
	counts: ReturnType<typeof countAssignments>;
	active: ReviewStatusFilter | undefined;
	onSelect: (status: ReviewStatusFilter | undefined) => void;
}

/** The workload at a glance. Each tile is also a status filter (U8). */
export function ReviewSummaryTiles({ counts, active, onSelect }: ReviewSummaryTilesProps) {
	const tiles: { status: ReviewStatusFilter | undefined; label: string; count: number }[] = [
		{ status: undefined, label: 'All', count: counts.all },
		{ status: 'todo', label: STATUS_FILTER_LABELS.todo, count: counts.todo },
		{ status: 'submitted', label: STATUS_FILTER_LABELS.submitted, count: counts.submitted },
	];
	// Overdue appears only when it can matter (U7).
	if (counts.overdue > 0 || active === 'overdue') {
		tiles.push({ status: 'overdue', label: STATUS_FILTER_LABELS.overdue, count: counts.overdue });
	}

	return (
		<div className="review-tiles" role="group" aria-label="Filter by status">
			{tiles.map((tile) => (
				<button
					key={tile.label}
					type="button"
					className={`review-tile${tile.status === 'overdue' ? ' review-tile--overdue' : ''}`}
					aria-pressed={active === tile.status}
					onClick={() => onSelect(tile.status)}
				>
					<span className="review-tile__count">{tile.count}</span>
					<span className="review-tile__label">{tile.label}</span>
				</button>
			))}
		</div>
	);
}
