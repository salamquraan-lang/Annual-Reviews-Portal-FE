import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { participantsApi } from '../api/participants';
import type { NotInCycleParams } from '../types/participants';

export const participantKeys = {
	all: ['participants'] as const,
	notInCycle: (cycleId: number, params: NotInCycleParams) =>
		[...participantKeys.all, 'not-in-cycle', cycleId, params] as const,
};

export function useNotInCycle(cycleId: number, params: NotInCycleParams) {
	return useQuery({
		queryKey: participantKeys.notInCycle(cycleId, params),
		queryFn: () => participantsApi.listNotInCycle(cycleId, params),
		placeholderData: keepPreviousData,
	});
}

export function useAddParticipant(cycleId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (userId: number) => participantsApi.add(cycleId, userId),
		// A person who joins leaves the list, even when the add failed: the data may have changed.
		onSettled: () => queryClient.invalidateQueries({ queryKey: participantKeys.all }),
	});
}
