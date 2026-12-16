import { SEARCH_MAX_LENGTH } from './reviews';
import type { TeamMember } from '../types/participants';
import { MIN_PEERS } from './peers';

/** Below this many reports a search box cannot help (U7). */
export const TEAM_SEARCH_MIN = 8;

export type TeamShow = 'review' | 'peers';

export interface TeamFilters {
	show?: TeamShow;
	q: string;
}

export const TEAM_SHOW_LABELS: Record<TeamShow, string> = {
	review: 'My reviews to write',
	peers: 'Need peers',
};

const SHOWS: TeamShow[] = ['review', 'peers'];

export function parseTeamFilters(params: URLSearchParams): TeamFilters {
	const show = params.get('show');
	return {
		show: SHOWS.find((value) => value === show),
		q: (params.get('q') ?? '').slice(0, SEARCH_MAX_LENGTH),
	};
}

export function hasTeamFilters(filters: TeamFilters): boolean {
	return filters.show !== undefined || filters.q.trim() !== '';
}

/** The manager still has to write the review about this person. No review exists when the manager is not in the cycle. */
export function needsMyReview(member: TeamMember): boolean {
	return member.manager !== null && member.manager.status !== 'submitted';
}

/** Fewer than 3 peers. An inactive person is not counted, like the server's list of gaps. */
export function needsPeers(member: TeamMember): boolean {
	return member.user.isActive && member.peers.chosen < MIN_PEERS;
}

export function filterTeam(items: TeamMember[], filters: TeamFilters): TeamMember[] {
	const needle = filters.q.trim().toLowerCase();
	return items.filter((member) => {
		if (filters.show === 'review' && !needsMyReview(member)) return false;
		if (filters.show === 'peers' && !needsPeers(member)) return false;
		if (needle && !member.user.name.toLowerCase().includes(needle)) return false;
		return true;
	});
}

export function countTeam(items: TeamMember[]): { all: number; review: number; peers: number } {
	return {
		all: items.length,
		review: items.filter(needsMyReview).length,
		peers: items.filter(needsPeers).length,
	};
}

/** The report to write about next: a started review first, then the first one not started. */
export function nextManagerReview(items: TeamMember[]): TeamMember | null {
	const open = items.filter(needsMyReview);
	return open.find((member) => member.manager?.status === 'draft') ?? open[0] ?? null;
}
