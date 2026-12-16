import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { PeerCountBadge } from '../components/PeerCountBadge';
import { QueryError } from '../components/QueryError';
import { ReviewStatusBadge } from '../components/ReviewStatusBadge';
import { TeamSummaryTiles } from '../components/TeamSummaryTiles';
import { useCurrentCycle } from '../hooks/useCycles';
import { useListParams } from '../hooks/useListParams';
import { useTeam } from '../hooks/useTeam';
import type { TeamMember } from '../types/participants';
import { formatDate } from '../utils/cycles';
import { peerSummary } from '../utils/peers';
import { SEARCH_MAX_LENGTH, actionLabel } from '../utils/reviews';
import {
	TEAM_SEARCH_MIN,
	countTeam,
	filterTeam,
	hasTeamFilters,
	nextManagerReview,
	parseTeamFilters,
} from '../utils/team';

/** What is left to do for my reports: my reviews, and their peers (U19). */
export function TeamReviewsPage() {
	const { searchParams, change, clear } = useListParams();
	const filters = parseTeamFilters(searchParams);
	const cycle = useCurrentCycle();
	const team = useTeam(cycle.data?.id);
	const items = team.data?.items ?? [];
	const next = nextManagerReview(items);

	return (
		<>
			<div className="page-header">
				<h1>Team reviews</h1>
				{next?.manager && (
					<div className="page-header__actions">
						<Link to={`/reviews/${next.manager.assignmentId}`} className="button button--primary">
							Write next review
						</Link>
					</div>
				)}
			</div>

			{cycle.isPending && <p className="state-message">Loading…</p>}
			{cycle.isError && <QueryError error={cycle.error} fallback="Could not load the cycle." onRetry={() => void cycle.refetch()} />}

			{cycle.data === null && (
				<div className="card center">
					<h2>No review cycle is open</h2>
					<p className="muted">When HR opens a cycle, your team and their reviews appear here.</p>
				</div>
			)}

			{cycle.data && (
				<>
					<p className="page-intro muted">
						{cycle.data.name} · ends {formatDate(cycle.data.endDate)}
					</p>

					{team.isPending && <p className="state-message">Loading your team…</p>}
					{team.isError && (
						<QueryError error={team.error} fallback="Could not load your team." onRetry={() => void team.refetch()} />
					)}

					{team.data && items.length === 0 && (
						<div className="card center">
							<h2>No direct reports</h2>
							<p className="muted">You have no direct reports in this cycle.</p>
						</div>
					)}

					{team.data && items.length > 0 && (
						<>
							<TeamSummaryTiles
								counts={countTeam(items)}
								active={filters.show}
								onSelect={(show) => change({ show })}
							/>

							{(items.length >= TEAM_SEARCH_MIN || hasTeamFilters(filters)) && (
								<div className="toolbar">
									{(items.length >= TEAM_SEARCH_MIN || filters.q !== '') && (
										<label className="toolbar__field toolbar__search-input">
											<span className="visually-hidden">Search by name</span>
											<input
												type="search"
												placeholder="Search by name"
												maxLength={SEARCH_MAX_LENGTH}
												value={filters.q}
												onChange={(e) => change({ q: e.target.value }, true)}
											/>
										</label>
									)}
									{hasTeamFilters(filters) && (
										<button type="button" className="button" onClick={clear}>
											Clear filters
										</button>
									)}
								</div>
							)}

							<TeamTable items={filterTeam(items, filters)} total={items.length} filtered={hasTeamFilters(filters)} onClear={clear} />
						</>
					)}
				</>
			)}
		</>
	);
}

interface TeamTableProps {
	items: TeamMember[];
	total: number;
	filtered: boolean;
	onClear: () => void;
}

function TeamTable({ items, total, filtered, onClear }: TeamTableProps) {
	return (
		<>
			<p className="toolbar__count" aria-live="polite">
				{filtered ? `Showing ${items.length} of ${total} reports` : `${total} ${total === 1 ? 'report' : 'reports'}`}
			</p>

			{items.length === 0 ? (
				<div className="card center">
					<p>No one matches your filters.</p>
					<button type="button" className="button" onClick={onClear}>
						Clear filters
					</button>
				</div>
			) : (
				<div className="table-wrap">
					<table className="table people-table">
						<caption className="visually-hidden">Your direct reports and the state of their reviews</caption>
						<thead>
							<tr>
								<th scope="col">Person</th>
								<th scope="col">Self review</th>
								<th scope="col">My review</th>
								<th scope="col">Peers</th>
								<th scope="col">
									<span className="visually-hidden">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{items.map((member) => {
								const name = member.user.name;
								return (
									<tr key={member.user.id}>
										<td>
											<Link to={`/team-reviews/${member.user.id}`}>{name}</Link>{' '}
											{!member.user.isActive && <Badge tone="neutral">Inactive</Badge>}
										</td>
										<td>
											<div className="cell-row">
												<ReviewStatusBadge status={member.selfStatus} overdue={false} />
												{member.selfStatus === 'submitted' && (
													<Link to={`/reviews/${member.selfAssignmentId}`} aria-label={`Read the self review of ${name}`}>
														Read
													</Link>
												)}
											</div>
										</td>
										<td>
											{member.manager ? (
												<div className="cell-row">
													<ReviewStatusBadge status={member.manager.status} overdue={false} />
													<Link
														to={`/reviews/${member.manager.assignmentId}`}
														className={`button${member.manager.status === 'submitted' ? '' : ' button--primary'}`}
														aria-label={`${actionLabel(member.manager.status)} your review of ${name}`}
													>
														{actionLabel(member.manager.status)}
													</Link>
												</div>
											) : (
												<span className="muted small">None. You are not in this cycle.</span>
											)}
										</td>
										<td>
											<div className="cell-row">
												<span>{peerSummary(member.peers.chosen, member.peers.submitted)}</span>
												{member.user.isActive && <PeerCountBadge chosen={member.peers.chosen} />}
											</div>
										</td>
										<td>
											<div className="table__actions">
												<Link to={`/team-reviews/${member.user.id}`} className="button" aria-label={`Manage peers of ${name}`}>
													Manage peers
												</Link>
											</div>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
		</>
	);
}
