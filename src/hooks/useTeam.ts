import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { teamApi } from '../api/team';
import { myWorkKeys } from './useMyWork';

export const teamKeys = {
	all: [...myWorkKeys.all, 'team'] as const,
	list: (cycleId: number) => [...teamKeys.all, 'list', cycleId] as const,
	member: (cycleId: number, userId: number) => [...teamKeys.all, 'member', cycleId, userId] as const,
};

/** My direct reports in a cycle. An empty list is a normal answer for a person with no reports. */
export function useTeam(cycleId: number | undefined) {
	return useQuery({
		queryKey: teamKeys.list(cycleId ?? 0),
		queryFn: () => teamApi.list(cycleId as number),
		enabled: cycleId !== undefined,
		placeholderData: keepPreviousData,
	});
}

export function useTeamMember(cycleId: number | undefined, userId: number | null) {
	return useQuery({
		queryKey: teamKeys.member(cycleId ?? 0, userId ?? 0),
		queryFn: () => teamApi.member(cycleId as number, userId as number),
		enabled: cycleId !== undefined && userId !== null,
	});
}
