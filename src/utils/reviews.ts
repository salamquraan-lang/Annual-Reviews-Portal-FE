import { ApiError } from '../api/client';
import type { ReviewType } from '../types/questionBank';
import { REVIEW_TYPES } from '../types/templates';
import type {
	AnswerDraft,
	AnswerInput,
	AssignmentStatus,
	DraftMap,
	MyAssignment,
	ReviewFilters,
	ReviewForm,
	ReviewQuestion,
	ReviewSection,
	ReviewStatusFilter,
} from '../types/reviews';
import { errorMessage } from './questionBank';
import { formatDateTime } from './scoring';

export const RATING_VALUES = [1, 2, 3, 4, 5] as const;
export const COMMENT_MAX = 2000;
/** The server accepts 1 to 200 answers in one save. */
export const MAX_ITEMS_PER_SAVE = 200;
/** Autosave waits this long after the last change (rate limit: 300 requests per 15 min per IP). */
export const AUTOSAVE_DELAY_MS = 5000;
/** The 429 answer has a Retry-After header that ApiError does not expose, so the pause is fixed. */
export const PAUSE_MS = 60_000;
/** Below this many reviews a search box cannot help (U7). */
export const SEARCH_MIN_ITEMS = 8;
export const SEARCH_MAX_LENGTH = 100;

export const STATUS_LABELS: Record<AssignmentStatus, string> = {
	pending: 'Not started',
	draft: 'In progress',
	submitted: 'Submitted',
};

/** Headings of the groups in My reviews, by what the review is for. */
export const GROUP_LABELS: Record<ReviewType, string> = {
	self: 'Your self review',
	manager: 'Reviews of your team',
	peer: 'Peer reviews',
	upward: 'Feedback for your manager',
};

export const STATUS_FILTER_LABELS: Record<ReviewStatusFilter, string> = {
	todo: 'To do',
	submitted: 'Submitted',
	overdue: 'Overdue',
};

const STATUS_FILTERS: ReviewStatusFilter[] = ['todo', 'submitted', 'overdue'];

/** Error codes that mean the review can no longer be changed. */
const LOCK_CODES = ['CYCLE_NOT_OPEN', 'ASSIGNMENT_SUBMITTED', 'ASSIGNMENT_NOT_FOUND'];

export function isLockError(err: unknown): err is ApiError {
	return err instanceof ApiError && LOCK_CODES.includes(err.code);
}

// ---- Draft ----

export function flattenQuestions(sections: ReviewSection[]): ReviewQuestion[] {
	return sections.flatMap((section) => section.questions);
}

/** The first draft: what the server has saved. */
export function toDraft(sections: ReviewSection[]): DraftMap {
	const draft: DraftMap = {};
	for (const question of flattenQuestions(sections)) {
		draft[question.id] = {
			rating: question.kind === 'rating' ? (question.answer?.rating ?? null) : null,
			comment: question.answer?.comment ?? '',
		};
	}
	return draft;
}

const EMPTY_ANSWER: AnswerDraft = { rating: null, comment: '' };

function commentOrNull(comment: string): string | null {
	return comment.trim() === '' ? null : comment;
}

function sameAnswer(a: AnswerDraft, b: AnswerDraft): boolean {
	return a.rating === b.rating && commentOrNull(a.comment) === commentOrNull(b.comment);
}

/** Characters as the server counts them (Python counts code points, JavaScript counts UTF-16 units). */
export function countCodePoints(text: string): number {
	return Array.from(text).length;
}

export function isTooLong(comment: string): boolean {
	const text = comment.trim();
	return text.length > COMMENT_MAX && countCodePoints(text) > COMMENT_MAX;
}

export function tooLongIds(draft: DraftMap, questions: ReviewQuestion[]): number[] {
	return questions.filter((q) => isTooLong((draft[q.id] ?? EMPTY_ANSWER).comment)).map((q) => q.id);
}

/**
 * The answers that differ from what was last sent, in form order. Both keys are always present. A comment that is
 * too long is not sent. If its rating changed, the rating goes with the comment that was last sent.
 */
export function changedItems(draft: DraftMap, baseline: DraftMap, questions: ReviewQuestion[]): AnswerInput[] {
	const items: AnswerInput[] = [];
	for (const question of questions) {
		const current = draft[question.id] ?? EMPTY_ANSWER;
		const sent = baseline[question.id] ?? EMPTY_ANSWER;
		if (sameAnswer(current, sent)) continue;
		const rating = question.kind === 'rating' ? current.rating : null;
		if (isTooLong(current.comment)) {
			if (rating !== sent.rating) {
				items.push({ questionId: question.id, rating, comment: commentOrNull(sent.comment) });
			}
			continue;
		}
		items.push({ questionId: question.id, rating, comment: commentOrNull(current.comment) });
	}
	return items;
}

/** The last-sent copy after these items were accepted. */
export function applySent(baseline: DraftMap, items: AnswerInput[]): DraftMap {
	const next: DraftMap = { ...baseline };
	for (const item of items) next[item.questionId] = { rating: item.rating, comment: item.comment ?? '' };
	return next;
}

/** A last-sent copy that makes every filled answer count as changed, so a full resend follows. */
export function emptyBaseline(questions: ReviewQuestion[]): DraftMap {
	const baseline: DraftMap = {};
	for (const question of questions) baseline[question.id] = { ...EMPTY_ANSWER };
	return baseline;
}

export interface Progress {
	rated: number;
	total: number;
	commented: number;
}

export function ratingProgress(questions: ReviewQuestion[], draft: DraftMap): Progress {
	let rated = 0;
	let total = 0;
	let commented = 0;
	for (const question of questions) {
		const answer = draft[question.id] ?? EMPTY_ANSWER;
		if (question.kind === 'rating') {
			total += 1;
			if (answer.rating !== null) rated += 1;
		}
		if (answer.comment.trim() !== '') commented += 1;
	}
	return { rated, total, commented };
}

export function sectionProgress(section: ReviewSection, draft: DraftMap): { rated: number; total: number } {
	const { rated, total } = ratingProgress(section.questions, draft);
	return { rated, total };
}

/** Rating questions without a rating, in form order. */
export function missingRatingIds(questions: ReviewQuestion[], draft: DraftMap): number[] {
	return questions
		.filter((q) => q.kind === 'rating' && (draft[q.id] ?? EMPTY_ANSWER).rating === null)
		.map((q) => q.id);
}

// ---- Messages ----

/** Who can read the review (U13). Built only from the backend access rules. */
export function visibilityNote(type: ReviewType, revieweeName: string): string {
	switch (type) {
		case 'self':
			return 'Your manager and HR can read this review after you submit it.';
		case 'manager':
			return 'HR can read this review after you submit it. The person you review cannot.';
		case 'peer':
			return `${revieweeName}'s manager and HR can read this review, with your name, after you submit it. ${revieweeName} cannot.`;
		case 'upward':
			return `Only HR can read this review, after you submit it. ${revieweeName} cannot.`;
	}
}

/** One sentence for the user. Every code the review routes can answer has its own text (E10). */
export function reviewErrorMessage(err: unknown): string {
	if (err instanceof ApiError) {
		switch (err.code) {
			case 'NETWORK_ERROR':
				return 'Check your connection.';
			case 'VALIDATION_ERROR':
			case 'RATING_NOT_ALLOWED':
				return 'Some answers are not valid.';
			case 'QUESTION_NOT_IN_REVIEW':
				return 'This form changed. Reload the page.';
			case 'TOO_MANY_REQUESTS':
				return 'Too many saves in a short time.';
			case 'REVIEW_INCOMPLETE':
				return 'Some ratings are missing.';
			case 'CYCLE_NOT_OPEN':
				return 'This review cycle is not open.';
			case 'ASSIGNMENT_SUBMITTED':
				return 'This review is already submitted.';
			case 'ASSIGNMENT_NOT_FOUND':
				return 'This review could not be found.';
			case 'PASSWORD_CHANGE_REQUIRED':
				return 'You must change your password first.';
		}
	}
	return errorMessage(err);
}

// ---- My reviews ----

export function isToDo(item: MyAssignment): boolean {
	return item.status !== 'submitted';
}

export function isOverdue(item: MyAssignment): boolean {
	return item.overdue && item.status !== 'submitted';
}

export function parseReviewFilters(params: URLSearchParams): ReviewFilters {
	const status = params.get('status');
	const type = params.get('type');
	return {
		status: STATUS_FILTERS.find((value) => value === status),
		type: REVIEW_TYPES.find((value) => value === type),
		q: (params.get('q') ?? '').slice(0, SEARCH_MAX_LENGTH),
	};
}

export function hasActiveFilters(filters: ReviewFilters): boolean {
	return filters.status !== undefined || filters.type !== undefined || filters.q.trim() !== '';
}

export function filterAssignments(items: MyAssignment[], filters: ReviewFilters): MyAssignment[] {
	const needle = filters.q.trim().toLowerCase();
	return items.filter((item) => {
		if (filters.status === 'todo' && !isToDo(item)) return false;
		if (filters.status === 'submitted' && item.status !== 'submitted') return false;
		if (filters.status === 'overdue' && !isOverdue(item)) return false;
		if (filters.type && item.reviewType !== filters.type) return false;
		if (needle && !item.reviewee.name.toLowerCase().includes(needle)) return false;
		return true;
	});
}

export function countAssignments(items: MyAssignment[]): { all: number; todo: number; submitted: number; overdue: number } {
	return {
		all: items.length,
		todo: items.filter(isToDo).length,
		submitted: items.filter((item) => item.status === 'submitted').length,
		overdue: items.filter(isOverdue).length,
	};
}

/** The review types that appear in the list, in the order the forms are shown. */
export function typesPresent(items: MyAssignment[]): ReviewType[] {
	return REVIEW_TYPES.filter((type) => items.some((item) => item.reviewType === type));
}

/** Groups in form order. Inside a group the server order stays (U9). Empty groups are left out. */
export function groupByType(items: MyAssignment[]): { type: ReviewType; items: MyAssignment[] }[] {
	return REVIEW_TYPES.map((type) => ({ type, items: items.filter((item) => item.reviewType === type) })).filter(
		(group) => group.items.length > 0,
	);
}

/** The review to continue with: the first draft, else the first not started. */
export function nextToDo(items: MyAssignment[], exceptId?: number): MyAssignment | null {
	const open = items.filter((item) => isToDo(item) && item.id !== exceptId);
	return open.find((item) => item.status === 'draft') ?? open[0] ?? null;
}

export function actionLabel(status: AssignmentStatus): string {
	if (status === 'pending') return 'Start';
	if (status === 'draft') return 'Continue';
	return 'View';
}

export function revieweeLabel(item: { reviewee: { id: number; name: string } }, userId: number | undefined): string {
	return item.reviewee.id === userId ? 'Yourself' : item.reviewee.name;
}

export function formatSavedTime(date: Date): string {
	return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/** Why a review cannot be edited, or null when no reason is needed. */
export function lockNotice(form: ReviewForm, lostChanges: boolean): string | null {
	const { assignment, reviewer } = form;
	let text: string | null = null;
	if (assignment.status === 'submitted') {
		const when = assignment.submittedAt ? ` on ${formatDateTime(assignment.submittedAt)}` : '';
		text = reviewer === null ? `You submitted this review${when}. It can no longer be edited.` : `This review was submitted${when}.`;
	} else if (reviewer === null) {
		text = 'This review cycle is not open, so you cannot change this review. Your saved answers are shown.';
	}
	if (text && lostChanges) text += ' Changes you made after the last save were not kept.';
	return text;
}
