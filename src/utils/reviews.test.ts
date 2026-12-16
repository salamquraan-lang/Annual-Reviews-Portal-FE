import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { makeForm, makeMyAssignment, makeQuestion, makeSubmittedForm } from '../test/reviewFixtures';
import {
	actionLabel,
	applySent,
	changedItems,
	countAssignments,
	countCodePoints,
	emptyBaseline,
	filterAssignments,
	flattenQuestions,
	groupByType,
	hasActiveFilters,
	isLockError,
	isTooLong,
	lockNotice,
	missingRatingIds,
	nextToDo,
	parseReviewFilters,
	ratingProgress,
	reviewErrorMessage,
	revieweeLabel,
	toDraft,
	tooLongIds,
	typesPresent,
	visibilityNote,
} from './reviews';

const form = makeForm();
const questions = flattenQuestions(form.sections);

describe('draft', () => {
	it('starts from the saved answers, with an empty comment for none', () => {
		const saved = makeForm({
			sections: [
				{
					criterion: { id: 1, name: 'A' },
					questions: [makeQuestion(1, 'rating', { rating: 4, comment: 'Good' }), makeQuestion(2, 'text')],
				},
			],
		});
		expect(toDraft(saved.sections)).toEqual({
			1: { rating: 4, comment: 'Good' },
			2: { rating: null, comment: '' },
		});
	});

	it('lists the questions in form order', () => {
		expect(questions.map((q) => q.id)).toEqual([1, 2, 3, 4]);
	});
});

describe('changedItems', () => {
	const base = toDraft(form.sections);

	it('is empty when nothing changed', () => {
		expect(changedItems(base, base, questions)).toEqual([]);
	});

	it('sends a changed rating with both keys', () => {
		const draft = { ...base, 1: { rating: 4, comment: '' } };
		expect(changedItems(draft, base, questions)).toEqual([{ questionId: 1, rating: 4, comment: null }]);
	});

	it('sends a blank comment as null, and a blank-only edit is not a change', () => {
		const draft = { ...base, 3: { rating: null, comment: '   ' } };
		expect(changedItems(draft, base, questions)).toEqual([]);
	});

	it('sends both keys null when an answer is cleared', () => {
		const saved = { ...base, 1: { rating: 4, comment: 'Good' } };
		const draft = { ...saved, 1: { rating: null, comment: '' } };
		expect(changedItems(draft, saved, questions)).toEqual([{ questionId: 1, rating: null, comment: null }]);
	});

	it('never sends a rating for a written question', () => {
		const draft = { ...base, 3: { rating: 5, comment: 'Text' } };
		expect(changedItems(draft, base, questions)).toEqual([{ questionId: 3, rating: null, comment: 'Text' }]);
	});

	it('leaves out a comment that is too long', () => {
		const draft = { ...base, 3: { rating: null, comment: 'a'.repeat(2001) } };
		expect(changedItems(draft, base, questions)).toEqual([]);
		expect(tooLongIds(draft, questions)).toEqual([3]);
	});

	it('sends the rating of a too-long answer with the comment that was sent before', () => {
		const saved = { ...base, 1: { rating: 2, comment: 'Old' } };
		const draft = { ...saved, 1: { rating: 5, comment: 'a'.repeat(2001) } };
		expect(changedItems(draft, saved, questions)).toEqual([{ questionId: 1, rating: 5, comment: 'Old' }]);
	});

	it('follows the order of the form', () => {
		const draft = { ...base, 4: { rating: 1, comment: '' }, 1: { rating: 2, comment: '' } };
		expect(changedItems(draft, base, questions).map((i) => i.questionId)).toEqual([1, 4]);
	});

	it('treats every filled answer as unsent after an empty baseline', () => {
		const draft = { ...base, 1: { rating: 2, comment: '' }, 3: { rating: null, comment: 'x' } };
		expect(changedItems(draft, emptyBaseline(questions), questions).map((i) => i.questionId)).toEqual([1, 3]);
	});

	it('applySent makes the sent items the new baseline', () => {
		const items = [{ questionId: 1, rating: 4, comment: null }];
		const next = applySent(base, items);
		expect(next[1]).toEqual({ rating: 4, comment: '' });
		expect(changedItems({ ...base, 1: { rating: 4, comment: '' } }, next, questions)).toEqual([]);
	});
});

describe('comment length', () => {
	it('counts an emoji once, like the server', () => {
		expect(countCodePoints('😀😀😀')).toBe(3);
		expect(isTooLong('😀'.repeat(2000))).toBe(false);
		expect(isTooLong('😀'.repeat(2001))).toBe(true);
	});

	it('ignores spaces around the text', () => {
		expect(isTooLong(` ${'a'.repeat(2000)} `)).toBe(false);
		expect(isTooLong('a'.repeat(2001))).toBe(true);
	});
});

describe('progress', () => {
	const base = toDraft(form.sections);

	it('counts rated questions, rating questions and comments', () => {
		const draft = { ...base, 1: { rating: 4, comment: 'x' }, 3: { rating: null, comment: 'y' } };
		expect(ratingProgress(questions, draft)).toEqual({ rated: 1, total: 3, commented: 2 });
	});

	it('lists the missing ratings, never a written question', () => {
		const draft = { ...base, 2: { rating: 3, comment: '' } };
		expect(missingRatingIds(questions, draft)).toEqual([1, 4]);
	});
});

describe('messages', () => {
	it('says who can read each type', () => {
		expect(visibilityNote('self', 'Dana')).toContain('manager and HR');
		expect(visibilityNote('manager', 'Dana')).toContain('person you review cannot');
		expect(visibilityNote('peer', 'Dana')).toContain("Dana's manager and HR");
		expect(visibilityNote('upward', 'Dana')).toContain('Only HR');
	});

	it('maps the codes the review routes answer', () => {
		expect(reviewErrorMessage(new ApiError(0, 'NETWORK_ERROR', 'x'))).toBe('Check your connection.');
		expect(reviewErrorMessage(new ApiError(429, 'TOO_MANY_REQUESTS', 'x'))).toContain('Too many');
		expect(reviewErrorMessage(new ApiError(403, 'PASSWORD_CHANGE_REQUIRED', 'x'))).toContain('change your password');
	});

	it('uses the server message for an unknown code and a fallback for other errors', () => {
		expect(reviewErrorMessage(new ApiError(500, 'WEIRD', 'The server had a problem.'))).toBe('The server had a problem.');
		expect(reviewErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
	});

	it('knows which codes lock the review', () => {
		expect(isLockError(new ApiError(409, 'CYCLE_NOT_OPEN', 'x'))).toBe(true);
		expect(isLockError(new ApiError(409, 'ASSIGNMENT_SUBMITTED', 'x'))).toBe(true);
		expect(isLockError(new ApiError(409, 'TRY_AGAIN', 'x'))).toBe(false);
		expect(isLockError(new Error('x'))).toBe(false);
	});
});

describe('lockNotice', () => {
	it('says when the reviewer submitted', () => {
		expect(lockNotice(makeSubmittedForm(), false)).toMatch(/^You submitted this review on .+ It can no longer be edited\.$/);
	});

	it('says the cycle is not open for an unsubmitted review of the caller', () => {
		const locked = makeForm({ assignment: { ...makeForm().assignment, editable: false } });
		expect(lockNotice(locked, false)).toContain('cycle is not open');
	});

	it('adds that changes were lost', () => {
		const locked = makeForm({ assignment: { ...makeForm().assignment, editable: false } });
		expect(lockNotice(locked, true)).toContain('were not kept');
	});

	it('does not claim the reader submitted someone else’s review, and gives no reason for an unsubmitted one', () => {
		const other = makeSubmittedForm({ reviewer: { id: 9, name: 'Rita' } });
		expect(lockNotice(other, false)).toMatch(/^This review was submitted/);
		const unsubmitted = makeForm({ reviewer: { id: 9, name: 'Rita' }, assignment: { ...makeForm().assignment, editable: false } });
		expect(lockNotice(unsubmitted, false)).toBeNull();
	});
});

describe('my reviews', () => {
	const items = [
		makeMyAssignment(1, { reviewType: 'self', status: 'submitted', reviewee: { id: 5, name: 'Me Myself' } }),
		makeMyAssignment(2, { reviewType: 'manager', status: 'pending', reviewee: { id: 11, name: 'Omar Haddad' } }),
		makeMyAssignment(3, { reviewType: 'peer', status: 'draft', overdue: true, reviewee: { id: 12, name: 'Dana Cohen' } }),
		makeMyAssignment(4, { reviewType: 'peer', status: 'pending', reviewee: { id: 13, name: 'Noor Ali' } }),
		makeMyAssignment(5, { reviewType: 'peer', status: 'submitted', overdue: true, reviewee: { id: 14, name: 'Sam Lee' } }),
	];

	it('parses filters and drops bad values', () => {
		expect(parseReviewFilters(new URLSearchParams('status=todo&type=peer&q=dan'))).toEqual({
			status: 'todo',
			type: 'peer',
			q: 'dan',
		});
		expect(parseReviewFilters(new URLSearchParams('status=nope&type=boss'))).toEqual({
			status: undefined,
			type: undefined,
			q: '',
		});
		expect(parseReviewFilters(new URLSearchParams(`q=${'a'.repeat(300)}`)).q).toHaveLength(100);
	});

	it('knows when a filter is active', () => {
		expect(hasActiveFilters({ q: '' })).toBe(false);
		expect(hasActiveFilters({ q: '  ' })).toBe(false);
		expect(hasActiveFilters({ q: 'a' })).toBe(true);
		expect(hasActiveFilters({ status: 'todo', q: '' })).toBe(true);
	});

	it('filters by status', () => {
		expect(filterAssignments(items, { status: 'todo', q: '' }).map((i) => i.id)).toEqual([2, 3, 4]);
		expect(filterAssignments(items, { status: 'submitted', q: '' }).map((i) => i.id)).toEqual([1, 5]);
	});

	it('does not call a submitted review overdue', () => {
		expect(filterAssignments(items, { status: 'overdue', q: '' }).map((i) => i.id)).toEqual([3]);
		expect(countAssignments(items)).toEqual({ all: 5, todo: 3, submitted: 2, overdue: 1 });
	});

	it('filters by type and by name, ignoring case', () => {
		expect(filterAssignments(items, { type: 'peer', q: '' }).map((i) => i.id)).toEqual([3, 4, 5]);
		expect(filterAssignments(items, { q: 'DAN' }).map((i) => i.id)).toEqual([3]);
	});

	it('groups by type in form order and keeps the server order inside a group', () => {
		const groups = groupByType(items);
		expect(groups.map((g) => g.type)).toEqual(['self', 'manager', 'peer']);
		expect(groups[2].items.map((i) => i.id)).toEqual([3, 4, 5]);
		expect(typesPresent(items)).toEqual(['self', 'manager', 'peer']);
	});

	it('picks the first draft before the first not started', () => {
		expect(nextToDo(items)?.id).toBe(3);
		expect(nextToDo(items, 3)?.id).toBe(2);
		expect(nextToDo([items[0]])).toBeNull();
	});

	it('labels the action and the person', () => {
		expect(actionLabel('pending')).toBe('Start');
		expect(actionLabel('draft')).toBe('Continue');
		expect(actionLabel('submitted')).toBe('View');
		expect(revieweeLabel(items[0], 5)).toBe('Yourself');
		expect(revieweeLabel(items[1], 5)).toBe('Omar Haddad');
	});
});
