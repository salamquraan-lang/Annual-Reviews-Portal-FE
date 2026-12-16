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
