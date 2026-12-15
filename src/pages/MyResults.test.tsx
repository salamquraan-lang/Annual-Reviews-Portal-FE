import { Route, Routes } from 'react-router-dom';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { scoringApi } from '../api/scoring';
import { renderWithProviders } from '../test/render';
import { makeMyResult } from '../test/scoringFixtures';
import { MyResultPage } from './MyResultPage';
import { MyResultsPage } from './MyResultsPage';
import { TeamResultsPage } from './TeamResultsPage';

vi.mock('../api/scoring');

function setup(route: string) {
	renderWithProviders(
		<Routes>
			<Route path="/my-results" element={<MyResultsPage />} />
			<Route path="/my-results/:cycleId" element={<MyResultPage />} />
			<Route path="/team" element={<TeamResultsPage />} />
		</Routes>,
		route,
	);
	return userEvent.setup();
}

const LIST = {
	items: [
		{
			cycle: { id: 2, name: 'Annual 2026', status: 'finalized' as const },
			year: 2026,
			finalScore: 4.18,
			reward: { raiseAmount: 300, bonusAmount: 1000 },
		},
		{ cycle: { id: 1, name: 'Annual 2025', status: 'finalized' as const }, year: 2025, finalScore: 3.5, reward: null },
	],
};

describe('My results', () => {
	beforeEach(() => {
		for (const fn of Object.values(scoringApi)) vi.mocked(fn).mockReset();
		vi.mocked(scoringApi.myResults).mockResolvedValue(LIST);
		vi.mocked(scoringApi.myResult).mockResolvedValue(makeMyResult());
	});

	it('lists my results with my approved reward', async () => {
		setup('/my-results');
		const row = await screen.findByRole('row', { name: /Annual 2026/ });
		expect(within(row).getByText('4.18')).toBeInTheDocument();
		expect(within(row).getByText('₪300 raise / month, ₪1,000 bonus')).toBeInTheDocument();
		expect(within(screen.getByRole('row', { name: /Annual 2025/ })).getByText('—')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Annual 2026' })).toHaveAttribute('href', '/my-results/2');
	});

	it('shows one result with scores, comments without authors, and the reward', async () => {
		setup('/my-results/1');
		expect(await screen.findByText('Explains designs well.')).toBeInTheDocument();
		expect(screen.getByText('4.18')).toBeInTheDocument();
		expect(screen.getByText('₪300 raise / month · ₪1,000 bonus')).toBeInTheDocument();
		expect(screen.getByRole('row', { name: /Manager review/ })).toHaveTextContent('4.00');
		expect(screen.getByRole('heading', { name: 'Manager review' })).toBeInTheDocument();
	});

	it('shows "not found" when I have no result in the cycle', async () => {
		vi.mocked(scoringApi.myResult).mockRejectedValue(
			new ApiError(404, 'RESULT_NOT_FOUND', 'You have no result in this cycle.'),
		);
		setup('/my-results/9');
		expect(await screen.findByRole('heading', { name: 'Result not found' })).toBeInTheDocument();
	});

	it('shows a manager the team of the chosen cycle', async () => {
		vi.mocked(scoringApi.teamResults).mockResolvedValue({
			items: [
				{ user: { id: 7, name: 'Ann Lee' }, finalScore: 4.18 },
				{ user: { id: 8, name: 'Ben Cruz' }, finalScore: null },
			],
		});
		vi.mocked(scoringApi.teamResult).mockResolvedValue({
			cycle: { id: 2, name: 'Annual 2026', status: 'finalized' },
			user: { id: 7, name: 'Ann Lee' },
			finalScore: 4.18,
			reviewTypes: [{ reviewType: 'self', weight: 20, score: 4.5 }],
			criteria: [],
		});
		const user = setup('/team');
		expect(await screen.findByRole('button', { name: 'Ann Lee' })).toBeInTheDocument();
		expect(scoringApi.teamResults).toHaveBeenCalledWith(2);
		expect(within(screen.getByRole('row', { name: /Ben Cruz/ })).getByText('No result')).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Ann Lee' }));
		const dialog = await screen.findByRole('dialog');
		expect(await within(dialog).findByRole('row', { name: /Self review/ })).toHaveTextContent('4.50');

		await user.selectOptions(screen.getByLabelText('Cycle'), '1');
		await waitFor(() => expect(scoringApi.teamResults).toHaveBeenCalledWith(1));
	});
});
