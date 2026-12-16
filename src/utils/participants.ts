import { ApiError } from '../api/client';
import type { ReviewType } from '../types/questionBank';
import type { AssignmentStatus } from '../types/reviews';
import { REVIEW_TYPES } from '../types/templates';
import type {
	AssignmentListParams,
	CandidateParams,
	DiscardItem,
	ParticipantAssignment,
	ParticipantListParams,
	PeerGapParams,
	RefreshChanges,
} from '../types/participants';
import { REVIEW_TYPE_LABELS } from './questionBank';
import { SEARCH_MAX_LENGTH, STATUS_LABELS } from './reviews';
import { parseIdParam } from './scoring';

export const LIST_PAGE_SIZE = 20;
/** The picker is a dialog, so its pages are shorter. */
export const PICKER_PAGE_SIZE = 10;

export const ASSIGNMENT_STATUSES: AssignmentStatus[] = ['pending', 'draft', 'submitted'];

/** What the admin types to agree to the discard (U24). */
export const DISCARD_WORD = 'discard';

// ---- Filters in the address (E16). A bad value is ignored, never an error. ----

export function parsePage(params: URLSearchParams): number {
	const text = params.get('page');
	if (text === null || !/^\d+$/.test(text)) return 1;
	const page = Number(text);
	return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

function parseId(params: URLSearchParams, key: string): number | undefined {
	return parseIdParam(params.get(key)) ?? undefined;
}

function parseSearch(params: URLSearchParams): string {
	return (params.get('q') ?? '').slice(0, SEARCH_MAX_LENGTH);
}

/** The text sent to the server. Spaces around it are cut, and an empty search is left out. */
export function searchParam(q: string): string | undefined {
	const text = q.trim();
	return text === '' ? undefined : text;
}

export interface ParticipantFilters {
	q: string;
	departmentId?: number;
	managerId?: number;
	page: number;
}

export function parseParticipantFilters(params: URLSearchParams): ParticipantFilters {
	return {
		q: parseSearch(params),
		departmentId: parseId(params, 'departmentId'),
		managerId: parseId(params, 'managerId'),
		page: parsePage(params),
	};
}

export function toParticipantParams(filters: ParticipantFilters): ParticipantListParams {
	return {
		search: searchParam(filters.q),
		departmentId: filters.departmentId,
		managerId: filters.managerId,
		page: filters.page,
		pageSize: LIST_PAGE_SIZE,
	};
}

export function hasParticipantFilters(filters: ParticipantFilters): boolean {
	return filters.q.trim() !== '' || filters.departmentId !== undefined || filters.managerId !== undefined;
}

export interface GapFilters {
	departmentId?: number;
	managerId?: number;
	page: number;
}

export function parseGapFilters(params: URLSearchParams): GapFilters {
	return {
		departmentId: parseId(params, 'departmentId'),
		managerId: parseId(params, 'managerId'),
		page: parsePage(params),
	};
}

export function toGapParams(filters: GapFilters): PeerGapParams {
	return { ...filters, pageSize: LIST_PAGE_SIZE };
}

export function hasGapFilters(filters: GapFilters): boolean {
	return filters.departmentId !== undefined || filters.managerId !== undefined;
}

export interface AssignmentFilters {
	type?: ReviewType;
	status?: AssignmentStatus;
	departmentId?: number;
	reviewerId?: number;
	revieweeId?: number;
	userId?: number;
	page: number;
}

export function parseAssignmentFilters(params: URLSearchParams): AssignmentFilters {
	const type = params.get('type');
	const status = params.get('status');
	return {
		type: REVIEW_TYPES.find((value) => value === type),
		status: ASSIGNMENT_STATUSES.find((value) => value === status),
		departmentId: parseId(params, 'departmentId'),
		reviewerId: parseId(params, 'reviewerId'),
		revieweeId: parseId(params, 'revieweeId'),
		userId: parseId(params, 'userId'),
		page: parsePage(params),
	};
}

export function toAssignmentParams(filters: AssignmentFilters): AssignmentListParams {
	return {
		reviewType: filters.type,
		status: filters.status,
		departmentId: filters.departmentId,
		reviewerId: filters.reviewerId,
		revieweeId: filters.revieweeId,
		userId: filters.userId,
		page: filters.page,
		pageSize: LIST_PAGE_SIZE,
	};
}

export function hasAssignmentFilters(filters: AssignmentFilters): boolean {
	return (
		filters.type !== undefined ||
		filters.status !== undefined ||
		filters.departmentId !== undefined ||
		filters.reviewerId !== undefined ||
		filters.revieweeId !== undefined ||
		filters.userId !== undefined
	);
}

export function toCandidateParams(q: string, departmentId: number | undefined, page: number): CandidateParams {
	return { search: searchParam(q), departmentId, page, pageSize: PICKER_PAGE_SIZE };
}

/** The list shrank under the reader: the page they are on no longer exists (U26). */
export function isPastLastPage(page: number, total: number, pageSize: number): boolean {
	return page > 1 && (page - 1) * pageSize >= total;
}

// ---- Reviews ----

/** Only a submitted review is readable by an admin, and an admin's own review is theirs to open. */
export function canOpenReview(item: ParticipantAssignment, userId: number | undefined): boolean {
	return item.status === 'submitted' || item.reviewer.id === userId;
}

export function reviewTypeLabel(type: ReviewType): string {
	return REVIEW_TYPE_LABELS[type];
}

// ---- Refresh ----

function isUserRef(value: unknown): value is { id: number; name: string } {
	return (
		typeof value === 'object' &&
		value !== null &&
		typeof (value as { id?: unknown }).id === 'number' &&
		typeof (value as { name?: unknown }).name === 'string'
	);
}

function isDiscardItem(value: unknown): value is DiscardItem {
	if (typeof value !== 'object' || value === null) return false;
	const item = value as Record<string, unknown>;
	return (
		typeof item.assignmentId === 'number' &&
		REVIEW_TYPES.some((type) => type === item.reviewType) &&
		ASSIGNMENT_STATUSES.some((status) => status === item.status) &&
		isUserRef(item.reviewer) &&
		isUserRef(item.reviewee)
	);
}

/**
 * The reviews a refresh would discard, from a 409 DISCARD_NOT_CONFIRMED (E19).
 * Null when the error is another one, or when its details are not what the contract says.
 */
export function parseDiscardDetails(err: unknown): DiscardItem[] | null {
	if (!(err instanceof ApiError) || err.code !== 'DISCARD_NOT_CONFIRMED') return null;
	const details: unknown[] = err.fieldErrors;
	if (details.length === 0 || !details.every(isDiscardItem)) return null;
	return details as DiscardItem[];
}

/** One line per review in the confirm list: "Peer review by Omar Aziz about Eli Employee (In progress)". */
export function discardLine(item: DiscardItem): string {
	return `${REVIEW_TYPE_LABELS[item.reviewType]} by ${item.reviewer.name} about ${item.reviewee.name} (${STATUS_LABELS[item.status]})`;
}

/** The ids the second call sends. They must equal the list the admin saw (P7). */
export function discardIds(items: DiscardItem[]): number[] {
	return items.map((item) => item.assignmentId);
}

export function isUpToDate(changes: RefreshChanges): boolean {
	return (
		changes.department === null &&
		changes.manager === null &&
		changes.createdAssignmentIds.length === 0 &&
		changes.removedAssignmentIds.length === 0
	);
}

function plural(count: number, one: string, many: string): string {
	return `${count} ${count === 1 ? one : many}`;
}

/** What the refresh changed, one line each. Empty when nothing changed. */
export function refreshSummary(changes: RefreshChanges): string[] {
	const lines: string[] = [];
	if (changes.department) lines.push(`Department: ${changes.department.from.name} → ${changes.department.to.name}`);
	if (changes.manager) {
		lines.push(`Manager: ${changes.manager.from?.name ?? 'none'} → ${changes.manager.to?.name ?? 'none'}`);
	}
	if (changes.createdAssignmentIds.length > 0) {
		lines.push(`${plural(changes.createdAssignmentIds.length, 'review', 'reviews')} created`);
	}
	if (changes.removedAssignmentIds.length > 0) {
		lines.push(`${plural(changes.removedAssignmentIds.length, 'review', 'reviews')} removed`);
	}
	return lines;
}

export function canTypeDiscard(text: string): boolean {
	return text.trim().toLowerCase() === DISCARD_WORD;
}

/** A name for a chip that comes from a link: the name when a row shows it, else the id (U18). */
export function personLabel(id: number, name: string | undefined): string {
	return name ?? `person #${id}`;
}

/** A day, in the reader's time zone: "3 Dec 2026". The value is a moment the server sent. */
export function formatDay(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}
