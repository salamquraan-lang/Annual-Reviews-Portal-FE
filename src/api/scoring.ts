import { request } from './client';
import { toQuery } from './query';
import type { Page } from '../types/common';
import type {
	MyResult,
	MyResultListItem,
	ResultAdjustInput,
	ResultDetail,
	ResultListItem,
	ResultListParams,
	ScoreWeights,
	ScoreWeightsInput,
	TeamResult,
	TeamResultItem,
} from '../types/scoring';

const auth = { auth: true };

export const scoringApi = {
	weights: (cycleId: number) => request<ScoreWeights>('GET', `/cycles/${cycleId}/score-weights`, undefined, auth),
	setWeights: (cycleId: number, weights: ScoreWeightsInput) =>
		request<ScoreWeights>('PUT', `/cycles/${cycleId}/score-weights`, weights, auth),
	results: (cycleId: number, params: ResultListParams = {}) =>
		request<Page<ResultListItem>>('GET', `/cycles/${cycleId}/results${toQuery(params)}`, undefined, auth),
	result: (cycleId: number, userId: number) =>
		request<ResultDetail>('GET', `/cycles/${cycleId}/results/${userId}`, undefined, auth),
	adjust: (cycleId: number, userId: number, input: ResultAdjustInput) =>
		request<ResultDetail>('PUT', `/cycles/${cycleId}/results/${userId}/adjustment`, input, auth),
	myResults: () => request<{ items: MyResultListItem[] }>('GET', '/users/me/results', undefined, auth),
	myResult: (cycleId: number) => request<MyResult>('GET', `/users/me/results/${cycleId}`, undefined, auth),
	teamResults: (cycleId: number) =>
		request<{ items: TeamResultItem[] }>('GET', `/cycles/${cycleId}/team-results`, undefined, auth),
	teamResult: (cycleId: number, userId: number) =>
		request<TeamResult>('GET', `/cycles/${cycleId}/team-results/${userId}`, undefined, auth),
};
