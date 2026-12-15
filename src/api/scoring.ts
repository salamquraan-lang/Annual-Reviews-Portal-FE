import { request } from './client';
import { toQuery } from './query';
import {
	serverAdjustment,
	shownMyResult,
	shownMyResultItem,
	shownPage,
	shownResult,
	shownResultItem,
	shownTeamItem,
	shownTeamResult,
} from './scoreScale';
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
	// Scores are shown out of 10: see scoreScale.ts.
	results: (cycleId: number, params: ResultListParams = {}) =>
		request<Page<ResultListItem>>('GET', `/cycles/${cycleId}/results${toQuery(params)}`, undefined, auth).then(
			(page) => shownPage(page, shownResultItem),
		),
	result: (cycleId: number, userId: number) =>
		request<ResultDetail>('GET', `/cycles/${cycleId}/results/${userId}`, undefined, auth).then(shownResult),
	adjust: (cycleId: number, userId: number, input: ResultAdjustInput) =>
		request<ResultDetail>(
			'PUT',
			`/cycles/${cycleId}/results/${userId}/adjustment`,
			serverAdjustment(input),
			auth,
		).then(shownResult),
	myResults: () =>
		request<{ items: MyResultListItem[] }>('GET', '/users/me/results', undefined, auth).then((list) => ({
			items: list.items.map(shownMyResultItem),
		})),
	myResult: (cycleId: number) =>
		request<MyResult>('GET', `/users/me/results/${cycleId}`, undefined, auth).then(shownMyResult),
	teamResults: (cycleId: number) =>
		request<{ items: TeamResultItem[] }>('GET', `/cycles/${cycleId}/team-results`, undefined, auth).then((list) => ({
			items: list.items.map(shownTeamItem),
		})),
	teamResult: (cycleId: number, userId: number) =>
		request<TeamResult>('GET', `/cycles/${cycleId}/team-results/${userId}`, undefined, auth).then(shownTeamResult),
};
