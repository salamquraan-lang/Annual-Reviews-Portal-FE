import { request } from './client';
import type { TeamList, TeamMemberDetail } from '../types/participants';

export const teamApi = {
	list: (cycleId: number) => request<TeamList>('GET', `/cycles/${cycleId}/team`, undefined, { auth: true }),
	member: (cycleId: number, userId: number) =>
		request<TeamMemberDetail>('GET', `/cycles/${cycleId}/team/${userId}`, undefined, { auth: true }),
};
