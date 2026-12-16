import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { peersApi } from '../api/peers';
import type {
	CandidateParams,
	ParticipantDetail,
	PeerGapParams,
	PeerList,
	TeamMemberDetail,
} from '../types/participants';
import { applyPeerListToDetail, applyPeerListToMember } from '../utils/peers';
import { cycleKeys } from './useCycles';
import { assignmentKeys, participantKeys } from './useParticipants';
import { teamKeys } from './useTeam';

export const peerKeys = {
	candidatesRoot: (cycleId: number, userId: number) =>
		[...cycleKeys.all, 'peer-candidates', cycleId, userId] as const,
	candidates: (cycleId: number, userId: number, params: CandidateParams) =>
		[...peerKeys.candidatesRoot(cycleId, userId), params] as const,
	gapsRoot: (cycleId: number) => [...cycleKeys.all, 'peer-gaps', cycleId] as const,
	gaps: (cycleId: number, params: PeerGapParams) => [...peerKeys.gapsRoot(cycleId), params] as const,
};

/** People who can still be chosen as a peer of this person. The server decides who is listed. */
export function usePeerCandidates(cycleId: number, userId: number, params: CandidateParams) {
	return useQuery({
		queryKey: peerKeys.candidates(cycleId, userId, params),
		queryFn: () => peersApi.candidates(cycleId, userId, params),
		placeholderData: keepPreviousData,
		// A person is chosen in one place and listed in another. Never show a stale list.
		staleTime: 0,
	});
}

export function usePeerGaps(cycleId: number, params: PeerGapParams) {
	return useQuery({
		queryKey: peerKeys.gaps(cycleId, params),
		queryFn: () => peersApi.gaps(cycleId, params),
		placeholderData: keepPreviousData,
	});
}

/**
 * Choosing and removing both answer with the whole list after the change.
 * It is written into the two places that hold a peer list (E15), then everything that counts peers is refreshed.
 */
function usePeerChange(cycleId: number, userId: number) {
	const queryClient = useQueryClient();

	function store(list: PeerList) {
		queryClient.setQueryData<TeamMemberDetail>(teamKeys.member(cycleId, userId), (old) =>
			old ? applyPeerListToMember(old, list) : old,
		);
		queryClient.setQueryData<ParticipantDetail>(participantKeys.detail(cycleId, userId), (old) =>
			old ? applyPeerListToDetail(old, list) : old,
		);
	}

	function refresh() {
		return Promise.all([
			queryClient.invalidateQueries({ queryKey: teamKeys.list(cycleId) }),
			queryClient.invalidateQueries({ queryKey: teamKeys.member(cycleId, userId) }),
			queryClient.invalidateQueries({ queryKey: participantKeys.detail(cycleId, userId) }),
			queryClient.invalidateQueries({ queryKey: assignmentKeys.root(cycleId) }),
			queryClient.invalidateQueries({ queryKey: peerKeys.candidatesRoot(cycleId, userId) }),
			queryClient.invalidateQueries({ queryKey: peerKeys.gapsRoot(cycleId) }),
		]);
	}

	return { store, refresh };
}

export function useAddPeer(cycleId: number, userId: number) {
	const { store, refresh } = usePeerChange(cycleId, userId);
	return useMutation({
		mutationFn: (peerId: number) => peersApi.add(cycleId, userId, peerId),
		onSuccess: store,
		// Also after an error: PEER_ALREADY_CHOSEN means the lists on screen are old.
		onSettled: refresh,
	});
}

export function useRemovePeer(cycleId: number, userId: number) {
	const { store, refresh } = usePeerChange(cycleId, userId);
	return useMutation({
		mutationFn: (peerId: number) => peersApi.remove(cycleId, userId, peerId),
		onSuccess: store,
		onSettled: refresh,
	});
}
