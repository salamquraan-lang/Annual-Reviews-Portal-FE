import { Route, Routes } from 'react-router-dom';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { departmentsApi } from '../api/departments';
import { rewardsApi } from '../api/rewards';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { makeBandList, makeProposal } from '../test/scoringFixtures';
import { RewardsPage } from './RewardsPage';

vi.mock('../api/cycles');
vi.mock('../api/rewards');
vi.mock('../api/departments');

// Newest first, as the server sends them.
const CYCLES = [
	makeCycle({ id: 1, name: 'Annual 2026', status: 'finalized' }),
	makeCycle({ id: 2, name: 'Midyear 2026', status: 'closed' }),
];

function setup(route = '/rewards') {
	renderWithProviders(
		<Routes>
			<Route path="/rewards" element={<RewardsPage />} />
		</Routes>,
		route,
	);
	return userEvent.setup();
}

function bandsCard() {
	return screen.getByRole('region', { name: 'Reward bands' });
}

async function openAnn(user: ReturnType<typeof userEvent.setup>) {
	await user.click(await screen.findByRole('button', { name: 'Ann Lee' }));
	const dialog = await screen.findByRole('dialog');
	await within(dialog).findByText('Band');
	return dialog;
}

describe('RewardsPage', () => {
	beforeEach(() => {
		for (const api of [cyclesApi, rewardsApi, departmentsApi]) {
			for (const fn of Object.values(api)) vi.mocked(fn).mockReset();
		}
		vi.mocked(cyclesApi.list).mockResolvedValue({ items: CYCLES, page: 1, pageSize: 100, total: 2 });
		vi.mocked(departmentsApi.tree).mockResolvedValue([]);
		vi.mocked(rewardsApi.bands).mockImplementation(async (cycleId) =>
			makeBandList({ cycleId, editable: cycleId !== 1 }),
		);
		vi.mocked(rewardsApi.proposals).mockResolvedValue({ items: [makeProposal()], page: 1, pageSize: 20, total: 1 });
		vi.mocked(rewardsApi.proposal).mockResolvedValue(makeProposal());
	});

	describe('choosing a cycle', () => {
		it('opens the newest cycle, and keeps the chosen one in the address', async () => {
			const user = setup();
			expect(await screen.findByLabelText('Cycle')).toHaveValue('1');
			await waitFor(() => expect(rewardsApi.bands).toHaveBeenCalledWith(1));

			await user.selectOptions(screen.getByLabelText('Cycle'), '2');
			await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/rewards?cycle=2'));
			await waitFor(() => expect(rewardsApi.bands).toHaveBeenCalledWith(2));
			expect(await screen.findByText('Reward proposals are made when the cycle is finalized.')).toBeInTheDocument();
		});

		it('opens the cycle named in the address', async () => {
			setup('/rewards?cycle=2');
			expect(await screen.findByLabelText('Cycle')).toHaveValue('2');
			expect(rewardsApi.proposals).not.toHaveBeenCalled();
		});

		it('explains when there are no cycles', async () => {
			vi.mocked(cyclesApi.list).mockResolvedValue({ items: [], page: 1, pageSize: 100, total: 0 });
			setup();
			expect(await screen.findByText('There are no cycles yet.')).toBeInTheDocument();
		});
	});

	describe('reward bands', () => {
		it('lists the bands and the problems the server found', async () => {
			vi.mocked(rewardsApi.bands).mockResolvedValue(
				makeBandList({
					problems: [{ code: 'REWARD_BANDS_GAP', message: 'No band covers the scores from 6.00 to 7.00.' }],
				}),
			);
			setup('/rewards?cycle=2');
			expect(await within(await screen.findByRole('region', { name: 'Reward bands' })).findByText('6.00 to 10.00 (included)')).toBeInTheDocument();
			expect(within(bandsCard()).getByText('₪1,000')).toBeInTheDocument();
			expect(within(bandsCard()).getByText('₪7,000')).toBeInTheDocument();
			expect(within(bandsCard()).getByRole('columnheader', { name: 'Manager raise / month' })).toBeInTheDocument();
			expect(within(bandsCard()).getByText('No band covers the scores from 6.00 to 7.00.')).toBeInTheDocument();
		});

		it('adds a band after checking the form', async () => {
			const user = setup('/rewards?cycle=2');
			await user.click(
				await within(await screen.findByRole('region', { name: 'Reward bands' })).findByRole('button', { name: 'Add band' }),
			);
			const dialog = await screen.findByRole('dialog');
			await user.type(within(dialog).getByLabelText('Minimum score'), '8');
			await user.type(within(dialog).getByLabelText('Maximum score'), '11');
			await user.click(within(dialog).getByRole('button', { name: 'Add band' }));
			expect(within(dialog).getByText('A score from 2.00 to 10.00, with at most 1 decimal (like 7.5).')).toBeInTheDocument();

			await user.clear(within(dialog).getByLabelText('Maximum score'));
			await user.type(within(dialog).getByLabelText('Maximum score'), '7');
			await user.click(within(dialog).getByRole('button', { name: 'Add band' }));
			expect(within(dialog).getByText('The maximum must be above the minimum.')).toBeInTheDocument();

			await user.clear(within(dialog).getByLabelText('Maximum score'));
			await user.type(within(dialog).getByLabelText('Maximum score'), '10');
			await user.type(within(dialog).getByLabelText('Manager raise (₪ / month)'), '3,500');
			await user.type(within(dialog).getByLabelText('Manager bonus (₪)'), '10,000');
			await user.type(within(dialog).getByLabelText('Employee raise (₪ / month)'), '400');
			await user.type(within(dialog).getByLabelText('Employee bonus (₪)'), '1,500');
			await user.click(within(dialog).getByRole('button', { name: 'Add band' }));
			expect(within(dialog).getByText('A raise from 0 to 3,000 a month, in whole shekels.')).toBeInTheDocument();

			await user.clear(within(dialog).getByLabelText('Manager raise (₪ / month)'));
			await user.type(within(dialog).getByLabelText('Manager raise (₪ / month)'), '1,000');
			const amounts = { managerRaiseAmount: 1000, managerBonusAmount: 10000, employeeRaiseAmount: 400, employeeBonusAmount: 1500 };
			vi.mocked(rewardsApi.createBand).mockResolvedValue({ id: 3, cycleId: 2, minScore: 8, maxScore: 10, ...amounts });
			await user.click(within(dialog).getByRole('button', { name: 'Add band' }));
			await waitFor(() => expect(rewardsApi.createBand).toHaveBeenCalledWith(2, { minScore: 8, maxScore: 10, ...amounts }));
			await waitFor(() => expect(vi.mocked(rewardsApi.bands).mock.calls.filter(([id]) => id === 2)).toHaveLength(2));
		});

		it('deletes a band after confirming, and shows a server error', async () => {
			const user = setup('/rewards?cycle=2');
			await user.click(await screen.findByRole('button', { name: 'Delete band 2.00 to 6.00' }));
			vi.mocked(rewardsApi.deleteBand).mockRejectedValue(
				new ApiError(409, 'REWARD_BANDS_LOCKED', 'The cycle is finalized. Its reward bands cannot change any more.'),
			);
			const dialog = await screen.findByRole('dialog');
			await user.click(within(dialog).getByRole('button', { name: 'Delete band' }));
			expect(await within(dialog).findByText(/cannot change any more/)).toBeInTheDocument();
			expect(rewardsApi.deleteBand).toHaveBeenCalledWith(1);
		});

		it('hides band editing once the cycle is finalized', async () => {
			setup();
			expect(await screen.findByText(/the bands cannot change any more/)).toBeInTheDocument();
			expect(within(bandsCard()).queryByRole('button', { name: 'Add band' })).not.toBeInTheDocument();
		});
	});

	describe('reward proposals', () => {
		it('lists the proposals and filters them by status', async () => {
			const user = setup();
			const row = await screen.findByRole('row', { name: /Ann Lee/ });
			expect(within(row).getByText('4.18')).toBeInTheDocument();
			expect(within(row).getByText('Proposed')).toBeInTheDocument();

			await user.selectOptions(screen.getByLabelText('Status'), 'approved');
			await waitFor(() =>
				expect(rewardsApi.proposals).toHaveBeenLastCalledWith(1, expect.objectContaining({ status: 'approved', page: 1 })),
			);
		});

		it('sorts the proposals by a column header', async () => {
			const user = setup();
			await screen.findByRole('row', { name: /Ann Lee/ });

			await user.click(screen.getByRole('button', { name: 'Raise / month' }));
			await waitFor(() =>
				expect(rewardsApi.proposals).toHaveBeenLastCalledWith(
					1,
					expect.objectContaining({ sortBy: 'raise', sortDir: 'asc', page: 1 }),
				),
			);
			await user.click(screen.getByRole('button', { name: 'Raise / month' }));
			await waitFor(() =>
				expect(rewardsApi.proposals).toHaveBeenLastCalledWith(
					1,
					expect.objectContaining({ sortBy: 'raise', sortDir: 'desc' }),
				),
			);
		});

		it('approves a proposal', async () => {
			const user = setup();
			const dialog = await openAnn(user);
			const approved = makeProposal({
				status: 'approved',
				decidedBy: { id: 1, name: 'Lina Haddad' },
				decidedAt: '2026-12-01T10:00:00.000Z',
			});
			vi.mocked(rewardsApi.approve).mockResolvedValue(approved);
			vi.mocked(rewardsApi.proposal).mockResolvedValue(approved);
			await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
			await waitFor(() => expect(rewardsApi.approve).toHaveBeenCalledWith(31));
			expect(await within(dialog).findByRole('button', { name: 'Reverse decision' })).toBeInTheDocument();
			expect(within(dialog).getByText(/by Lina Haddad/)).toBeInTheDocument();
		});

		it('adjusts only the changed values, with a reason', async () => {
			const user = setup();
			const dialog = await openAnn(user);
			await user.click(within(dialog).getByRole('button', { name: 'Adjust' }));
			await user.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
			expect(within(dialog).getByText('Enter a reason.')).toBeInTheDocument();
			expect(within(dialog).getByText('Change the raise, the bonus or both.')).toBeInTheDocument();

			const raise = within(dialog).getByLabelText('Raise (₪ / month)');
			await user.clear(raise);
			await user.type(raise, '450');
			await user.type(within(dialog).getByLabelText('Reason'), 'Market adjustment.');
			vi.mocked(rewardsApi.adjust).mockResolvedValue(makeProposal({ raiseAmount: 450, adjusted: true, reason: 'Market adjustment.' }));
			await user.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
			await waitFor(() => expect(rewardsApi.adjust).toHaveBeenCalledWith(31, { raiseAmount: 450, reason: 'Market adjustment.' }));
		});

		it('needs a reason to reverse a decision', async () => {
			vi.mocked(rewardsApi.proposal).mockResolvedValue(
				makeProposal({ status: 'rejected', decidedBy: { id: 1, name: 'Lina Haddad' }, decidedAt: '2026-12-01T10:00:00.000Z' }),
			);
			const user = setup();
			const dialog = await openAnn(user);
			await user.click(within(dialog).getByRole('button', { name: 'Reverse decision' }));
			await user.click(within(dialog).getByRole('button', { name: 'Reverse decision' }));
			expect(within(dialog).getByText('Enter a reason.')).toBeInTheDocument();

			vi.mocked(rewardsApi.reverse).mockResolvedValue(makeProposal());
			await user.type(within(dialog).getByLabelText('Reason'), 'Rejected by mistake.');
			await user.click(within(dialog).getByRole('button', { name: 'Reverse decision' }));
			await waitFor(() => expect(rewardsApi.reverse).toHaveBeenCalledWith(31, 'Rejected by mistake.'));
		});
	});
});
