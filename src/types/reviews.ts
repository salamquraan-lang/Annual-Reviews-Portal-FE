import type { CycleStatus } from './cycles';
import type { QuestionKind, ReviewType } from './questionBank';

export type AssignmentStatus = 'pending' | 'draft' | 'submitted';

export interface UserRef {
	id: number;
	name: string;
}

/** One saved answer. Both keys are null when there is none. */
export interface ReviewAnswer {
	rating: number | null;
	comment: string | null;
}

export interface ReviewQuestion {
	id: number;
	text: string;
	kind: QuestionKind;
	answer: ReviewAnswer | null;
}

export interface ReviewSection {
	criterion: { id: number; name: string };
	questions: ReviewQuestion[];
}

export interface ReviewAssignment {
	id: number;
	reviewType: ReviewType;
	status: AssignmentStatus;
	submittedAt: string | null;
	/** The server decides. The client never guesses it from dates. */
	editable: boolean;
	overdue: boolean;
}

export interface ReviewCycleBrief {
	id: number;
	name: string;
	status: CycleStatus;
	endDate: string;
}

export interface ReviewForm {
	assignment: ReviewAssignment;
	cycle: ReviewCycleBrief;
	reviewee: UserRef;
	/** Null when the caller is the reviewer. */
	reviewer: UserRef | null;
	template: { name: string };
	sections: ReviewSection[];
}

/** One item of the save request. Both keys are always sent. */
export interface AnswerInput {
	questionId: number;
	rating: number | null;
	comment: string | null;
}

export interface SaveAnswersResponse {
	assignment: Pick<ReviewAssignment, 'id' | 'status' | 'editable' | 'overdue'>;
	answers: AnswerInput[];
}

export interface MyAssignment {
	id: number;
	reviewType: ReviewType;
	status: AssignmentStatus;
	submittedAt: string | null;
	overdue: boolean;
	reviewee: UserRef;
}

export interface MyAssignments {
	cycle: ReviewCycleBrief;
	items: MyAssignment[];
}

/** What the person has typed for one question. The comment is '' when empty. */
export interface AnswerDraft {
	rating: number | null;
	comment: string;
}

/** Drafts by question id. */
export type DraftMap = Record<number, AnswerDraft>;

export type ReviewStatusFilter = 'todo' | 'submitted' | 'overdue';

export interface ReviewFilters {
	status?: ReviewStatusFilter;
	type?: ReviewType;
	q: string;
}
