import { request } from './client';
import { toQuery } from './query';
import type { Page } from '../types/common';
import type {
	AddedParticipant,
	AssignmentListParams,
	NotInCycleParams,
	NotInCyclePerson,
	Participant,
	ParticipantAssignment,
	ParticipantDetail,
	ParticipantListParams,
	RefreshResponse,
} from '../types/participants';

export const participantsApi = {
	list: (cycleId: number, params: ParticipantListParams = {}) =>
		request<Page<Participant>>('GET', `/cycles/${cycleId}/participants${toQuery(params)}`, undefined, { auth: true }),
	get: (cycleId: number, userId: number) =>
		request<ParticipantDetail>('GET', `/cycles/${cycleId}/participants/${userId}`, undefined, { auth: true }),
	/** PART-6: the active people who are not in the cycle, and why. Empty unless the cycle is open. */
	listNotInCycle: (cycleId: number, params: NotInCycleParams = {}) =>
		request<Page<NotInCyclePerson>>(
			'GET',
			`/cycles/${cycleId}/participants/not-in-cycle${toQuery(params)}`,
			undefined,
			{ auth: true },
		),
	/** PART-5: add a person to the open cycle. The server checks that they qualify. */
	add: (cycleId: number, userId: number) =>
		request<AddedParticipant>('POST', `/cycles/${cycleId}/participants`, { userId }, { auth: true }),
	/** Without a body the server answers 409 DISCARD_NOT_CONFIRMED when started reviews would be lost. */
	refresh: (cycleId: number, userId: number, discardAssignmentIds?: number[]) =>
		request<RefreshResponse>(
			'POST',
			`/cycles/${cycleId}/participants/${userId}/refresh`,
			discardAssignmentIds === undefined ? undefined : { discardAssignmentIds },
			{ auth: true },
		),
};

export const assignmentsApi = {
	list: (cycleId: number, params: AssignmentListParams = {}) =>
		request<Page<ParticipantAssignment>>('GET', `/cycles/${cycleId}/assignments${toQuery(params)}`, undefined, {
			auth: true,
		}),
};
