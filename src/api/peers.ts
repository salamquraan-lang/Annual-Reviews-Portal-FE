import { request } from './client';
import { toQuery } from './query';
import type { Page } from '../types/common';
import type { CandidateParams, PeerCandidate, PeerGap, PeerGapParams, PeerList } from '../types/participants';

export const peersApi = {
	candidates: (cycleId: number, userId: number, params: CandidateParams = {}) =>
		request<Page<PeerCandidate>>(
			'GET',
			`/cycles/${cycleId}/participants/${userId}/peer-candidates${toQuery(params)}`,
			undefined,
			{ auth: true },
		),
	add: (cycleId: number, userId: number, peerId: number) =>
		request<PeerList>('POST', `/cycles/${cycleId}/participants/${userId}/peers`, { peerId }, { auth: true }),
	remove: (cycleId: number, userId: number, peerId: number) =>
		request<PeerList>('DELETE', `/cycles/${cycleId}/participants/${userId}/peers/${peerId}`, undefined, { auth: true }),
	gaps: (cycleId: number, params: PeerGapParams = {}) =>
		request<Page<PeerGap>>('GET', `/cycles/${cycleId}/peer-gaps${toQuery(params)}`, undefined, { auth: true }),
};
