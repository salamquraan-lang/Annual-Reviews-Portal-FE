import { request } from './client';
import { toQuery } from './query';
import { serverBand, shownBand, shownBandList, shownPage, shownProposal, shownProposalDetail } from './scoreScale';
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

// Scores are shown out of 10: see scoreScale.ts.
export const rewardsApi = {
	bands: (cycleId: number) =>
		request<BandList>('GET', `/cycles/${cycleId}/reward-bands`, undefined, auth).then(shownBandList),
	createBand: (cycleId: number, input: BandInput) =>
		request<Band>('POST', `/cycles/${cycleId}/reward-bands`, serverBand(input), auth).then(shownBand),
	updateBand: (id: number, changes: Partial<BandInput>) =>
		request<Band>('PATCH', `/reward-bands/${id}`, serverBand(changes), auth).then(shownBand),
	deleteBand: (id: number) => request<void>('DELETE', `/reward-bands/${id}`, undefined, auth),
	proposals: (cycleId: number, params: ProposalListParams = {}) =>
		request<Page<Proposal>>('GET', `/cycles/${cycleId}/reward-proposals${toQuery(params)}`, undefined, auth).then(
			(page) => shownPage(page, shownProposal),
		),
	proposal: (id: number) =>
		request<ProposalDetail>('GET', `/reward-proposals/${id}`, undefined, auth).then(shownProposalDetail),
	adjust: (id: number, input: ProposalAdjustInput) =>
		request<ProposalDetail>('PATCH', `/reward-proposals/${id}`, input, auth).then(shownProposalDetail),
	approve: (id: number) =>
		request<ProposalDetail>('POST', `/reward-proposals/${id}/approve`, undefined, auth).then(shownProposalDetail),
	reject: (id: number) =>
		request<ProposalDetail>('POST', `/reward-proposals/${id}/reject`, undefined, auth).then(shownProposalDetail),
	reverse: (id: number, reason: string) =>
		request<ProposalDetail>('POST', `/reward-proposals/${id}/reverse`, { reason }, auth).then(shownProposalDetail),
};
