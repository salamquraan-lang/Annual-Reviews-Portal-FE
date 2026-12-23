import type { ReviewType } from './questionBank';
import type { AssignmentStatus, UserRef } from './reviews';

export interface UserState extends UserRef {
	isActive: boolean;
}

export interface DepartmentRef {
	id: number;
	name: string;
}

/** One person in a cycle. Department and manager are the snapshot from the day the cycle opened. */
export interface Participant {
	user: UserState;
	department: DepartmentRef;
	manager: UserRef | null;
	createdAt: string;
}

export interface ParticipantAssignment {
	id: number;
	reviewType: ReviewType;
	status: AssignmentStatus;
	submittedAt: string | null;
	reviewer: UserRef;
	reviewee: UserRef;
}

export interface ParticipantDetail extends Participant {
	assignmentsAsReviewer: ParticipantAssignment[];
	assignmentsAsReviewee: ParticipantAssignment[];
}

export interface DepartmentChange {
	from: DepartmentRef;
	to: DepartmentRef;
}

export interface ManagerChange {
	from: UserRef | null;
	to: UserRef | null;
}

export interface RefreshChanges {
	/** Null when that part did not change. */
	department: DepartmentChange | null;
	manager: ManagerChange | null;
	createdAssignmentIds: number[];
	removedAssignmentIds: number[];
}

export interface RefreshResponse extends ParticipantDetail {
	changes: RefreshChanges;
}

/** One review the server will discard. It comes in the details of a 409 DISCARD_NOT_CONFIRMED. */
export interface DiscardItem {
	assignmentId: number;
	reviewType: ReviewType;
	status: AssignmentStatus;
	reviewer: UserRef;
	reviewee: UserRef;
}

export interface ParticipantListParams {
	departmentId?: number;
	managerId?: number;
	search?: string;
	page?: number;
	pageSize?: number;
}

export interface AssignmentListParams {
	reviewType?: ReviewType;
	status?: AssignmentStatus;
	reviewerId?: number;
	revieweeId?: number;
	userId?: number;
	departmentId?: number;
	page?: number;
	pageSize?: number;
}

// ---- Peers ----

export interface PeerItem {
	assignmentId: number;
	peer: UserRef;
	status: AssignmentStatus;
}

/** The answer of choosing and removing a peer: the whole list after the change. */
export interface PeerList {
	reviewee: UserRef;
	count: number;
	items: PeerItem[];
}

export interface PeerCandidate {
	user: UserRef;
	department: DepartmentRef;
}

export interface CandidateParams {
	search?: string;
	departmentId?: number;
	page?: number;
	pageSize?: number;
}

export interface PeerGap {
	user: UserRef;
	department: DepartmentRef;
	manager: UserRef;
	peerCount: number;
	/** How many peers are still needed to reach three. */
	missing: number;
}

export interface PeerGapParams {
	departmentId?: number;
	managerId?: number;
	page?: number;
	pageSize?: number;
}

// ---- Team (the manager's view) ----

export interface TeamManagerReview {
	assignmentId: number;
	status: AssignmentStatus;
	submittedAt: string | null;
}

export interface TeamMember {
	user: UserState;
	selfAssignmentId: number;
	selfStatus: AssignmentStatus;
	/** The review the manager writes about this person. Null when the manager is not in the cycle. */
	manager: TeamManagerReview | null;
	peers: { chosen: number; submitted: number };
}

export interface TeamMemberDetail extends Omit<TeamMember, 'peers'> {
	peers: { chosen: number; submitted: number; items: PeerItem[] };
}

export interface TeamList {
	items: TeamMember[];
}

// ---- People who are not in the cycle (PART-5 and PART-6) ----

export type NotInCycleReason =
	| 'USER_TOO_NEW'
	| 'USER_WITHOUT_DEPARTMENT'
	| 'USER_WITHOUT_MANAGER'
	| 'MANAGER_NOT_ACTIVE';

/** What the "not in this cycle" list can be filtered by: a reason, or the people who can be added now. */
export type NotInCycleFilter = NotInCycleReason | 'READY_TO_ADD';

export interface NotInCyclePerson {
	user: { id: number; name: string };
	/** Null when the person has no department. */
	department: { id: number; name: string } | null;
	manager: { id: number; name: string; isActive: boolean } | null;
	/** Null when the person qualifies now and can be added. */
	reason: NotInCycleReason | null;
	/** Only for USER_TOO_NEW: the first day the person could have taken part. */
	eligibleFrom: string | null;
}

export interface NotInCycleParams {
	reason?: NotInCycleFilter;
	search?: string;
	page?: number;
	pageSize?: number;
}

/** What the server sends back after adding a person. The page needs only who was added. */
export interface AddedParticipant {
	user: { id: number; name: string };
}

export const NOT_IN_CYCLE_FILTER_LABELS: Record<NotInCycleFilter, string> = {
	READY_TO_ADD: 'Ready to add',
	USER_TOO_NEW: 'Too new',
	USER_WITHOUT_DEPARTMENT: 'No department',
	USER_WITHOUT_MANAGER: 'No manager',
	MANAGER_NOT_ACTIVE: 'Manager is not active',
};

export const NOT_IN_CYCLE_FILTERS: NotInCycleFilter[] = [
	'READY_TO_ADD',
	'USER_TOO_NEW',
	'USER_WITHOUT_DEPARTMENT',
	'USER_WITHOUT_MANAGER',
	'MANAGER_NOT_ACTIVE',
];

/** What the admin has to do before this person can be added. Empty when nothing is needed. */
export const NOT_IN_CYCLE_NEXT_STEP: Record<NotInCycleReason, string> = {
	USER_TOO_NEW: 'Was hired less than 6 months before the cycle started.',
	USER_WITHOUT_DEPARTMENT: 'Set a department first.',
	USER_WITHOUT_MANAGER: 'Set a manager first.',
	MANAGER_NOT_ACTIVE: 'Choose an active manager first.',
};
