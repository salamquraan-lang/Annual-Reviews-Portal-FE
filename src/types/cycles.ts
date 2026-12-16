export type CycleType = 'annual' | 'midyear';
export type CycleStatus = 'draft' | 'open' | 'closed' | 'finalized';

export interface Cycle {
	id: number;
	name: string;
	type: CycleType;
	year: number;
	startDate: string;
	endDate: string;
	status: CycleStatus;
}

export interface CycleInput {
	name: string;
	type: CycleType;
	year: number;
	startDate: string;
	endDate: string;
}

export type CycleUpdate = Partial<CycleInput>;

export interface CycleListParams {
	status?: CycleStatus;
	year?: number;
	type?: CycleType;
	page?: number;
	pageSize?: number;
}

export interface ReadinessProblem {
	code: string;
	message: string;
	userId?: number;
}

export interface Readiness {
	/** True when nothing blocks the opening. People who will be left out do not block it. */
	ready: boolean;
	problems: ReadinessProblem[];
	/**
	 * People who will not be in the cycle, and why. The three fields below are missing from a
	 * server older than the hire-date rules, so the page treats a missing value as none.
	 */
	warnings?: ReadinessProblem[];
	/** Everyone who will be left out, listed or not. */
	skippedCount?: number;
	/** How many of them were hired less than six months before the cycle starts. */
	tooNewCount?: number;
}

export interface FinalizeWarning {
	code: string;
	userId: number;
	message: string;
}

export interface FinalizedCycle extends Cycle {
	warnings: FinalizeWarning[];
}

export const CYCLE_STATUS_LABELS: Record<CycleStatus, string> = {
	draft: 'Draft',
	open: 'Open',
	closed: 'Closed',
	finalized: 'Finalized',
};

export const CYCLE_TYPE_LABELS: Record<CycleType, string> = {
	annual: 'Annual',
	midyear: 'Midyear',
};

export const CYCLE_STATUSES: CycleStatus[] = ['draft', 'open', 'closed', 'finalized'];

export const CYCLE_TYPES: CycleType[] = ['annual', 'midyear'];

export type CycleAction =
	| 'edit'
	| 'delete'
	| 'readiness'
	| 'open'
	| 'changeEndDate'
	| 'close'
	| 'reopen'
	| 'finalize'
	| 'copy';
