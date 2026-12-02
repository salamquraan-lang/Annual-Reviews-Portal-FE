import { Route, Routes } from 'react-router-dom';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { scoringApi } from '../api/scoring';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { makeWeights } from '../test/scoringFixtures';
import { CycleScoringPage } from './CycleScoringPage';

vi.mock('../api/cycles');
vi.mock('../api/scoring');

function setup(route = '/scoring/1') {
	renderWithProviders(
		<Routes>
			<Route path="/scoring/:id" element={<CycleScoringPage />} />
		</Routes>,
		route,
	);
	return userEvent.setup();
}

function weightsCard() {
	return screen.getByRole('region', { name: 'Score weights' });
}

describe('CycleScoringPage', () => {
	beforeEach(() => {
		for (const api of [cyclesApi, scoringApi]) {
			for (const fn of Object.values(api)) vi.mocked(fn).mockReset();
		}
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle());
		vi.mocked(scoringApi.weights).mockResolvedValue(makeWeights());
	});

	it('shows the weights of both groups with their totals', async () => {
		setup();
		const input = await screen.findByLabelText('Manager review weight for managers');
		expect(input).toHaveValue(40);
		const footer = within(weightsCard()).getByRole('row', { name: /Total/ });
		expect(footer).toHaveTextContent('100%');
		// People without reports have no upward weight to type.
		expect(screen.queryByLabelText('Upward review weight for people without reports')).not.toBeInTheDocument();
	});

	it('refuses weights that do not add up to 100, and saves good ones', async () => {
		const user = setup();
		const peer = await screen.findByLabelText('Peer review weight for people without reports');
		await user.clear(peer);
		await user.type(peer, '20');
		await user.click(within(weightsCard()).getByRole('button', { name: 'Save weights' }));
		expect(await within(weightsCard()).findByText(/add up to 90, not 100/)).toBeInTheDocument();
		expect(scoringApi.setWeights).not.toHaveBeenCalled();

		const manager = screen.getByLabelText('Manager review weight for people without reports');
		await user.clear(manager);
		await user.type(manager, '60');
		vi.mocked(scoringApi.setWeights).mockResolvedValue(
			makeWeights({ withoutReports: { self: 20, manager: 60, peer: 20, upward: 0 } }),
		);
		await user.click(within(weightsCard()).getByRole('button', { name: 'Save weights' }));
		await waitFor(() =>
			expect(scoringApi.setWeights).toHaveBeenCalledWith(1, {
				withoutReports: { self: 20, manager: 60, peer: 20, upward: 0 },
				managers: { self: 15, manager: 40, peer: 25, upward: 20 },
			}),
		);
		expect(await screen.findByText('The score weights were saved.')).toBeInTheDocument();
	});

	it('shows locked weights as text once the cycle is closed', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ status: 'closed' }));
		vi.mocked(scoringApi.weights).mockResolvedValue(makeWeights({ editable: false }));
		setup();
		expect(await screen.findByText(/locked once the cycle closes/)).toBeInTheDocument();
		expect(within(weightsCard()).queryByRole('spinbutton')).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'View results' })).toHaveAttribute('href', '/scoring/1/results');
		expect(screen.queryByRole('region', { name: 'Reward bands' })).not.toBeInTheDocument();
	});

	it('shows "not found" for a bad id', async () => {
		setup('/scoring/abc');
		expect(await screen.findByRole('heading', { name: 'Cycle not found' })).toBeInTheDocument();
	});
});
