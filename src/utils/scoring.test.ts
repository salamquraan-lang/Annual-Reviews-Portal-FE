import { describe, expect, it } from 'vitest';
import {
	bandChanges,
	formatPercent,
	formatScore,
	parseIdParam,
	parsePercent,
	parseScore,
	parseWeightPercent,
	reasonError,
	toServerScore,
	toShownScore,
	toShownScoresInText,
	validateBand,
	weightProblems,
} from './scoring';

describe('scoring helpers', () => {
	it('formats scores with 2 decimals and percentages without trailing zeros', () => {
		expect(formatScore(4)).toBe('4.00');
		expect(formatScore(null)).toBe('—');
		expect(formatPercent(2.5)).toBe('2.5%');
		expect(formatPercent(3)).toBe('3%');
	});

	it('accepts scores out of 10, from 2.00 to 10.00, that halve to at most 2 decimals', () => {
		expect(parseScore('7.5')).toBe(7.5);
		expect(parseScore('6.66')).toBe(6.66);
		expect(parseScore(' 10 ')).toBe(10);
		expect(parseScore('2')).toBe(2);
		expect(parseScore('1.98')).toBeNull();
		expect(parseScore('10.02')).toBeNull();
		expect(parseScore('7.25')).toBeNull();
		expect(parseScore('3.125')).toBeNull();
		expect(parseScore('abc')).toBeNull();
	});

	it('doubles server scores for the screen and halves them back', () => {
		expect(toShownScore(3.39)).toBe(6.78);
		expect(toShownScore(5)).toBe(10);
		expect(toServerScore(6.78)).toBe(3.39);
		expect(toServerScore(7.5)).toBe(3.75);
		expect(toShownScoresInText('No band covers the scores from 3.00 to 3.50.')).toBe(
			'No band covers the scores from 6.00 to 7.00.',
		);
	});

	it('accepts percentages from 0 to 999.99 and weights from 0 to 100', () => {
		expect(parsePercent('0')).toBe(0);
		expect(parsePercent('999.99')).toBe(999.99);
		expect(parsePercent('1000')).toBeNull();
		expect(parsePercent('-1')).toBeNull();
		expect(parseWeightPercent('100')).toBe(100);
		expect(parseWeightPercent('101')).toBeNull();
		expect(parseWeightPercent('2.5')).toBeNull();
	});

	it('reads ids from the address', () => {
		expect(parseIdParam('12')).toBe(12);
		expect(parseIdParam('0')).toBeNull();
		expect(parseIdParam('1e3')).toBeNull();
		expect(parseIdParam(undefined)).toBeNull();
	});

	it('finds the same weight problems as the server', () => {
		expect(
			weightProblems({
				withoutReports: { self: 20, manager: 50, peer: 30, upward: 0 },
				managers: { self: 15, manager: 40, peer: 25, upward: 20 },
			}),
		).toEqual([]);
		expect(
			weightProblems({
				withoutReports: { self: 20, manager: 50, peer: 20, upward: 10 },
				managers: { self: 15, manager: 40, peer: 25, upward: 10 },
			}),
		).toEqual([
			'Managers: the weights add up to 90, not 100.',
			'The upward weight must be 0 for people without reports.',
		]);
	});

	it('validates a band and lists only the changed fields', () => {
		expect(validateBand({ minScore: '6', maxScore: '4', raisePct: 'x', bonusPct: '1' }).errors).toEqual({
			maxScore: 'The maximum must be above the minimum.',
			raisePct: 'A percentage from 0 to 999.99, with at most 2 decimals.',
		});
		expect(validateBand({ minScore: '1', maxScore: '7', raisePct: '2', bonusPct: '0' }).errors).toEqual({
			minScore: 'A score from 2.00 to 10.00, with at most 1 decimal (like 7.5).',
		});
		const { input } = validateBand({ minScore: '2', maxScore: '7', raisePct: '2', bonusPct: '0' });
		expect(input).toEqual({ minScore: 2, maxScore: 7, raisePct: 2, bonusPct: 0 });
		expect(bandChanges({ minScore: 2, maxScore: 6, raisePct: 2, bonusPct: 0 }, input!)).toEqual({ maxScore: 7 });
	});

	it('needs a reason of at most 500 characters', () => {
		expect(reasonError('  ')).toBe('Enter a reason.');
		expect(reasonError('x'.repeat(501))).toMatch(/at most 500/);
		expect(reasonError('Agreed with the manager.')).toBeNull();
	});
});
