import type { Page } from '../types/common';
import type {
	DiscardItem,
	Participant,
	ParticipantAssignment,
	ParticipantDetail,
	PeerCandidate,
	PeerGap,
	PeerItem,
	PeerList,
	RefreshChanges,
	RefreshResponse,
	TeamMember,
	TeamMemberDetail,
} from '../types/participants';
import { ApiError } from '../api/client';

export function pageOf<T>(items: T[], total = items.length, page = 1, pageSize = 20): Page<T> {
	return { items, page, pageSize, total };
}

export function makeParticipant(id: number, name: string, overrides: Partial<Participant> = {}): Participant {
	return {
		user: { id, name, isActive: true },
		department: { id: 3, name: 'Engineering' },
		manager: { id: 2, name: 'Ada Admin' },
		createdAt: '2026-12-01T08:00:00Z',
		...overrides,
	};
}

export function makeAssignment(id: number, overrides: Partial<ParticipantAssignment> = {}): ParticipantAssignment {
	return {
		id,
		reviewType: 'self',
		status: 'pending',
		submittedAt: null,
		reviewer: { id: 9, name: 'Eli Employee' },
		reviewee: { id: 9, name: 'Eli Employee' },
		...overrides,
	};
}

/** Eli (9) writes a self review, is reviewed by his manager and by two peers. */
export function makeDetail(overrides: Partial<ParticipantDetail> = {}): ParticipantDetail {
	return {
		...makeParticipant(9, 'Eli Employee'),
		assignmentsAsReviewer: [makeAssignment(101)],
		assignmentsAsReviewee: [
			makeAssignment(101),
			makeAssignment(102, { reviewType: 'manager', reviewer: { id: 2, name: 'Ada Admin' } }),
			makeAssignment(103, {
				reviewType: 'peer',
				status: 'submitted',
				submittedAt: '2026-12-05T09:00:00Z',
				reviewer: { id: 14, name: 'Dana Cohen' },
			}),
			makeAssignment(104, { reviewType: 'peer', status: 'draft', reviewer: { id: 15, name: 'Omar Aziz' } }),
		],
		...overrides,
	};
}

export function makePeerItem(assignmentId: number, id: number, name: string, status: PeerItem['status'] = 'pending'): PeerItem {
	return { assignmentId, peer: { id, name }, status };
}

export function makePeerList(items: PeerItem[]): PeerList {
	return { reviewee: { id: 9, name: 'Eli Employee' }, count: items.length, items };
}

export function makeTeamMember(id: number, name: string, overrides: Partial<TeamMember> = {}): TeamMember {
	return {
		user: { id, name, isActive: true },
		selfAssignmentId: id * 10 + 1,
		selfStatus: 'pending',
		manager: { assignmentId: id * 10 + 2, status: 'pending', submittedAt: null },
		peers: { chosen: 0, submitted: 0 },
		...overrides,
	};
}

export function makeTeamDetail(overrides: Partial<TeamMemberDetail> = {}): TeamMemberDetail {
	return {
		user: { id: 9, name: 'Eli Employee', isActive: true },
		selfAssignmentId: 91,
		selfStatus: 'pending',
		manager: { assignmentId: 92, status: 'pending', submittedAt: null },
		peers: {
			chosen: 2,
			submitted: 1,
			items: [makePeerItem(103, 14, 'Dana Cohen', 'submitted'), makePeerItem(104, 15, 'Omar Aziz', 'draft')],
		},
		...overrides,
	};
}

export function makeCandidate(id: number, name: string, department = 'Engineering'): PeerCandidate {
	return { user: { id, name }, department: { id: 3, name: department } };
}

export function makeGap(id: number, name: string, overrides: Partial<PeerGap> = {}): PeerGap {
	return {
		user: { id, name },
		department: { id: 3, name: 'Engineering' },
		manager: { id: 2, name: 'Ada Admin' },
		peerCount: 1,
		missing: 2,
		...overrides,
	};
}

export function makeChanges(overrides: Partial<RefreshChanges> = {}): RefreshChanges {
	return { department: null, manager: null, createdAssignmentIds: [], removedAssignmentIds: [], ...overrides };
}

export function makeRefresh(changes: RefreshChanges): RefreshResponse {
	return { ...makeDetail(), changes };
}

export function makeDiscard(assignmentId: number, overrides: Partial<DiscardItem> = {}): DiscardItem {
	return {
		assignmentId,
		reviewType: 'peer',
		status: 'draft',
		reviewer: { id: 15, name: 'Omar Aziz' },
		reviewee: { id: 9, name: 'Eli Employee' },
		...overrides,
	};
}

/** The 409 the server sends when a refresh would discard started work. The details are an array. */
export function discardRequired(items: DiscardItem[]): ApiError {
	return new ApiError(409, 'DISCARD_NOT_CONFIRMED', 'Some reviews will be discarded. Confirm to continue.', items as never);
}
