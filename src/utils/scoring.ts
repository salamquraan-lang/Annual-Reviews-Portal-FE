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
/** Raises and bonuses are whole shekels. A raise is added to the monthly salary, a bonus is paid once. */
export const MAX_RAISE = 3_000;
export const MAX_BONUS = 20_000;
export const RAISE_ERROR = 'A raise from 0 to 3,000 a month, in whole shekels.';
export const BONUS_ERROR = 'A bonus from 0 to 20,000, in whole shekels.';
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

/** A shekel amount with thousands separators: ₪1,000. */
export function formatAmount(value: number): string {
	return `₪${value.toLocaleString('en-US')}`;
}

/** A raise and a bonus in one line: "₪700 raise / month, ₪7,000 bonus". */
export function formatReward(raise: number, bonus: number, separator = ', '): string {
	return `${formatAmount(raise)} raise / month${separator}${formatAmount(bonus)} bonus`;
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

/** A whole number of shekels from 0 to max: 1000, 1,000 or ₪1,000. */
export function parseAmount(text: string, max: number): number | null {
	const value = text.trim().replace(/^₪\s*/, '');
	if (!/^(\d{1,6}|\d{1,3}(,\d{3})+)$/.test(value)) return null;
	const amount = Number(value.replace(/,/g, ''));
	return amount <= max ? amount : null;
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

export type BandFormValues = Record<keyof BandInput, string>;

export type BandFormErrors = Partial<Record<keyof BandFormValues, string>>;

const BAND_FIELDS = [
	'minScore',
	'maxScore',
	'managerRaiseAmount',
	'managerBonusAmount',
	'employeeRaiseAmount',
	'employeeBonusAmount',
] as const;

/** Each amount field of a band, with its limit and error. */
const AMOUNT_FIELDS = [
	['managerRaiseAmount', MAX_RAISE, RAISE_ERROR],
	['managerBonusAmount', MAX_BONUS, BONUS_ERROR],
	['employeeRaiseAmount', MAX_RAISE, RAISE_ERROR],
	['employeeBonusAmount', MAX_BONUS, BONUS_ERROR],
] as const;

export function toBandValues(band?: BandInput): BandFormValues {
	if (!band) {
		return Object.fromEntries(BAND_FIELDS.map((key) => [key, ''])) as BandFormValues;
	}
	return {
		minScore: band.minScore.toFixed(2),
		maxScore: band.maxScore.toFixed(2),
		managerRaiseAmount: String(band.managerRaiseAmount),
		managerBonusAmount: String(band.managerBonusAmount),
		employeeRaiseAmount: String(band.employeeRaiseAmount),
		employeeBonusAmount: String(band.employeeBonusAmount),
	};
}

export function validateBand(values: BandFormValues): { input: BandInput | null; errors: BandFormErrors } {
	const errors: BandFormErrors = {};
	const minScore = parseScore(values.minScore);
	const maxScore = parseScore(values.maxScore);
	if (minScore === null) errors.minScore = SCORE_ERROR;
	if (maxScore === null) errors.maxScore = SCORE_ERROR;
	if (minScore !== null && maxScore !== null && minScore >= maxScore) {
		errors.maxScore = 'The maximum must be above the minimum.';
	}
	const input: Partial<BandInput> = { minScore: minScore ?? undefined, maxScore: maxScore ?? undefined };
	for (const [key, max, error] of AMOUNT_FIELDS) {
		const amount = parseAmount(values[key], max);
		if (amount === null) errors[key] = error;
		else input[key] = amount;
	}
	if (Object.keys(errors).length > 0) return { input: null, errors };
	return { input: input as BandInput, errors };
}

/** Only the fields that differ from the band, for a PATCH. */
export function bandChanges(band: BandInput, input: BandInput): Partial<BandInput> {
	const changes: Partial<BandInput> = {};
	for (const key of BAND_FIELDS) {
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
