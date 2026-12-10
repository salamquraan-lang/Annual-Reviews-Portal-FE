// The server keeps scores from 1 to 5; the screens show them out of 10. Every score that comes
// from the server goes through one of these, and every score sent to it is halved here too.
import type { Page } from '../types/common';
import type { Band, BandInput, BandList, Proposal, ProposalDetail } from '../types/rewards';
import type {
	MyResult,
	MyResultListItem,
	ResultAdjustInput,
	ResultDetail,
	ResultListItem,
	TeamResult,
	TeamResultItem,
} from '../types/scoring';
import { toServerScore, toShownScore, toShownScoresInText } from '../utils/scoring';

function shown(score: number): number;
function shown(score: number | null): number | null;
function shown(score: number | null): number | null {
	return score === null ? null : toShownScore(score);
}

function withShownScore<T extends { score: number | null }>(item: T): T {
	return { ...item, score: shown(item.score) };
}

export function shownPage<T>(page: Page<T>, convert: (item: T) => T): Page<T> {
	return { ...page, items: page.items.map(convert) };
}

// ------------------------------------------------------------------ results

export function shownResultItem(item: ResultListItem): ResultListItem {
	return { ...item, finalScore: shown(item.finalScore), calculatedScore: shown(item.calculatedScore) };
}

export function shownResult(result: ResultDetail): ResultDetail {
	return {
		...result,
		finalScore: shown(result.finalScore),
		calculatedScore: shown(result.calculatedScore),
		adjustment: result.adjustment && { ...result.adjustment, score: shown(result.adjustment.score) },
		reviewTypes: result.reviewTypes.map(withShownScore),
		criteria: result.criteria.map(withShownScore),
	};
}

export function serverAdjustment(input: ResultAdjustInput): ResultAdjustInput {
	return { ...input, score: toServerScore(input.score) };
}

export function shownMyResultItem(item: MyResultListItem): MyResultListItem {
	return { ...item, finalScore: shown(item.finalScore) };
}

export function shownMyResult(result: MyResult): MyResult {
	return {
		...result,
		finalScore: shown(result.finalScore),
		reviewTypes: result.reviewTypes.map(withShownScore),
		criteria: result.criteria.map(withShownScore),
	};
}

export function shownTeamItem(item: TeamResultItem): TeamResultItem {
	return { ...item, finalScore: shown(item.finalScore) };
}

export function shownTeamResult(result: TeamResult): TeamResult {
	return {
		...result,
		finalScore: shown(result.finalScore),
		reviewTypes: result.reviewTypes.map(withShownScore),
		criteria: result.criteria.map(withShownScore),
	};
}

// ------------------------------------------------------------------ rewards

export function shownBand(band: Band): Band {
	return { ...band, minScore: shown(band.minScore), maxScore: shown(band.maxScore) };
}

export function shownBandList(list: BandList): BandList {
	return {
		...list,
		items: list.items.map(shownBand),
		problems: list.problems.map((problem) => ({ ...problem, message: toShownScoresInText(problem.message) })),
	};
}

/** Halves the scores of a band, or of the changed fields of one. */
export function serverBand<T extends Partial<BandInput>>(input: T): T {
	const result = { ...input };
	if (input.minScore !== undefined) result.minScore = toServerScore(input.minScore);
	if (input.maxScore !== undefined) result.maxScore = toServerScore(input.maxScore);
	return result;
}

export function shownProposal(proposal: Proposal): Proposal {
	return { ...proposal, finalScore: shown(proposal.finalScore) };
}

export function shownProposalDetail(detail: ProposalDetail): ProposalDetail {
	return {
		...detail,
		finalScore: shown(detail.finalScore),
		band: { ...detail.band, minScore: shown(detail.band.minScore), maxScore: shown(detail.band.maxScore) },
	};
}
