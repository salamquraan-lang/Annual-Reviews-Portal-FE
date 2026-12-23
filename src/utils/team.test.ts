import { describe, expect, it } from 'vitest';
import { makeTeamMember } from '../test/peopleFixtures';
import { countTeam, filterTeam, hasTeamFilters, needsMyReview, needsPeers, nextManagerReview, parseTeamFilters } from './team';

const members = [
	makeTeamMember(1, 'Anna', { manager: { assignmentId: 12, status: 'submitted', submittedAt: '2026-12-01T00:00:00Z' }, peers: { chosen: 3, submitted: 3 } }),
	makeTeamMember(2, 'Bassam', { manager: { assignmentId: 22, status: 'draft', submittedAt: null }, peers: { chosen: 2, submitted: 0 } }),
	makeTeamMember(3, 'Carla', { peers: { chosen: 0, submitted: 0 } }),
	makeTeamMember(4, 'Dina', { user: { id: 4, name: 'Dina', isActive: false }, peers: { chosen: 0, submitted: 0 } }),
];

describe('team rules', () => {
	it('needs peers below three, and never for an inactive person', () => {
		expect(members.map(needsPeers)).toEqual([false, true, true, false]);
	});

	it('needs my review until it is submitted', () => {
		expect(members.map(needsMyReview)).toEqual([false, true, true, true]);
	});

	it('counts for the tiles', () => {
		expect(countTeam(members)).toEqual({ all: 4, review: 3, peers: 2 });
	});

	it('filters by what is left and by name', () => {
		expect(filterTeam(members, { show: 'peers', q: '' }).map((m) => m.user.name)).toEqual(['Bassam', 'Carla']);
		expect(filterTeam(members, { show: 'review', q: 'ca' }).map((m) => m.user.name)).toEqual(['Carla']);
		expect(filterTeam(members, { q: '  AN ' }).map((m) => m.user.name)).toEqual(['Anna']);
	});

	it('has no review to write when the manager is not in the cycle', () => {
		const without = makeTeamMember(5, 'Eman', { manager: null });
		expect(needsMyReview(without)).toBe(false);
		expect(countTeam([...members, without])).toEqual({ all: 5, review: 3, peers: 3 });
		expect(nextManagerReview([without])).toBeNull();
		expect(nextManagerReview([without, members[2]])?.user.name).toBe('Carla');
	});

	it('picks a started review before one not started', () => {
		expect(nextManagerReview(members)?.user.name).toBe('Bassam');
		expect(nextManagerReview([members[0]])).toBeNull();
		expect(nextManagerReview(members.filter((m) => m.user.name !== 'Bassam'))?.user.name).toBe('Carla');
	});
});

describe('parseTeamFilters', () => {
	it('reads known values and ignores bad ones', () => {
		expect(parseTeamFilters(new URLSearchParams('show=peers&q=ann'))).toEqual({ show: 'peers', q: 'ann' });
		expect(parseTeamFilters(new URLSearchParams('show=nope'))).toEqual({ show: undefined, q: '' });
	});

	it('cuts a long search to 100 characters', () => {
		expect(parseTeamFilters(new URLSearchParams(`q=${'x'.repeat(150)}`)).q).toHaveLength(100);
	});

	it('knows when a filter is active', () => {
		expect(hasTeamFilters({ q: '' })).toBe(false);
		expect(hasTeamFilters({ q: ' ' })).toBe(false);
		expect(hasTeamFilters({ show: 'review', q: '' })).toBe(true);
	});
});
