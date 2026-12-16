import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Badge } from '../components/Badge';
import { PeerManager } from '../components/PeerManager';
import { QueryError } from '../components/QueryError';
import { ReviewStatusBadge } from '../components/ReviewStatusBadge';
import { useCurrentCycle } from '../hooks/useCycles';
import { useTeamMember } from '../hooks/useTeam';
import { formatDateTime, parseIdParam } from '../utils/scoring';
import { actionLabel } from '../utils/reviews';

function NotFound() {
	return (
		<div className="card center">
			<h1>Person not found</h1>
			<p className="muted">This person is not one of your direct reports in this cycle.</p>
			<Link to="/team-reviews">Back to team reviews</Link>
		</div>
	);
}

/** One report: where their reviews stand, and who writes the peer reviews about them. */
export function TeamMemberPage() {
	const userId = parseIdParam(useParams().userId);
	const cycle = useCurrentCycle();
	const member = useTeamMember(cycle.data?.id, userId);

	if (userId === null) return <NotFound />;
	if (cycle.isPending) return <p className="state-message">Loading…</p>;
	if (cycle.isError) {
		return <QueryError error={cycle.error} fallback="Could not load the cycle." onRetry={() => void cycle.refetch()} />;
	}
	if (cycle.data === null) {
		return (
			<div className="card center">
				<h1>No review cycle is open</h1>
				<p className="muted">When HR opens a cycle, your team appears here.</p>
				<Link to="/team-reviews">Back to team reviews</Link>
			</div>
		);
	}
	if (member.isPending) return <p className="state-message">Loading…</p>;
	if (member.isError) {
		if (member.error instanceof ApiError && member.error.code === 'TEAM_MEMBER_NOT_FOUND') return <NotFound />;
		return <QueryError error={member.error} fallback="Could not load this person." onRetry={() => void member.refetch()} />;
	}

	const data = member.data;
	const name = data.user.name;
	const manager = data.manager;

	return (
		<>
			<p className="small">
				<Link to="/team-reviews">← Team reviews</Link>
			</p>

			<div className="page-header">
				<h1>{name}</h1>
				<div className="page-header__actions">
					{!data.user.isActive && <Badge tone="neutral">Inactive</Badge>}
					<span className="muted">{cycle.data.name}</span>
				</div>
			</div>

			<section className="card people-card" aria-labelledby="member-reviews-heading">
				<h2 id="member-reviews-heading">Reviews</h2>
				<ul className="peer-list">
					<li className="peer-row">
						<div className="peer-row__main">
							<span className="peer-row__name">Self review</span>
							<ReviewStatusBadge status={data.selfStatus} overdue={false} />
						</div>
						<div className="peer-row__actions">
							{data.selfStatus === 'submitted' ? (
								<Link to={`/reviews/${data.selfAssignmentId}`} className="button" aria-label={`Read the self review of ${name}`}>
									Read
								</Link>
							) : (
								<span className="muted small">You can read it after {name} submits it.</span>
							)}
						</div>
					</li>
					<li className="peer-row">
						{manager ? (
							<>
								<div className="peer-row__main">
									<span className="peer-row__name">Your review of {name}</span>
									<ReviewStatusBadge status={manager.status} overdue={false} />
									{manager.submittedAt && <span className="muted small">{formatDateTime(manager.submittedAt)}</span>}
								</div>
								<div className="peer-row__actions">
									<Link
										to={`/reviews/${manager.assignmentId}`}
										className={`button${manager.status === 'submitted' ? '' : ' button--primary'}`}
										aria-label={`${actionLabel(manager.status)} your review of ${name}`}
									>
										{actionLabel(manager.status)}
									</Link>
								</div>
							</>
						) : (
							<div className="peer-row__main">
								<span className="peer-row__name">Your review of {name}</span>
								<span className="muted small">There is none. You are not in this cycle.</span>
							</div>
						)}
					</li>
				</ul>
			</section>

			<PeerManager
				cycleId={cycle.data.id}
				reviewee={data.user}
				peers={data.peers.items}
				canChange
				readOnlyReason=""
				showDepartmentFilter={false}
			/>
		</>
	);
}
