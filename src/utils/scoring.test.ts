import { describe, expect, it } from 'vitest';
import {
	bandChanges,
	formatAmount,
	formatReward,
	formatScore,
	MAX_BONUS,
	MAX_RAISE,
	parseIdParam,
	parseAmount,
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
	it('formats scores with 2 decimals and shekel amounts with separators', () => {
		expect(formatScore(4)).toBe('4.00');
		expect(formatScore(null)).toBe('—');
		expect(formatAmount(1000)).toBe('₪1,000');
		expect(formatAmount(0)).toBe('₪0');
		expect(formatReward(700, 7000)).toBe('₪700 raise / month, ₪7,000 bonus');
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

	it('accepts whole shekel amounts up to the limit and weights from 0 to 100', () => {
		expect(parseAmount('0', MAX_RAISE)).toBe(0);
		expect(parseAmount(' 1000 ', MAX_RAISE)).toBe(1000);
		expect(parseAmount('₪1,500', MAX_RAISE)).toBe(1500);
		expect(parseAmount('3,000', MAX_RAISE)).toBe(3000);
		expect(parseAmount('3001', MAX_RAISE)).toBeNull();
		expect(parseAmount('20,000', MAX_BONUS)).toBe(20000);
		expect(parseAmount('20001', MAX_BONUS)).toBeNull();
		expect(parseAmount('2.5', MAX_BONUS)).toBeNull();
		expect(parseAmount('1,50', MAX_BONUS)).toBeNull();
		expect(parseAmount('-1', MAX_BONUS)).toBeNull();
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
		const amounts = { managerRaiseAmount: '700', managerBonusAmount: '7,000', employeeRaiseAmount: '200', employeeBonusAmount: '0' };
		expect(
			validateBand({ ...amounts, minScore: '6', maxScore: '4', managerRaiseAmount: '3,500', employeeBonusAmount: '25000' })
				.errors,
		).toEqual({
			maxScore: 'The maximum must be above the minimum.',
			managerRaiseAmount: 'A raise from 0 to 3,000 a month, in whole shekels.',
			employeeBonusAmount: 'A bonus from 0 to 20,000, in whole shekels.',
		});
		expect(validateBand({ ...amounts, minScore: '1', maxScore: '7' }).errors).toEqual({
			minScore: 'A score from 2.00 to 10.00, with at most 1 decimal (like 7.5).',
		});
		const { input } = validateBand({ ...amounts, minScore: '2', maxScore: '7' });
		const saved = { managerRaiseAmount: 700, managerBonusAmount: 7000, employeeRaiseAmount: 200, employeeBonusAmount: 0 };
		expect(input).toEqual({ minScore: 2, maxScore: 7, ...saved });
		expect(bandChanges({ minScore: 2, maxScore: 6, ...saved, employeeBonusAmount: 50 }, input!)).toEqual({
			maxScore: 7,
			employeeBonusAmount: 0,
		});
	});

	it('needs a reason of at most 500 characters', () => {
		expect(reasonError('  ')).toBe('Enter a reason.');
		expect(reasonError('x'.repeat(501))).toMatch(/at most 500/);
		expect(reasonError('Agreed with the manager.')).toBeNull();
	});
});
