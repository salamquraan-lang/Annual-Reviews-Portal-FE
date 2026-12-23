import type { TeamShow } from '../utils/team';
import { TEAM_SHOW_LABELS, type countTeam } from '../utils/team';

interface TeamSummaryTilesProps {
	counts: ReturnType<typeof countTeam>;
	active: TeamShow | undefined;
	onSelect: (show: TeamShow | undefined) => void;
}

/** What is left, at a glance. Each tile is also a filter (U8). */
export function TeamSummaryTiles({ counts, active, onSelect }: TeamSummaryTilesProps) {
	const tiles: { show: TeamShow | undefined; label: string; count: number }[] = [
		{ show: undefined, label: 'Reports', count: counts.all },
		{ show: 'review', label: TEAM_SHOW_LABELS.review, count: counts.review },
		{ show: 'peers', label: TEAM_SHOW_LABELS.peers, count: counts.peers },
	];

	return (
		<div className="review-tiles" role="group" aria-label="Filter your team">
			{tiles.map((tile) => (
				<button
					key={tile.label}
					type="button"
					className="review-tile"
					aria-pressed={active === tile.show}
					onClick={() => onSelect(tile.show)}
				>
					<span className="review-tile__count">{tile.count}</span>
					<span className="review-tile__label">{tile.label}</span>
				</button>
			))}
		</div>
	);
}
