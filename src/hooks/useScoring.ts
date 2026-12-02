import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { scoringApi } from '../api/scoring';
import type { ResultAdjustInput, ResultListParams, ScoreWeightsInput } from '../types/scoring';
import { cycleKeys } from './useCycles';

/**
 * The admin keys sit under the cycle keys, so opening, closing, reopening and finalizing a cycle
 * (which refresh every cycle key) also refresh its weights and results.
 */
export const scoringKeys = {
	weights: (cycleId: number) => [...cycleKeys.all, 'weights', cycleId] as const,
	results: (cycleId: number) => [...cycleKeys.all, 'results', cycleId] as const,
	resultList: (cycleId: number, params: ResultListParams) => [...scoringKeys.results(cycleId), 'list', params] as const,
	result: (cycleId: number, userId: number) => [...scoringKeys.results(cycleId), 'detail', userId] as const,
	mine: ['myResults'] as const,
	myResult: (cycleId: number) => [...scoringKeys.mine, cycleId] as const,
	team: (cycleId: number) => ['teamResults', cycleId] as const,
	teamMember: (cycleId: number, userId: number) => [...scoringKeys.team(cycleId), userId] as const,
};

export function useScoreWeights(cycleId: number) {
	return useQuery({ queryKey: scoringKeys.weights(cycleId), queryFn: () => scoringApi.weights(cycleId) });
}

export function useSetScoreWeights(cycleId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (weights: ScoreWeightsInput) => scoringApi.setWeights(cycleId, weights),
		onSuccess: (weights) => queryClient.setQueryData(scoringKeys.weights(cycleId), weights),
		// Weights that break a rule stop the cycle from opening, so the readiness changes too.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: scoringKeys.weights(cycleId) }),
				queryClient.invalidateQueries({ queryKey: cycleKeys.readiness(cycleId) }),
			]),
	});
}

export function useResults(cycleId: number, params: ResultListParams, enabled = true) {
	return useQuery({
		queryKey: scoringKeys.resultList(cycleId, params),
		queryFn: () => scoringApi.results(cycleId, params),
		placeholderData: keepPreviousData,
		enabled,
	});
}

export function useResult(cycleId: number, userId: number | null) {
	return useQuery({
		queryKey: scoringKeys.result(cycleId, userId ?? 0),
		queryFn: () => scoringApi.result(cycleId, userId as number),
		enabled: userId !== null,
	});
}

export function useAdjustResult(cycleId: number, userId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: ResultAdjustInput) => scoringApi.adjust(cycleId, userId, input),
		onSuccess: (detail) => queryClient.setQueryData(scoringKeys.result(cycleId, userId), detail),
		onSettled: () => queryClient.invalidateQueries({ queryKey: scoringKeys.results(cycleId) }),
	});
}

export function useMyResults() {
	return useQuery({ queryKey: scoringKeys.mine, queryFn: () => scoringApi.myResults() });
}

export function useMyResult(cycleId: number) {
	return useQuery({
		queryKey: scoringKeys.myResult(cycleId),
		queryFn: () => scoringApi.myResult(cycleId),
		enabled: Number.isInteger(cycleId),
	});
}

export function useTeamResults(cycleId: number | null) {
	return useQuery({
		queryKey: scoringKeys.team(cycleId ?? 0),
		queryFn: () => scoringApi.teamResults(cycleId as number),
		enabled: cycleId !== null,
	});
}

export function useTeamResult(cycleId: number, userId: number | null) {
	return useQuery({
		queryKey: scoringKeys.teamMember(cycleId, userId ?? 0),
		queryFn: () => scoringApi.teamResult(cycleId, userId as number),
		enabled: userId !== null,
	});
}
