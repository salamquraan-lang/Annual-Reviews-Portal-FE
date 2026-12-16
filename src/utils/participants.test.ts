import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { discardRequired, makeAssignment, makeChanges, makeDiscard } from '../test/peopleFixtures';
import {
	canOpenReview,
	canTypeDiscard,
	discardIds,
	discardLine,
	formatDay,
	hasAssignmentFilters,
	isPastLastPage,
	isUpToDate,
	parseAssignmentFilters,
	parseDiscardDetails,
	parseGapFilters,
	parseParticipantFilters,
	personLabel,
	refreshSummary,
	searchParam,
	toAssignmentParams,
	toCandidateParams,
	toParticipantParams,
} from './participants';

describe('parseParticipantFilters', () => {
	it('reads every filter', () => {
		expect(parseParticipantFilters(new URLSearchParams('q=dan&departmentId=3&managerId=12&page=2'))).toEqual({
			q: 'dan',
			departmentId: 3,
			managerId: 12,
			page: 2,
		});
	});

	it('ignores values that are not ids or pages', () => {
		const filters = parseParticipantFilters(new URLSearchParams('departmentId=abc&managerId=-4&page=0'));
		expect(filters).toEqual({ q: '', departmentId: undefined, managerId: undefined, page: 1 });
		expect(parseParticipantFilters(new URLSearchParams('page=1.5')).page).toBe(1);
		expect(parseParticipantFilters(new URLSearchParams('managerId=99999999999999999999')).managerId).toBeUndefined();
	});

	it('sends the search trimmed and leaves it out when empty', () => {
		expect(searchParam('  dan ')).toBe('dan');
		expect(searchParam('   ')).toBeUndefined();
		const params = toParticipantParams({ q: ' ', page: 3, managerId: 4 });
		expect(params).toEqual({ search: undefined, departmentId: undefined, managerId: 4, page: 3, pageSize: 20 });
	});
});

describe('parseAssignmentFilters', () => {
	it('reads type, status and people', () => {
		const filters = parseAssignmentFilters(new URLSearchParams('type=peer&status=draft&reviewerId=5&revieweeId=6&userId=7&departmentId=2'));
		expect(filters).toMatchObject({ type: 'peer', status: 'draft', reviewerId: 5, revieweeId: 6, userId: 7, departmentId: 2 });
		expect(hasAssignmentFilters(filters)).toBe(true);
	});

	it('ignores an unknown type or status', () => {
		const filters = parseAssignmentFilters(new URLSearchParams('type=boss&status=late'));
		expect(filters.type).toBeUndefined();
		expect(filters.status).toBeUndefined();
		expect(hasAssignmentFilters(filters)).toBe(false);
	});

	it('maps to the names the server expects', () => {
		const params = toAssignmentParams(parseAssignmentFilters(new URLSearchParams('type=upward&status=submitted&userId=7')));
		expect(params).toEqual({
			reviewType: 'upward',
			status: 'submitted',
			departmentId: undefined,
			reviewerId: undefined,
			revieweeId: undefined,
			userId: 7,
			page: 1,
			pageSize: 20,
		});
	});
});

describe('other filters', () => {
	it('reads the gap filters', () => {
		expect(parseGapFilters(new URLSearchParams('managerId=2&page=4'))).toEqual({ departmentId: undefined, managerId: 2, page: 4 });
	});

	it('builds the picker parameters with a short page', () => {
		expect(toCandidateParams(' ann ', 3, 2)).toEqual({ search: 'ann', departmentId: 3, page: 2, pageSize: 10 });
	});

	it('knows when a page is past the end', () => {
		expect(isPastLastPage(1, 0, 20)).toBe(false);
		expect(isPastLastPage(2, 20, 20)).toBe(true);
		expect(isPastLastPage(2, 21, 20)).toBe(false);
	});

	it('names a person from a link by the name when it is known', () => {
		expect(personLabel(7, 'Dana Cohen')).toBe('Dana Cohen');
		expect(personLabel(7, undefined)).toBe('person #7');
	});

	it('falls back to the raw text for a date it cannot read', () => {
		expect(formatDay('not a date')).toBe('not a date');
		expect(formatDay('2026-12-01T08:00:00Z')).toMatch(/2026/);
	});
});

describe('canOpenReview', () => {
	it('opens a submitted review and the admin own reviews', () => {
		expect(canOpenReview(makeAssignment(1, { status: 'submitted' }), 2)).toBe(true);
		expect(canOpenReview(makeAssignment(2, { reviewer: { id: 2, name: 'Ada' } }), 2)).toBe(true);
		expect(canOpenReview(makeAssignment(3, { status: 'draft' }), 2)).toBe(false);
	});
});

describe('discard details (E19)', () => {
	it('reads the list from the 409', () => {
		const items = [makeDiscard(5), makeDiscard(6, { reviewType: 'upward', status: 'submitted' })];
		expect(parseDiscardDetails(discardRequired(items))).toEqual(items);
		expect(discardIds(items)).toEqual([5, 6]);
	});

	it('is null for another error, an empty list or details of the wrong shape', () => {
		expect(parseDiscardDetails(new ApiError(409, 'CYCLE_NOT_OPEN', 'x'))).toBeNull();
		expect(parseDiscardDetails(new Error('x'))).toBeNull();
		expect(parseDiscardDetails(discardRequired([]))).toBeNull();
		expect(parseDiscardDetails(new ApiError(409, 'DISCARD_NOT_CONFIRMED', 'x', [{ field: 'a', message: 'b' }]))).toBeNull();
		expect(parseDiscardDetails(new ApiError(409, 'DISCARD_NOT_CONFIRMED', 'x', [{ ...makeDiscard(1), status: 'weird' }] as never))).toBeNull();
	});

	it('writes one line per review', () => {
		expect(discardLine(makeDiscard(5))).toBe('Peer review by Omar Aziz about Eli Employee (In progress)');
	});

	it('accepts the word in any case with spaces around it', () => {
		expect(canTypeDiscard(' Discard ')).toBe(true);
		expect(canTypeDiscard('discar')).toBe(false);
		expect(canTypeDiscard('')).toBe(false);
	});
});

describe('refreshSummary', () => {
	it('is up to date when nothing changed', () => {
		expect(isUpToDate(makeChanges())).toBe(true);
		expect(refreshSummary(makeChanges())).toEqual([]);
	});

	it('describes a department change alone', () => {
		const changes = makeChanges({ department: { from: { id: 1, name: 'Sales' }, to: { id: 2, name: 'Support' } } });
		expect(isUpToDate(changes)).toBe(false);
		expect(refreshSummary(changes)).toEqual(['Department: Sales → Support']);
	});

	it('describes a manager change with the reviews it created and removed', () => {
		const changes = makeChanges({
			manager: { from: null, to: { id: 4, name: 'Noor Ali' } },
			createdAssignmentIds: [11, 12],
			removedAssignmentIds: [7],
		});
		expect(refreshSummary(changes)).toEqual(['Manager: none → Noor Ali', '2 reviews created', '1 review removed']);
	});
});
