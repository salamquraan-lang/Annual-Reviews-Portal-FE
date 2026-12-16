import { request } from './client';
import { toQuery } from './query';
import type { Page } from '../types/common';
import type { AddedParticipant, NotInCycleParams, NotInCyclePerson } from '../types/participants';

export const participantsApi = {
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
};
