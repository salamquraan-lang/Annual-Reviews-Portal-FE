import type { ReviewType } from '../types/questionBank';
import type { BandInput } from '../types/rewards';
import type { GroupWeights, ScoreWeightsInput } from '../types/scoring';

/**
 * The server keeps scores from 1 to 5. The screens show them out of 10: the API layer doubles every
 * score it receives and halves every score it sends (src/api/scoreScale.ts).
 */
export const SCORE_SCALE = 2;
export const MIN_SCORE = 2;
export const MAX_SCORE = 10;
export const SCORE_ERROR = 'A score from 2.00 to 10.00, with at most 1 decimal (like 7.5).';
export const MAX_PERCENT = 999.99;
export const REASON_MAX_LENGTH = 500;

/** The review types each group can have. People without reports get no upward reviews. */
export const GROUP_TYPES: Record<keyof ScoreWeightsInput, ReviewType[]> = {
	withoutReports: ['self', 'manager', 'peer'],
	managers: ['self', 'manager', 'peer', 'upward'],
};

/** Peer and upward scores count only with at least this many responses. */
export const MIN_RESPONSES: Record<ReviewType, number> = { self: 1, manager: 1, peer: 3, upward: 3 };

/** A positive whole-number id from the address, or null. */
export function parseIdParam(value: string | undefined | null): number | null {
	if (!value || !/^\d+$/.test(value)) return null;
	const id = Number(value);
	return Number.isSafeInteger(id) && id >= 1 ? id : null;
}

/** A score always with 2 decimals, or a dash when there is none. */
export function formatScore(score: number | null | undefined): string {
	return score === null || score === undefined ? '—' : score.toFixed(2);
}

/** A percentage without trailing zeros: 3, 2.5, 1.25. */
export function formatPercent(value: number): string {
	return `${Number(value.toFixed(2))}%`;
}

export function formatDateTime(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** A number with at most 2 decimals, as typed. Null when the text is not one. */
function parseCents(text: string): number | null {
	const value = text.trim();
	if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
	return Number(value);
}

/** A score as the screens show it (out of 10), from one the server sent (out of 5). */
export function toShownScore(score: number): number {
	return Math.round(score * SCORE_SCALE * 100) / 100;
}

/** A score as the server keeps it (out of 5), from one the screens show (out of 10). */
export function toServerScore(score: number): number {
	return Math.round((score / SCORE_SCALE) * 100) / 100;
}

/** Doubles the scores written in a server message, such as "No band covers 3.00 to 3.50." */
export function toShownScoresInText(text: string): string {
	return text.replace(/\b\d+\.\d{2}\b/g, (score) => toShownScore(Number(score)).toFixed(2));
}

/**
 * 2.00 to 10.00. The server keeps half of it with at most 2 decimals, so the value must halve
 * exactly: 7.5 and 7.52 work, 7.25 does not.
 */
export function parseScore(text: string): number | null {
	const value = parseCents(text);
	if (value === null || value < MIN_SCORE || value > MAX_SCORE) return null;
	return Math.round(value * 100) % 2 === 0 ? value : null;
}

/** 0 to 999.99, at most 2 decimals. */
export function parsePercent(text: string): number | null {
	const value = parseCents(text);
	return value !== null && value <= MAX_PERCENT ? value : null;
}

/** A whole number from 0 to 100. */
export function parseWeightPercent(text: string): number | null {
	const value = text.trim();
	if (!/^\d{1,3}$/.test(value)) return null;
	const weight = Number(value);
	return weight <= 100 ? weight : null;
}

export function weightTotal(weights: GroupWeights): number {
	return weights.self + weights.manager + weights.peer + weights.upward;
}

/** The same rules the server checks: each group adds up to 100, no upward weight without reports. */
export function weightProblems(weights: ScoreWeightsInput): string[] {
	const problems: string[] = [];
	const without = weightTotal(weights.withoutReports);
	if (without !== 100) problems.push(`People without reports: the weights add up to ${without}, not 100.`);
	const managers = weightTotal(weights.managers);
	if (managers !== 100) problems.push(`Managers: the weights add up to ${managers}, not 100.`);
	if (weights.withoutReports.upward !== 0) {
		problems.push('The upward weight must be 0 for people without reports.');
	}
	return problems;
}

export interface BandFormValues {
	minScore: string;
	maxScore: string;
	raisePct: string;
	bonusPct: string;
}

export type BandFormErrors = Partial<Record<keyof BandFormValues, string>>;

export function toBandValues(band?: BandInput): BandFormValues {
	if (!band) return { minScore: '', maxScore: '', raisePct: '', bonusPct: '' };
	return {
		minScore: band.minScore.toFixed(2),
		maxScore: band.maxScore.toFixed(2),
		raisePct: String(band.raisePct),
		bonusPct: String(band.bonusPct),
	};
}

export function validateBand(values: BandFormValues): { input: BandInput | null; errors: BandFormErrors } {
	const errors: BandFormErrors = {};
	const minScore = parseScore(values.minScore);
	const maxScore = parseScore(values.maxScore);
	const raisePct = parsePercent(values.raisePct);
	const bonusPct = parsePercent(values.bonusPct);
	const scoreError = SCORE_ERROR;
	const percentError = 'A percentage from 0 to 999.99, with at most 2 decimals.';
	if (minScore === null) errors.minScore = scoreError;
	if (maxScore === null) errors.maxScore = scoreError;
	if (minScore !== null && maxScore !== null && minScore >= maxScore) {
		errors.maxScore = 'The maximum must be above the minimum.';
	}
	if (raisePct === null) errors.raisePct = percentError;
	if (bonusPct === null) errors.bonusPct = percentError;
	if (Object.keys(errors).length > 0) return { input: null, errors };
	return { input: { minScore, maxScore, raisePct, bonusPct } as BandInput, errors };
}

/** Only the fields that differ from the band, for a PATCH. */
export function bandChanges(band: BandInput, input: BandInput): Partial<BandInput> {
	const changes: Partial<BandInput> = {};
	for (const key of ['minScore', 'maxScore', 'raisePct', 'bonusPct'] as const) {
		if (band[key] !== input[key]) changes[key] = input[key];
	}
	return changes;
}

/** The reason text the server accepts: not blank, at most 500 characters. */
export function reasonError(reason: string): string | null {
	const text = reason.trim();
	if (!text) return 'Enter a reason.';
	if (text.length > REASON_MAX_LENGTH) return `The reason must be at most ${REASON_MAX_LENGTH} characters.`;
	return null;
}
