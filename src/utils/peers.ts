import type { AssignmentStatus } from '../types/reviews';
import type {
	ParticipantAssignment,
	ParticipantDetail,
	PeerItem,
	PeerList,
	TeamMemberDetail,
} from '../types/participants';

/** Three peers are expected (P5). Nothing enforces it, so it is only ever a warning (U20). */
export const MIN_PEERS = 3;

export function peersMissing(chosen: number): number {
	return Math.max(0, MIN_PEERS - chosen);
}

/** "2 chosen, 1 submitted". */
export function peerSummary(chosen: number, submitted: number): string {
	if (chosen === 0) return 'None chosen';
	return `${chosen} chosen, ${submitted} submitted`;
}

export function peerWarning(chosen: number): string | null {
	const missing = peersMissing(chosen);
	if (missing === 0) return null;
	return `Needs ${missing} more`;
}

/** Explains the 3 (U21). Peer scores need three submitted reviews (R6). */
export const PEER_HELP = 'Choose at least 3 peers. A peer score counts only when 3 peers have submitted.';

/** Who is left out of the picker. The server never says it (U21). */
export const NOT_LISTED_NOTE =
	'Not listed: the person, their manager, their direct reports, people who are already chosen and people who are not active.';

/** A submitted review is never removed (P6). */
export function canRemovePeer(status: AssignmentStatus): boolean {
	return status !== 'submitted';
}

/** A started draft is lost when the peer is removed. A review nobody started is not (U30). */
export function removeNeedsConfirm(status: AssignmentStatus): boolean {
	return status === 'draft';
}

export function submittedCount(items: PeerItem[]): number {
	return items.filter((item) => item.status === 'submitted').length;
}

/** The peers of a person, from the reviews written about them. The server has no call that lists them (E17). */
export function peerItemsFromAssignments(assignments: ParticipantAssignment[]): PeerItem[] {
	return assignments
		.filter((item) => item.reviewType === 'peer')
		.map((item) => ({ assignmentId: item.id, peer: item.reviewer, status: item.status }))
		.sort((a, b) => a.peer.name.localeCompare(b.peer.name) || a.assignmentId - b.assignmentId);
}

export function applyPeerListToMember(member: TeamMemberDetail, list: PeerList): TeamMemberDetail {
	return {
		...member,
		peers: { chosen: list.items.length, submitted: submittedCount(list.items), items: list.items },
	};
}

/** Replaces the peer reviews in the detail and keeps the others. The server order (by id) is kept. */
export function applyPeerListToDetail(detail: ParticipantDetail, list: PeerList): ParticipantDetail {
	const existing = new Map(
		detail.assignmentsAsReviewee.filter((item) => item.reviewType === 'peer').map((item) => [item.id, item]),
	);
	const others = detail.assignmentsAsReviewee.filter((item) => item.reviewType !== 'peer');
	const peers: ParticipantAssignment[] = list.items.map(
		(item) =>
			existing.get(item.assignmentId) ?? {
				id: item.assignmentId,
				reviewType: 'peer',
				status: item.status,
				submittedAt: null,
				reviewer: item.peer,
				reviewee: list.reviewee,
			},
	);
	return {
		...detail,
		assignmentsAsReviewee: [...others, ...peers].sort((a, b) => a.id - b.id),
	};
}
