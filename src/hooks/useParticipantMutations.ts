import { useMutation, useQueryClient } from '@tanstack/react-query';
import { participantsApi } from '../api/participants';
import type { ParticipantDetail, RefreshResponse } from '../types/participants';
import { assignmentKeys, participantKeys } from './useParticipants';
import { peerKeys } from './usePeers';
import { teamKeys } from './useTeam';

interface RefreshVariables {
	/** The ids the admin has seen and agreed to discard. Leave it out for the first call. */
	discardAssignmentIds?: number[];
}

/** PART-4. The answer is the participant after the refresh, so the detail page is written at once. */
export function useRefreshParticipant(cycleId: number, userId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ discardAssignmentIds }: RefreshVariables) =>
			participantsApi.refresh(cycleId, userId, discardAssignmentIds),
		onSuccess: (response: RefreshResponse) => {
			const { changes: _changes, ...detail } = response;
			queryClient.setQueryData<ParticipantDetail>(participantKeys.detail(cycleId, userId), detail);
		},
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: participantKeys.root(cycleId) }),
				queryClient.invalidateQueries({ queryKey: assignmentKeys.root(cycleId) }),
				queryClient.invalidateQueries({ queryKey: peerKeys.gapsRoot(cycleId) }),
				queryClient.invalidateQueries({ queryKey: teamKeys.all }),
			]),
	});
}

/** PART-5. A person who joins leaves the not-in-cycle list and appears in the cycle lists. */
export function useAddParticipant(cycleId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (userId: number) => participantsApi.add(cycleId, userId),
		// Also after a failed add: the data may have changed since the list was loaded.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: participantKeys.root(cycleId) }),
				queryClient.invalidateQueries({ queryKey: assignmentKeys.root(cycleId) }),
				queryClient.invalidateQueries({ queryKey: peerKeys.gapsRoot(cycleId) }),
				queryClient.invalidateQueries({ queryKey: teamKeys.all }),
			]),
	});
}
