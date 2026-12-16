import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rewardsApi } from '../api/rewards';
import { renderWithProviders } from '../test/render';
import { makeBandList } from '../test/scoringFixtures';
import { FinalizeBandsNotice } from './FinalizeBandsNotice';

vi.mock('../api/rewards');

describe('FinalizeBandsNotice', () => {
	beforeEach(() => {
		vi.mocked(rewardsApi.bands).mockReset();
	});

	it('says it is checking while the bands load', () => {
		vi.mocked(rewardsApi.bands).mockReturnValue(new Promise(() => {}));
		renderWithProviders(<FinalizeBandsNotice cycleId={1} />, '/cycles/1');

		expect(screen.getByText('Checking the reward bands…')).toBeInTheDocument();
	});

	it('shows nothing when the bands have no gap or overlap', async () => {
		vi.mocked(rewardsApi.bands).mockResolvedValue(makeBandList());
		renderWithProviders(<FinalizeBandsNotice cycleId={1} />, '/cycles/1');

		await vi.waitFor(() => expect(rewardsApi.bands).toHaveBeenCalledWith(1));
		await vi.waitFor(() => expect(screen.queryByText('Checking the reward bands…')).not.toBeInTheDocument());
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(screen.queryByRole('link')).not.toBeInTheDocument();
	});

	it('lists each problem and links to the bands of that cycle', async () => {
		vi.mocked(rewardsApi.bands).mockResolvedValue(
			makeBandList({
				problems: [
					{ code: 'REWARD_BANDS_GAP', message: 'No band covers the scores from 6 to 10.' },
					{ code: 'REWARD_BANDS_OVERLAP', message: 'Bands overlap from 3 to 4.' },
				],
			}),
		);
		renderWithProviders(<FinalizeBandsNotice cycleId={4} />, '/cycles/4');

		const alert = await screen.findByRole('alert');
		expect(alert).toHaveTextContent('Finalizing will be refused until they are fixed.');
		expect(screen.getByText('No band covers the scores from 6 to 10.')).toBeInTheDocument();
		expect(screen.getByText('Bands overlap from 3 to 4.')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Fix the reward bands' })).toHaveAttribute(
			'href',
			'/rewards?cycle=4',
		);
	});

	it('shows nothing when the bands cannot be read', async () => {
		vi.mocked(rewardsApi.bands).mockRejectedValue(new Error('Network down'));
		renderWithProviders(<FinalizeBandsNotice cycleId={1} />, '/cycles/1');

		await vi.waitFor(() => expect(rewardsApi.bands).toHaveBeenCalled());
		await vi.waitFor(() => expect(screen.queryByText('Checking the reward bands…')).not.toBeInTheDocument());
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});
});
