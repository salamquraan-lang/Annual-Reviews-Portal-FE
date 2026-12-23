import { Route, Routes } from 'react-router-dom';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { departmentsApi } from '../api/departments';
import { scoringApi } from '../api/scoring';
import { makeCycle, makeDepartmentNode } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { makeResultDetail, makeResultItem } from '../test/scoringFixtures';
import { CycleResultsPage } from './CycleResultsPage';

vi.mock('../api/cycles');
vi.mock('../api/scoring');
vi.mock('../api/departments');

const ITEMS = [
	makeResultItem(),
	makeResultItem({
		user: { id: 8, name: 'Ben Cruz' },
		group: null,
		finalScore: null,
		calculatedScore: null,
		reviewTypesIncluded: 0,
	}),
	makeResultItem({ user: { id: 9, name: 'Pia Novak' }, finalScore: 4.5, calculatedScore: 3.9, adjusted: true }),
];

function setup(route = '/scoring/1/results') {
	renderWithProviders(
		<Routes>
			<Route path="/scoring/:id/results" element={<CycleResultsPage />} />
		</Routes>,
		route,
	);
	return userEvent.setup();
}

describe('CycleResultsPage', () => {
	beforeEach(() => {
		for (const api of [cyclesApi, scoringApi, departmentsApi]) {
			for (const fn of Object.values(api)) vi.mocked(fn).mockReset();
		}
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ status: 'closed' }));
		vi.mocked(departmentsApi.tree).mockResolvedValue([makeDepartmentNode(2, 'Backend')]);
		vi.mocked(scoringApi.results).mockResolvedValue({ items: ITEMS, page: 1, pageSize: 20, total: 3 });
		vi.mocked(scoringApi.result).mockResolvedValue(makeResultDetail());
	});

	it('lists everyone, with "no result" and adjusted scores marked', async () => {
		setup();
		expect(await screen.findByRole('button', { name: 'Ann Lee' })).toBeInTheDocument();
		expect(screen.getByText('3 people')).toBeInTheDocument();
		const ben = screen.getByRole('row', { name: /Ben Cruz/ });
		expect(within(ben).getByText('No result')).toBeInTheDocument();
		const pia = screen.getByRole('row', { name: /Pia Novak/ });
		expect(within(pia).getByText('4.50')).toBeInTheDocument();
		expect(within(pia).getByText('Adjusted from 3.90')).toBeInTheDocument();
	});

	it('sends the filters to the server and starts again from page 1', async () => {
		const user = setup();
		await screen.findByRole('button', { name: 'Ann Lee' });
		await user.selectOptions(screen.getByLabelText('Result'), 'no');
		await waitFor(() =>
			expect(scoringApi.results).toHaveBeenLastCalledWith(1, expect.objectContaining({ hasResult: false, page: 1 })),
		);
		await user.selectOptions(screen.getByLabelText('Department'), '2');
		await waitFor(() =>
			expect(scoringApi.results).toHaveBeenLastCalledWith(
				1,
				expect.objectContaining({ hasResult: false, departmentId: 2 }),
			),
		);
	});

	it('opens a breakdown and adjusts the score with a reason', async () => {
		const user = setup();
		await user.click(await screen.findByRole('button', { name: 'Ann Lee' }));
		const dialog = await screen.findByRole('dialog');
		expect(await within(dialog).findByText('Communication')).toBeInTheDocument();
		expect(within(dialog).getByRole('row', { name: /Upward review/ })).toHaveTextContent('No responses');

		await user.click(within(dialog).getByRole('button', { name: 'Adjust score' }));
		const score = within(dialog).getByLabelText('New final score');
		await user.clear(score);
		await user.type(score, '4.6');
		await user.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
		expect(within(dialog).getByText('Enter a reason.')).toBeInTheDocument();
		expect(scoringApi.adjust).not.toHaveBeenCalled();

		const adjusted = makeResultDetail({
			finalScore: 4.6,
			adjustment: {
				score: 4.6,
				reason: 'Led the migration.',
				adjustedBy: { id: 1, name: 'Lina Haddad' },
				adjustedAt: '2026-12-01T10:00:00.000Z',
			},
		});
		// The list and the breakdown are loaded again after the save.
		vi.mocked(scoringApi.adjust).mockResolvedValue(adjusted);
		vi.mocked(scoringApi.result).mockResolvedValue(adjusted);
		await user.type(within(dialog).getByLabelText('Reason'), 'Led the migration.');
		await user.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
		await waitFor(() => expect(scoringApi.adjust).toHaveBeenCalledWith(1, 7, { score: 4.6, reason: 'Led the migration.' }));
		expect(await within(dialog).findByText(/Adjusted from 4.18 to 4.60 by Lina Haddad/)).toBeInTheDocument();
	});

	it('does not offer an adjustment once the cycle is finalized', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ status: 'finalized' }));
		const user = setup();
		await user.click(await screen.findByRole('button', { name: 'Ann Lee' }));
		const dialog = await screen.findByRole('dialog');
		await within(dialog).findByText('Communication');
		expect(within(dialog).queryByRole('button', { name: 'Adjust score' })).not.toBeInTheDocument();
	});

	it('sorts by a column header and goes back to page 1', async () => {
		vi.mocked(scoringApi.results).mockResolvedValue({ items: ITEMS, page: 1, pageSize: 20, total: 45 });
		const user = setup();
		await screen.findByRole('button', { name: 'Ann Lee' });
		await user.click(screen.getByRole('button', { name: 'Next' }));
		await waitFor(() => expect(scoringApi.results).toHaveBeenLastCalledWith(1, expect.objectContaining({ page: 2 })));

		await user.click(screen.getByRole('button', { name: 'Final score' }));
		await waitFor(() =>
			expect(scoringApi.results).toHaveBeenLastCalledWith(
				1,
				expect.objectContaining({ sortBy: 'finalScore', sortDir: 'asc', page: 1 }),
			),
		);
		expect(screen.getByRole('columnheader', { name: 'Final score' })).toHaveAttribute('aria-sort', 'ascending');

		await user.click(screen.getByRole('button', { name: 'Final score' }));
		await waitFor(() =>
			expect(scoringApi.results).toHaveBeenLastCalledWith(
				1,
				expect.objectContaining({ sortBy: 'finalScore', sortDir: 'desc' }),
			),
		);

		await user.click(screen.getByRole('button', { name: 'Manager' }));
		await waitFor(() =>
			expect(scoringApi.results).toHaveBeenLastCalledWith(
				1,
				expect.objectContaining({ sortBy: 'manager', sortDir: 'asc' }),
			),
		);
	});

	it('explains that results come with the close', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ status: 'open' }));
		setup();
		expect(await screen.findByText('Results appear once the cycle is closed.')).toBeInTheDocument();
		expect(scoringApi.results).not.toHaveBeenCalled();
	});
});
