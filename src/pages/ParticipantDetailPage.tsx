import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AssignmentTable } from '../components/AssignmentTable';
import { Badge } from '../components/Badge';
import { CycleGate } from '../components/CycleGate';
import { PeerManager } from '../components/PeerManager';
import { QueryError } from '../components/QueryError';
import { RefreshParticipantDialog } from '../components/RefreshParticipantDialog';
import { useParticipant } from '../hooks/useParticipants';
import type { Cycle } from '../types/cycles';
import { peerItemsFromAssignments } from '../utils/peers';
import { historyPath, participantRecordKey } from '../utils/audit';
import { formatDay } from '../utils/participants';
import { parseIdParam } from '../utils/scoring';

export function ParticipantDetailPage() {
	return (
		<CycleGate
			title="Participant"
			back={(cycle) => ({ to: `/cycles/${cycle.id}/participants`, label: 'Participants' })}
		>
			{(cycle) => <ParticipantContent cycle={cycle} />}
		</CycleGate>
	);
}

function NotFound({ cycleId }: { cycleId: number }) {
	return (
		<div className="card center">
			<h2>Person not found</h2>
			<p className="muted">This person does not take part in this cycle.</p>
			<Link to={`/cycles/${cycleId}/participants`}>Back to participants</Link>
		</div>
	);
}

function ParticipantContent({ cycle }: { cycle: Cycle }) {
	const { user: me } = useAuth();
	const userId = parseIdParam(useParams().userId);
	const { data, isPending, isError, error, refetch } = useParticipant(cycle.id, userId);
	const [refreshing, setRefreshing] = useState(false);

	if (userId === null) return <NotFound cycleId={cycle.id} />;
	if (isPending) return <p className="state-message">Loading…</p>;
	if (isError) {
		if (error instanceof ApiError && error.code === 'PARTICIPANT_NOT_FOUND') return <NotFound cycleId={cycle.id} />;
		return <QueryError error={error} fallback="Could not load this person." onRetry={() => void refetch()} />;
	}

	const isMe = data.user.id === me?.id;
	const isOpen = cycle.status === 'open';
	const base = `/cycles/${cycle.id}`;

	return (
		<>
			<section className="card people-card" aria-labelledby="participant-heading">
				<div className="peer-header">
					<h2 id="participant-heading">{data.user.name}</h2>
					{!data.user.isActive && <Badge tone="neutral">Inactive</Badge>}
					{isMe && <Badge tone="info">You</Badge>}
				</div>
				<dl className="details">
					<dt>Department</dt>
					<dd>{data.department.name}</dd>
					<dt>Manager</dt>
					<dd>
						{data.manager ? (
							<Link to={`${base}/participants/${data.manager.id}`}>{data.manager.name}</Link>
						) : (
							<span className="muted">No manager</span>
						)}
					</dd>
					<dt>Joined</dt>
					<dd>{formatDay(data.createdAt)}</dd>
					<dt>History</dt>
					<dd>
						<Link to={historyPath('cycle_participants', participantRecordKey(cycle.id, data.user.id))}>
							Changes to this person in this cycle
						</Link>
					</dd>
				</dl>
				<p className="muted small">
					Department and manager are the snapshot from the day the cycle opened. Refresh copies today's values.
				</p>
				{isOpen ? (
					<button type="button" className="button" onClick={() => setRefreshing(true)}>
						Refresh from current data
					</button>
				) : (
					<p className="muted small">The snapshot can only be refreshed while the cycle is open.</p>
				)}
			</section>

			{isMe && (
				<p className="muted small">
					Peer and upward reviews written about you are hidden from you. This is also true for admins.
				</p>
			)}

			<PeerManager
				cycleId={cycle.id}
				reviewee={data.user}
				peers={peerItemsFromAssignments(data.assignmentsAsReviewee)}
				canChange={isOpen && !isMe}
				readOnlyReason={
					isMe ? 'You cannot choose your own peers.' : 'Peers can only change while the cycle is open.'
				}
				showDepartmentFilter
			/>

			<section aria-labelledby="writes-heading" className="people-section">
				<h2 id="writes-heading">Reviews {data.user.name} writes</h2>
				{data.assignmentsAsReviewer.length === 0 ? (
					<p className="muted">No reviews to write.</p>
				) : (
					<AssignmentTable
						cycleId={cycle.id}
						items={data.assignmentsAsReviewer}
						columns="reviewee"
						userId={me?.id}
						caption={`Reviews written by ${data.user.name}`}
					/>
				)}
			</section>

			<section aria-labelledby="about-heading" className="people-section">
				<h2 id="about-heading">Reviews about {data.user.name}</h2>
				{data.assignmentsAsReviewee.length === 0 ? (
					<p className="muted">No reviews about this person.</p>
				) : (
					<AssignmentTable
						cycleId={cycle.id}
						items={data.assignmentsAsReviewee}
						columns="reviewer"
						userId={me?.id}
						caption={`Reviews written about ${data.user.name}`}
					/>
				)}
			</section>

			{refreshing && (
				<RefreshParticipantDialog cycleId={cycle.id} person={data.user} onClose={() => setRefreshing(false)} />
			)}
		</>
	);
}
