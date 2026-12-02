import { request } from './client';
import { toQuery } from './query';
import type { Page } from '../types/common';
import type {
	Band,
	BandInput,
	BandList,
	ProposalAdjustInput,
	ProposalDetail,
	Proposal,
	ProposalListParams,
} from '../types/rewards';

const auth = { auth: true };

export const rewardsApi = {
	bands: (cycleId: number) => request<BandList>('GET', `/cycles/${cycleId}/reward-bands`, undefined, auth),
	createBand: (cycleId: number, input: BandInput) =>
		request<Band>('POST', `/cycles/${cycleId}/reward-bands`, input, auth),
	updateBand: (id: number, changes: Partial<BandInput>) =>
		request<Band>('PATCH', `/reward-bands/${id}`, changes, auth),
	deleteBand: (id: number) => request<void>('DELETE', `/reward-bands/${id}`, undefined, auth),
	proposals: (cycleId: number, params: ProposalListParams = {}) =>
		request<Page<Proposal>>('GET', `/cycles/${cycleId}/reward-proposals${toQuery(params)}`, undefined, auth),
	proposal: (id: number) => request<ProposalDetail>('GET', `/reward-proposals/${id}`, undefined, auth),
	adjust: (id: number, input: ProposalAdjustInput) =>
		request<ProposalDetail>('PATCH', `/reward-proposals/${id}`, input, auth),
	approve: (id: number) => request<ProposalDetail>('POST', `/reward-proposals/${id}/approve`, undefined, auth),
	reject: (id: number) => request<ProposalDetail>('POST', `/reward-proposals/${id}/reject`, undefined, auth),
	reverse: (id: number, reason: string) =>
		request<ProposalDetail>('POST', `/reward-proposals/${id}/reverse`, { reason }, auth),
};
