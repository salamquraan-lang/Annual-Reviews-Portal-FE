import type { Role } from '../types/auth';
import type { AuditEntry, AuditListParams, AuditValues } from '../types/audit';
import { isValidDateText } from './cycles';
import { parseIdParam } from './scoring';

export const AUDIT_PAGE_SIZE = 20;
/** The server refuses a page above this. A bigger number in the address is cut here. */
const MAX_PAGE = 1_000_000;

// ---- Tables and actions. They copy the rules of the backend (services/audit.py RULES). ----
// A test checks that every name here has a label. A name the server adds later still renders (U29).

interface TableInfo {
	label: string;
	/** One of them, for "Created cycle" when no phrase is known. */
	noun: string;
	actions: string[];
}

const TABLES: Record<string, TableInfo> = {
	users: {
		label: 'Users',
		noun: 'user',
		actions: ['create', 'update', 'change_manager', 'change_role', 'deactivate', 'reactivate', 'reset_password'],
	},
	departments: {
		label: 'Departments',
		noun: 'department',
		actions: ['create', 'rename', 'move', 'deactivate', 'reactivate', 'move_users'],
	},
	cycles: {
		label: 'Cycles',
		noun: 'cycle',
		actions: ['create', 'update', 'change_end_date', 'delete', 'open', 'close', 'reopen', 'finalize'],
	},
	criteria: { label: 'Criteria', noun: 'criterion', actions: ['create', 'update', 'delete'] },
	questions: {
		label: 'Questions',
		noun: 'question',
		actions: ['create', 'update', 'delete', 'archive', 'unarchive'],
	},
	cycle_participants: {
		label: 'Participants',
		noun: 'participant',
		actions: ['add', 'refresh', 'add_peer', 'remove_peer'],
	},
	assignments: { label: 'Reviews', noun: 'review', actions: ['submit'] },
	score_weights: { label: 'Score weights', noun: 'score weights', actions: ['update'] },
	results: { label: 'Results', noun: 'result', actions: ['adjust'] },
	reward_proposals: {
		label: 'Reward proposals',
		noun: 'reward proposal',
		actions: ['adjust', 'approve', 'reject', 'reverse'],
	},
};

export const AUDIT_TABLES: string[] = Object.keys(TABLES);

/** What a super admin may read (L7). */
const SUPER_ADMIN_TABLES = ['users', 'departments'];

export const ACTION_LABELS: Record<string, string> = {
	create: 'Created',
	update: 'Updated',
	delete: 'Deleted',
	rename: 'Renamed',
	move: 'Moved',
	deactivate: 'Deactivated',
	reactivate: 'Reactivated',
	move_users: 'Moved people',
	change_end_date: 'Changed end date',
	open: 'Opened',
	close: 'Closed',
	reopen: 'Reopened',
	finalize: 'Finalized',
	archive: 'Archived',
	unarchive: 'Unarchived',
	add: 'Added',
	refresh: 'Refreshed',
	add_peer: 'Added a peer',
	remove_peer: 'Removed a peer',
	submit: 'Submitted',
	adjust: 'Adjusted',
	approve: 'Approved',
	reject: 'Rejected',
	reverse: 'Reversed',
	change_role: 'Changed role',
	change_manager: 'Changed manager',
	reset_password: 'Reset password',
};

export const AUDIT_ACTIONS: string[] = Object.keys(ACTION_LABELS);

/** A sentence for each `table.action`. Anything not here gets a built sentence (see actionTitle). */
const PHRASES: Record<string, string> = {
	'users.create': 'Created a user',
	'users.update': 'Updated a user',
	'users.change_manager': "Changed a user's manager",
	'users.change_role': "Changed a user's role",
	'users.deactivate': 'Deactivated a user',
	'users.reactivate': 'Reactivated a user',
	'users.reset_password': "Reset a user's password",
	'departments.create': 'Created a department',
	'departments.rename': 'Renamed a department',
	'departments.move': 'Moved a department',
	'departments.deactivate': 'Deactivated a department',
	'departments.reactivate': 'Reactivated a department',
	'departments.move_users': 'Moved the people of a department',
	'cycles.create': 'Created the cycle',
	'cycles.update': 'Edited the cycle',
	'cycles.change_end_date': 'Changed the end date of the cycle',
	'cycles.delete': 'Deleted the cycle',
	'cycles.open': 'Opened the cycle',
	'cycles.close': 'Closed the cycle',
	'cycles.reopen': 'Reopened the cycle',
	'cycles.finalize': 'Finalized the cycle',
	'criteria.create': 'Created a criterion',
	'criteria.update': 'Edited a criterion',
	'criteria.delete': 'Deleted a criterion',
	'questions.create': 'Created a question',
	'questions.update': 'Edited a question',
	'questions.delete': 'Deleted a question',
	'questions.archive': 'Archived a question',
	'questions.unarchive': 'Unarchived a question',
	'cycle_participants.add': 'Added a participant',
	'cycle_participants.refresh': 'Refreshed a participant',
	'cycle_participants.add_peer': 'Added a peer',
	'cycle_participants.remove_peer': 'Removed a peer',
	'assignments.submit': 'Submitted a review',
	'score_weights.update': 'Changed the score weights',
	'results.adjust': 'Adjusted a result',
	'reward_proposals.adjust': 'Adjusted a reward proposal',
	'reward_proposals.approve': 'Approved a reward proposal',
	'reward_proposals.reject': 'Rejected a reward proposal',
	'reward_proposals.reverse': 'Reversed a decision on a reward proposal',
};

/** "move_users" becomes "Move users". Used for every name the labels do not know. */
export function humanize(text: string): string {
	const words = text
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/[_-]+/g, ' ')
		.trim()
		.toLowerCase();
	return words === '' ? text : words.charAt(0).toUpperCase() + words.slice(1);
}

export function tableLabel(table: string): string {
	return TABLES[table]?.label ?? humanize(table);
}

export function actionLabel(action: string): string {
	return ACTION_LABELS[action] ?? humanize(action);
}

/** The tables a reader may filter by. */
export function tablesFor(role: Role | undefined): string[] {
	return role === 'super_admin' ? SUPER_ADMIN_TABLES : AUDIT_TABLES;
}

/** The actions a table allows. With no table, every action. An unknown table gets none, so the box stays honest. */
export function actionsFor(table: string | undefined): string[] {
	if (table === undefined) return AUDIT_ACTIONS;
	return TABLES[table]?.actions ?? [];
}

/** The title of a row: a phrase, else a built sentence, else the raw names (U29). */
export function actionTitle(table: string, action: string): string {
	const phrase = PHRASES[`${table}.${action}`];
	if (phrase) return phrase;
	const noun = TABLES[table]?.noun;
	if (noun && ACTION_LABELS[action]) return `${ACTION_LABELS[action]} ${noun}`;
	return `${humanize(action)} (${table})`;
}

// ---- The record a row is about ----

export function participantRecordKey(cycleId: number, userId: number): string {
	return `${cycleId}:${userId}`;
}

/** Record keys are 1 to 3 positive numbers joined by ":". Same rule as the server. */
export function isRecordKey(text: string): boolean {
	return /^[1-9][0-9]{0,9}(:[1-9][0-9]{0,9}){0,2}$/.test(text);
}

const TWO_PART_TABLES = ['cycle_participants', 'results'];

/** "Cycle #5", "Cycle 5, person 9", "Review #12". The key is shown as sent when nothing better is known. */
export function recordLabel(table: string, key: string): string {
	const parts = key.split(':');
	if (TWO_PART_TABLES.includes(table) && parts.length === 2) {
		return `Cycle ${parts[0]}, person ${parts[1]}`;
	}
	if (table === 'score_weights' && parts.length === 1) return `Score weights of cycle ${key}`;
	const noun = TABLES[table]?.noun ?? table;
	return `${noun.charAt(0).toUpperCase()}${noun.slice(1)} #${key}`;
}

/** Where the record itself lives, when there is a page for it. A deleted record has none (row-level rule). */
export function recordPath(table: string, key: string, action: string): string | null {
	if (action === 'delete') return null;
	const parts = key.split(':');
	if (table === 'cycles' && parts.length === 1 && isRecordKey(key)) return `/cycles/${key}`;
	if (table === 'cycle_participants' && parts.length === 2 && isRecordKey(key)) {
		return `/cycles/${parts[0]}/participants/${parts[1]}`;
	}
	return null;
}

export function historyPath(table: string, key: string): string {
	return `/audit-log/${encodeURIComponent(table)}/${encodeURIComponent(key)}`;
}

/** The long hex id is cut for the eye. The full id is in the address and the dialog. */
export function shortChangeId(changeId: string): string {
	return changeId.length > 12 ? `${changeId.slice(0, 4)}…${changeId.slice(-4)}` : changeId;
}

// ---- Values ----

const FIELD_LABELS: Record<string, string> = {
	createdAssignmentIds: 'Created reviews',
	removedAssignments: 'Removed reviews',
	assignmentCount: 'Reviews',
	participantCount: 'People',
	archivedQuestionCount: 'Archived questions',
	resultCount: 'Results',
	proposalCount: 'Proposals',
	ratedQuestionCount: 'Rated questions',
	movedCount: 'People moved',
	copiedFromId: 'Copied from',
	decidedBy: 'Decided by',
	peerId: 'Peer',
	assignmentId: 'Review',
	targetDepartmentId: 'Moved to department',
	isActive: 'Active',
	mustChangePassword: 'Must change password',
	startDate: 'Start date',
	endDate: 'End date',
	raisePct: 'Raise %',
	bonusPct: 'Bonus %',
};

/** Keys whose value is a word from a fixed list ("super_admin"). They are shown as words. */
const WORD_KEYS = new Set(['status', 'type', 'kind', 'role', 'reviewType']);

/** Keys whose value is a person or a record by number. */
function isIdKey(key: string): boolean {
	return /(Id|Ids|By)$/.test(key) && key !== 'changeId';
}

export function fieldLabel(key: string): string {
	const known = FIELD_LABELS[key];
	if (known) return known;
	// "departmentId" is shown as "Department", not "Department id".
	return humanize(key.replace(/(Id|Ids)$/, '') || key);
}

function scalar(key: string, value: unknown): string {
	if (value === null || value === undefined) return '—';
	if (typeof value === 'boolean') return value ? 'Yes' : 'No';
	if (typeof value === 'number') return isIdKey(key) ? `#${value}` : String(value);
	if (typeof value === 'string') {
		if (value === '') return '—';
		if (WORD_KEYS.has(key)) return humanize(value);
		return isIdKey(key) && /^\d+$/.test(value) ? `#${value}` : value;
	}
	return JSON.stringify(value);
}

function objectLine(value: Record<string, unknown>): string {
	const parts = Object.entries(value).map(([k, v]) => `${fieldLabel(k)}: ${Array.isArray(v) ? v.map((item) => scalar(k, item)).join(', ') : scalar(k, v)}`);
	return parts.join(', ');
}

/**
 * A value as lines of text. One line for a simple value, one per item for a list of objects.
 * It returns text only. The page renders text, never HTML (U28).
 */
export function valueLines(key: string, value: unknown): string[] {
	if (Array.isArray(value)) {
		if (value.length === 0) return ['—'];
		if (value.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))) {
			return value.map((item) => objectLine(item as Record<string, unknown>));
		}
		return [value.map((item) => scalar(key, item)).join(', ')];
	}
	if (value !== null && typeof value === 'object') return [objectLine(value as Record<string, unknown>)];
	return [scalar(key, value)];
}

export interface FieldChange {
	key: string;
	label: string;
	/** False when the field did not exist before (a create, or a field the change added). */
	hasBefore: boolean;
	before: unknown;
	hasAfter: boolean;
	after: unknown;
}

const REASON_KEY = 'reason';

function same(a: unknown, b: unknown): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}

/** The fields of a change. The reason is not a field. A field that did not change is dropped. */
export function diffFields(oldValues: AuditValues | null, newValues: AuditValues | null): FieldChange[] {
	const before = oldValues ?? {};
	const after = newValues ?? {};
	const keys: string[] = [];
	for (const key of [...Object.keys(after), ...Object.keys(before)]) {
		if (key !== REASON_KEY && !keys.includes(key)) keys.push(key);
	}
	const changes: FieldChange[] = [];
	for (const key of keys) {
		const hasBefore = Object.prototype.hasOwnProperty.call(before, key);
		const hasAfter = Object.prototype.hasOwnProperty.call(after, key);
		if (hasBefore && hasAfter && same(before[key], after[key])) continue;
		changes.push({ key, label: fieldLabel(key), hasBefore, before: before[key], hasAfter, after: after[key] });
	}
	return changes;
}

/** The reason an admin gave, when there is one. It is stored inside the new values. */
export function reasonOf(entry: Pick<AuditEntry, 'newValues' | 'oldValues'>): string | null {
	const value = entry.newValues?.[REASON_KEY] ?? entry.oldValues?.[REASON_KEY];
	return typeof value === 'string' && value.trim() !== '' ? value : null;
}

export interface EntrySummary {
	title: string;
	record: string;
	fields: FieldChange[];
	reason: string | null;
}

export function summarizeEntry(entry: AuditEntry): EntrySummary {
	return {
		title: actionTitle(entry.table, entry.action),
		record: recordLabel(entry.table, entry.recordKey),
		fields: diffFields(entry.oldValues, entry.newValues),
		reason: reasonOf(entry),
	};
}

/** A change in one line: "Status: Closed → Open". A new or removed field shows one side. */
export function fieldLine(change: FieldChange): string {
	const before = valueLines(change.key, change.before).join('; ');
	const after = valueLines(change.key, change.after).join('; ');
	if (change.hasBefore && change.hasAfter) return `${change.label}: ${before} → ${after}`;
	if (change.hasAfter) return `${change.label}: ${after}`;
	return `${change.label}: ${before} (removed)`;
}

// ---- Time (U27) ----

/** "UTC 2026-12-03 08:30". For the tooltip. A text that is not a date is shown as it is. */
export function formatUtc(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return `UTC ${date.toISOString().slice(0, 16).replace('T', ' ')}`;
}

// ---- Filters in the address (E16) ----

export interface AuditFilters {
	table?: string;
	action?: string;
	/** The text in the box. It may be wrong. See recordKeyError. */
	recordKey: string;
	actorId?: number;
	changeId?: string;
	from?: string;
	to?: string;
	page: number;
	recordKeyError?: string;
	rangeError?: string;
}

/**
 * Reads the filters from the address. A bad value is ignored, except where the person typed it:
 * the record and the dates keep their text and show an error, and nothing is sent until they are right.
 */
export function parseAuditFilters(params: URLSearchParams, allowedTables: string[]): AuditFilters {
	const tableText = params.get('table');
	const table = tableText !== null && allowedTables.includes(tableText) ? tableText : undefined;

	const actionText = params.get('action');
	const action = actionText !== null && actionsFor(table).includes(actionText) ? actionText : undefined;

	const recordKey = (params.get('recordKey') ?? '').trim().slice(0, 64);
	let recordKeyError: string | undefined;
	if (recordKey !== '') {
		if (table === undefined) recordKeyError = 'Choose a table first. A number means different records in different tables.';
		else if (!isRecordKey(recordKey)) recordKeyError = 'Use a number like 5, or two numbers like 5:9.';
	}

	const changeText = params.get('changeId');
	const changeId = changeText !== null && /^[0-9a-f]{32}$/.test(changeText) ? changeText : undefined;

	const fromText = params.get('from');
	const toText = params.get('to');
	const from = fromText !== null && isValidDateText(fromText) ? fromText : undefined;
	const to = toText !== null && isValidDateText(toText) ? toText : undefined;
	const rangeError = from && to && from > to ? '"From" is after "To". Change one of the dates.' : undefined;

	const pageText = params.get('page');
	let page = 1;
	if (pageText !== null && /^\d+$/.test(pageText)) {
		const number = Number(pageText);
		if (Number.isSafeInteger(number) && number >= 1) page = Math.min(number, MAX_PAGE);
	}

	return {
		table,
		action,
		recordKey,
		actorId: parseIdParam(params.get('actorId')) ?? undefined,
		changeId,
		from,
		to,
		page,
		recordKeyError,
		rangeError,
	};
}

/** True when a filter is wrong. The list is not asked for, because the answer would not match what is shown. */
export function hasFilterError(filters: AuditFilters): boolean {
	return filters.recordKeyError !== undefined || filters.rangeError !== undefined;
}

export function hasAuditFilters(filters: AuditFilters): boolean {
	return (
		filters.table !== undefined ||
		filters.action !== undefined ||
		filters.recordKey !== '' ||
		filters.actorId !== undefined ||
		filters.changeId !== undefined ||
		filters.from !== undefined ||
		filters.to !== undefined
	);
}

export function toAuditParams(filters: AuditFilters): AuditListParams {
	return {
		table: filters.table,
		action: filters.action,
		recordKey: filters.recordKey === '' ? undefined : filters.recordKey,
		actorId: filters.actorId,
		changeId: filters.changeId,
		from: filters.from,
		to: filters.to,
		page: filters.page,
		pageSize: AUDIT_PAGE_SIZE,
	};
}
