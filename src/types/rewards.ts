import type { Ref } from './scoring';

export interface BandInput {
	minScore: number;
	maxScore: number;
	raisePct: number;
	bonusPct: number;
}

/** A reward band: from minScore (included) to maxScore (not included, except 10.00). Scores out of 10. */
export interface Band extends BandInput {
	id: number;
	cycleId: number;
}

export interface BandProblem {
	code: string;
	message: string;
}

export interface BandList {
	cycleId: number;
	/** False once the cycle is finalized. */
	editable: boolean;
	items: Band[];
	/** One per gap or overlap. The cycle can be finalized only when this is empty. */
	problems: BandProblem[];
}

export type ProposalStatus = 'proposed' | 'approved' | 'rejected';

export const PROPOSAL_STATUSES: ProposalStatus[] = ['proposed', 'approved', 'rejected'];

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
	proposed: 'Proposed',
	approved: 'Approved',
	rejected: 'Rejected',
};

export interface ProposalListParams {
	status?: ProposalStatus;
	departmentId?: number;
	page?: number;
	pageSize?: number;
}

export interface Proposal {
	id: number;
	cycleId: number;
	user: Ref;
	department: Ref;
	/** The score the band was chosen by: the adjusted one when HR adjusted it. */
	finalScore: number;
	raisePct: number;
	bonusPct: number;
	status: ProposalStatus;
}

export interface ProposalDetail extends Proposal {
	/** The band the proposal came from, with its values when the proposal was made. */
	band: { id: number; minScore: number; maxScore: number; raisePct: number; bonusPct: number };
	/** True when the current values differ from the band's. */
	adjusted: boolean;
	/** The reason of the last adjustment or reversal. */
	reason: string | null;
	adjustedBy: Ref | null;
	adjustedAt: string | null;
	decidedBy: Ref | null;
	decidedAt: string | null;
}

export interface ProposalAdjustInput {
	raisePct?: number;
	bonusPct?: number;
	reason: string;
}
