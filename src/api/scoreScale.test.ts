import { describe, expect, it } from 'vitest';
import { makeBandList, makeProposal, makeResultDetail } from '../test/scoringFixtures';
import { serverAdjustment, serverBand, shownBandList, shownProposalDetail, shownResult } from './scoreScale';

describe('score scale at the API boundary', () => {
	it('doubles every score of a result, and leaves weights and counts alone', () => {
		const result = makeResultDetail();
		const shown = shownResult(result);
		expect(shown.finalScore).toBe(result.finalScore! * 2);
		expect(shown.calculatedScore).toBe(result.calculatedScore! * 2);
		expect(shown.reviewTypes.map((t) => t.score)).toEqual(result.reviewTypes.map((t) => (t.score === null ? null : t.score * 2)));
		expect(shown.reviewTypes.map((t) => [t.weight, t.responses])).toEqual(result.reviewTypes.map((t) => [t.weight, t.responses]));
		expect(shown.criteria.map((c) => c.score)).toEqual(result.criteria.map((c) => c.score * 2));
	});

	it('halves the score of an adjustment it sends', () => {
		expect(serverAdjustment({ score: 7.5, reason: 'Calibration.' })).toEqual({ score: 3.75, reason: 'Calibration.' });
	});

	it('doubles band scores and the scores in band problems, and halves the ones it sends', () => {
		const AMOUNTS = { managerRaiseAmount: 700, managerBonusAmount: 7000, employeeRaiseAmount: 250, employeeBonusAmount: 0 };
		const list = shownBandList(
			makeBandList({
				items: [{ id: 1, cycleId: 1, minScore: 1, maxScore: 3, ...AMOUNTS }],
				problems: [{ code: 'REWARD_BANDS_GAP', message: 'No band covers the scores from 3.00 to 5.00.' }],
			}),
		);
		expect(list.items[0]).toEqual({ id: 1, cycleId: 1, minScore: 2, maxScore: 6, ...AMOUNTS });
		expect(list.problems[0].message).toBe('No band covers the scores from 6.00 to 10.00.');
		expect(serverBand({ minScore: 7, maxScore: 10, ...AMOUNTS })).toEqual({ minScore: 3.5, maxScore: 5, ...AMOUNTS });
		expect(serverBand({ employeeRaiseAmount: 400 })).toEqual({ employeeRaiseAmount: 400 });
	});

	it('doubles the score and band of a proposal, not its amounts', () => {
		const detail = makeProposal({ finalScore: 4.12, band: { id: 2, minScore: 3, maxScore: 5, raiseAmount: 300, bonusAmount: 250 } });
		const shown = shownProposalDetail(detail);
		expect(shown.finalScore).toBe(8.24);
		expect(shown.band).toEqual({ id: 2, minScore: 6, maxScore: 10, raiseAmount: 300, bonusAmount: 250 });
		expect([shown.raiseAmount, shown.bonusAmount]).toEqual([detail.raiseAmount, detail.bonusAmount]);
	});
});
