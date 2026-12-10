import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rewardsApi } from '../api/rewards';
import type { BandInput, ProposalAdjustInput, ProposalDetail, ProposalListParams } from '../types/rewards';
import { cycleKeys } from './useCycles';

/** Under the cycle keys, so a cycle's status change refreshes its bands and proposals. */
export const rewardKeys = {
	bands: (cycleId: number) => [...cycleKeys.all, 'rewardBands', cycleId] as const,
	proposals: (cycleId: number) => [...cycleKeys.all, 'rewardProposals', cycleId] as const,
	proposalList: (cycleId: number, params: ProposalListParams) =>
		[...rewardKeys.proposals(cycleId), 'list', params] as const,
	proposal: (cycleId: number, id: number) => [...rewardKeys.proposals(cycleId), 'detail', id] as const,
};

export function useRewardBands(cycleId: number) {
	return useQuery({ queryKey: rewardKeys.bands(cycleId), queryFn: () => rewardsApi.bands(cycleId) });
}

/** Any band change: the list (and its gap and overlap warnings) is loaded again afterwards. */
export function useBandChange<Args>(cycleId: number, change: (args: Args) => Promise<unknown>) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: change,
		onSettled: () => queryClient.invalidateQueries({ queryKey: rewardKeys.bands(cycleId) }),
	});
}

export function useCreateBand(cycleId: number) {
	return useBandChange(cycleId, (input: BandInput) => rewardsApi.createBand(cycleId, input));
}

export function useUpdateBand(cycleId: number) {
	return useBandChange(cycleId, ({ id, changes }: { id: number; changes: Partial<BandInput> }) =>
		rewardsApi.updateBand(id, changes),
	);
}

export function useDeleteBand(cycleId: number) {
	return useBandChange(cycleId, (id: number) => rewardsApi.deleteBand(id));
}

export function useProposals(cycleId: number, params: ProposalListParams, enabled = true) {
	return useQuery({
		queryKey: rewardKeys.proposalList(cycleId, params),
		queryFn: () => rewardsApi.proposals(cycleId, params),
		placeholderData: keepPreviousData,
		enabled,
	});
}

export function useProposal(cycleId: number, id: number | null) {
	return useQuery({
		queryKey: rewardKeys.proposal(cycleId, id ?? 0),
		queryFn: () => rewardsApi.proposal(id as number),
		enabled: id !== null,
	});
}

export type ProposalAction =
	| { kind: 'approve' }
	| { kind: 'reject' }
	| { kind: 'reverse'; reason: string }
	| { kind: 'adjust'; input: ProposalAdjustInput };

function run(id: number, action: ProposalAction): Promise<ProposalDetail> {
	switch (action.kind) {
		case 'approve':
			return rewardsApi.approve(id);
		case 'reject':
			return rewardsApi.reject(id);
		case 'reverse':
			return rewardsApi.reverse(id, action.reason);
		case 'adjust':
			return rewardsApi.adjust(id, action.input);
	}
}

/** Approve, reject, reverse or adjust one proposal. The list is loaded again afterwards. */
export function useProposalAction(cycleId: number, id: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (action: ProposalAction) => run(id, action),
		onSuccess: (detail) => queryClient.setQueryData(rewardKeys.proposal(cycleId, id), detail),
		onSettled: () => queryClient.invalidateQueries({ queryKey: rewardKeys.proposals(cycleId) }),
	});
}
