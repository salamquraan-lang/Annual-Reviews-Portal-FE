import { describe, expect, it } from 'vitest';
import {
	PEER_HELP,
	applyPeerListToDetail,
	applyPeerListToMember,
	canRemovePeer,
	peerItemsFromAssignments,
	peerSummary,
	peerWarning,
	peersMissing,
	removeNeedsConfirm,
	submittedCount,
} from './peers';
import { makeDetail, makePeerItem, makePeerList, makeTeamDetail } from '../test/peopleFixtures';

describe('peer counts', () => {
	it('counts what is missing up to three and never below zero', () => {
		expect([0, 1, 2, 3, 4].map(peersMissing)).toEqual([3, 2, 1, 0, 0]);
	});

	it('warns below three in words, and not at three or more', () => {
		expect(peerWarning(0)).toBe('Needs 3 more');
		expect(peerWarning(2)).toBe('Needs 1 more');
		expect(peerWarning(3)).toBeNull();
		expect(peerWarning(5)).toBeNull();
	});

	it('describes the peers in one phrase', () => {
		expect(peerSummary(0, 0)).toBe('None chosen');
		expect(peerSummary(3, 1)).toBe('3 chosen, 1 submitted');
	});

	it('counts submitted peers', () => {
		expect(submittedCount([makePeerItem(1, 1, 'A', 'submitted'), makePeerItem(2, 2, 'B'), makePeerItem(3, 3, 'C', 'submitted')])).toBe(2);
	});

	it('explains the number three', () => {
		expect(PEER_HELP).toContain('3 peers');
	});
});

describe('removal rules (U30)', () => {
	it('never removes a submitted review', () => {
		expect(canRemovePeer('submitted')).toBe(false);
		expect(canRemovePeer('draft')).toBe(true);
		expect(canRemovePeer('pending')).toBe(true);
	});

	it('asks only when a started draft would be lost', () => {
		expect(removeNeedsConfirm('draft')).toBe(true);
		expect(removeNeedsConfirm('pending')).toBe(false);
		expect(removeNeedsConfirm('submitted')).toBe(false);
	});
});

describe('peerItemsFromAssignments', () => {
	it('takes only the peer reviews and sorts them by the peer name', () => {
		const items = peerItemsFromAssignments(makeDetail().assignmentsAsReviewee);
		expect(items.map((item) => item.peer.name)).toEqual(['Dana Cohen', 'Omar Aziz']);
		expect(items[0]).toEqual({ assignmentId: 103, peer: { id: 14, name: 'Dana Cohen' }, status: 'submitted' });
	});

	it('returns nothing when there are no peer reviews', () => {
		expect(peerItemsFromAssignments([])).toEqual([]);
	});
});

describe('applyPeerListToMember (E15)', () => {
	it('writes the list and the counts', () => {
		const list = makePeerList([makePeerItem(103, 14, 'Dana Cohen', 'submitted')]);
		const next = applyPeerListToMember(makeTeamDetail(), list);
		expect(next.peers).toEqual({ chosen: 1, submitted: 1, items: list.items });
		expect(next.selfAssignmentId).toBe(91);
	});

	it('does not change the old object', () => {
		const old = makeTeamDetail();
		applyPeerListToMember(old, makePeerList([]));
		expect(old.peers.chosen).toBe(2);
	});
});

describe('applyPeerListToDetail', () => {
	it('keeps the other reviews and the details of the peers that stay', () => {
		const detail = makeDetail();
		const list = makePeerList([makePeerItem(103, 14, 'Dana Cohen', 'submitted'), makePeerItem(105, 16, 'Noor Ali')]);
		const next = applyPeerListToDetail(detail, list);
		expect(next.assignmentsAsReviewee.map((item) => item.id)).toEqual([101, 102, 103, 105]);
		expect(next.assignmentsAsReviewee.find((item) => item.id === 103)?.submittedAt).toBe('2026-12-05T09:00:00Z');
		expect(next.assignmentsAsReviewee.find((item) => item.id === 105)).toMatchObject({
			reviewType: 'peer',
			status: 'pending',
			reviewer: { id: 16, name: 'Noor Ali' },
			reviewee: { id: 9, name: 'Eli Employee' },
		});
		expect(next.assignmentsAsReviewer).toBe(detail.assignmentsAsReviewer);
	});

	it('drops the peers that are not in the list', () => {
		const next = applyPeerListToDetail(makeDetail(), makePeerList([]));
		expect(next.assignmentsAsReviewee.map((item) => item.reviewType)).toEqual(['self', 'manager']);
	});
});
