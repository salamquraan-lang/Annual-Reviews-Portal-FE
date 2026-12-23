import type { SortState } from './sorting';
import type { CycleStatus } from './cycles';
import type { ReviewType } from './questionBank';

export interface Ref {
	id: number;
	name: string;
}

export interface CycleRef extends Ref {
	status: CycleStatus;
}

/** S4: managers are people another participant reports to. */
export type ScoreGroup = 'without_reports' | 'managers';

export const SCORE_GROUP_LABELS: Record<ScoreGroup, string> = {
	without_reports: 'Without reports',
	managers: 'Managers',
};

/** How much each review type counts, in percent. Each group adds up to 100. */
export interface GroupWeights {
	self: number;
	manager: number;
	peer: number;
	upward: number;
}

export interface ScoreWeightsInput {
	withoutReports: GroupWeights;
	managers: GroupWeights;
}

export interface ScoreWeights extends ScoreWeightsInput {
	cycleId: number;
	/** True while the cycle is a draft or open. */
	editable: boolean;
}

export type ResultSortField = 'name' | 'department' | 'manager' | 'calculatedScore' | 'finalScore';

export interface ResultListParams extends SortState<ResultSortField> {
	departmentId?: number;
	managerId?: number;
	adjusted?: boolean;
	hasResult?: boolean;
	page?: number;
	pageSize?: number;
}

export interface ResultListItem {
	user: Ref;
	department: Ref;
	manager: Ref | null;
	/** Null when the person has no result. */
	group: ScoreGroup | null;
	finalScore: number | null;
	calculatedScore: number | null;
	adjusted: boolean;
	reviewTypesIncluded: number;
}

export interface TypeScore {
	reviewType: ReviewType;
	weight: number;
	/** Null when there are too few responses. */
	score: number | null;
	responses: number;
	/** Counted in the final score. */
	included: boolean;
}

export interface CriterionScore {
	criterion: Ref;
	score: number;
}

export interface Adjustment {
	score: number;
	reason: string;
	adjustedBy: Ref;
	adjustedAt: string;
}

export interface ResultDetail {
	cycle: CycleRef;
	user: Ref;
	department: Ref;
	manager: Ref | null;
	group: ScoreGroup;
	finalScore: number | null;
	calculatedScore: number | null;
	adjustment: Adjustment | null;
	reviewTypes: TypeScore[];
	criteria: CriterionScore[];
}

export interface ResultAdjustInput {
	score: number;
	reason: string;
}

/** A review type's score as an employee or manager sees it. Only types with a score are sent. */
export interface VisibleTypeScore {
	reviewType: ReviewType;
	weight: number;
	score: number;
}

/** A comment without its author. */
export interface ResultComment {
	reviewType: ReviewType;
	criterion: Ref;
	question: { id: number; text: string };
	comment: string;
}

export interface Reward {
	raiseAmount: number;
	bonusAmount: number;
}

export interface MyResult {
	cycle: CycleRef;
	finalScore: number;
	reviewTypes: VisibleTypeScore[];
	criteria: CriterionScore[];
	comments: ResultComment[];
	/** Null unless the reward was approved. */
	reward: Reward | null;
}

export interface MyResultListItem {
	cycle: CycleRef;
	year: number;
	finalScore: number;
	reward: Reward | null;
}

export interface TeamResultItem {
	user: Ref;
	finalScore: number | null;
}

export interface TeamResult {
	cycle: CycleRef;
	user: Ref;
	finalScore: number | null;
	reviewTypes: VisibleTypeScore[];
	criteria: CriterionScore[];
}
