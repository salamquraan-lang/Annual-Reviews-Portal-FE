import type { BandList, ProposalDetail } from '../types/rewards';
import type { MyResult, ResultDetail, ResultListItem, ScoreWeights } from '../types/scoring';

export function makeWeights(overrides: Partial<ScoreWeights> = {}): ScoreWeights {
	return {
		cycleId: 1,
		editable: true,
		withoutReports: { self: 25, manager: 55, peer: 20, upward: 0 },
		managers: { self: 25, manager: 40, peer: 20, upward: 15 },
		...overrides,
	};
}

export function makeBandList(overrides: Partial<BandList> = {}): BandList {
	return {
		cycleId: 1,
		editable: true,
		items: [
			{ id: 1, cycleId: 1, minScore: 2, maxScore: 6, managerRaiseAmount: 0, managerBonusAmount: 0, employeeRaiseAmount: 0, employeeBonusAmount: 0 },
			{ id: 2, cycleId: 1, minScore: 6, maxScore: 10, managerRaiseAmount: 700, managerBonusAmount: 7000, employeeRaiseAmount: 300, employeeBonusAmount: 1000 },
		],
		problems: [],
		...overrides,
	};
}

export function makeResultItem(overrides: Partial<ResultListItem> = {}): ResultListItem {
	return {
		user: { id: 7, name: 'Ann Lee' },
		department: { id: 2, name: 'Backend' },
		manager: { id: 9, name: 'Omar Nasser' },
		group: 'without_reports',
		finalScore: 4.18,
		calculatedScore: 4.18,
		adjusted: false,
		reviewTypesIncluded: 3,
		...overrides,
	};
}

export function makeResultDetail(overrides: Partial<ResultDetail> = {}): ResultDetail {
	return {
		cycle: { id: 1, name: 'Annual 2026', status: 'closed' },
		user: { id: 7, name: 'Ann Lee' },
		department: { id: 2, name: 'Backend' },
		manager: { id: 9, name: 'Omar Nasser' },
		group: 'without_reports',
		finalScore: 4.18,
		calculatedScore: 4.18,
		adjustment: null,
		reviewTypes: [
			{ reviewType: 'self', weight: 20, score: 4.5, responses: 1, included: true },
			{ reviewType: 'manager', weight: 50, score: 4, responses: 1, included: true },
			{ reviewType: 'peer', weight: 30, score: 4.25, responses: 3, included: true },
			{ reviewType: 'upward', weight: 0, score: null, responses: 0, included: false },
		],
		criteria: [{ criterion: { id: 1, name: 'Communication' }, score: 4.2 }],
		...overrides,
	};
}

export function makeProposal(overrides: Partial<ProposalDetail> = {}): ProposalDetail {
	return {
		id: 31,
		cycleId: 1,
		user: { id: 7, name: 'Ann Lee' },
		department: { id: 2, name: 'Backend' },
		finalScore: 4.18,
		raiseAmount: 300,
		bonusAmount: 1000,
		status: 'proposed',
		band: { id: 2, minScore: 6, maxScore: 10, raiseAmount: 300, bonusAmount: 1000 },
		adjusted: false,
		reason: null,
		adjustedBy: null,
		adjustedAt: null,
		decidedBy: null,
		decidedAt: null,
		...overrides,
	};
}

export function makeMyResult(overrides: Partial<MyResult> = {}): MyResult {
	return {
		cycle: { id: 1, name: 'Annual 2026', status: 'finalized' },
		finalScore: 4.18,
		reviewTypes: [
			{ reviewType: 'self', weight: 20, score: 4.5 },
			{ reviewType: 'manager', weight: 50, score: 4 },
		],
		criteria: [{ criterion: { id: 1, name: 'Communication' }, score: 4.2 }],
		comments: [
			{
				reviewType: 'manager',
				criterion: { id: 1, name: 'Communication' },
				question: { id: 5, text: 'How clearly does this person explain things?' },
				comment: 'Explains designs well.',
			},
		],
		reward: { raiseAmount: 300, bonusAmount: 1000 },
		...overrides,
	};
}
