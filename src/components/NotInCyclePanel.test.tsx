import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { participantsApi } from '../api/participants';
import { makeNotInCyclePerson } from '../test/notInCycleFixtures';
import { renderWithProviders } from '../test/render';
import type { NotInCyclePerson } from '../types/participants';
import { NotInCyclePanel } from './NotInCyclePanel';

vi.mock('../api/participants');

function page(items: NotInCyclePerson[], total = items.length) {
	return { items, page: 1, pageSize: 20, total };
}

const ready = makeNotInCyclePerson();
const noDepartment = makeNotInCyclePerson({
	user: { id: 8, name: 'Dan Dept' },
	department: null,
	reason: 'USER_WITHOUT_DEPARTMENT',
});
const tooNew = makeNotInCyclePerson({
	user: { id: 9, name: 'Tia Tiny' },
	reason: 'USER_TOO_NEW',
	eligibleFrom: '2026-06-30',
});
const inactiveManager = makeNotInCyclePerson({
	user: { id: 10, name: 'Max Orphan' },
	manager: { id: 3, name: 'Mona Manager', isActive: false },
	reason: 'MANAGER_NOT_ACTIVE',
});

describe('NotInCyclePanel', () => {
	beforeEach(() => {
		vi.mocked(participantsApi.listNotInCycle).mockResolvedValue(page([ready, noDepartment, tooNew, inactiveManager]));
	});

	it('shows a loading message first', () => {
		vi.mocked(participantsApi.listNotInCycle).mockReturnValue(new Promise(() => {}));
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		expect(screen.getByText('Loading people…')).toBeInTheDocument();
	});

	it('lists each person with a status and what to do next', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);

		expect(await screen.findByText('Nia New')).toBeInTheDocument();
		expect(within(screen.getByRole('table')).getByText('Ready to add')).toBeInTheDocument();
		expect(screen.getByText('Set a department first.')).toBeInTheDocument();
		expect(screen.getByText(/Eligible from 30 Jun 2026/)).toBeInTheDocument();
		expect(screen.getByText('Choose an active manager first.')).toBeInTheDocument();
		expect(participantsApi.listNotInCycle).toHaveBeenCalledWith(5, {
			reason: undefined,
			search: undefined,
			page: 1,
			pageSize: 20,
		});
	});

	it('shows an Add button only for the people who qualify now', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);

		await screen.findByText('Nia New');
		expect(screen.getAllByRole('button', { name: /^Add .* to the cycle$/ })).toHaveLength(1);
		expect(screen.getByRole('button', { name: 'Add Nia New to the cycle' })).toBeInTheDocument();
	});

	it('shows a dash for a person without a department and marks a manager who is not active', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);

		const row = (await screen.findByText('Dan Dept')).closest('tr')!;
		expect(within(row).getAllByText('—').length).toBeGreaterThan(0);
		const orphan = screen.getByText('Max Orphan').closest('tr')!;
		expect(within(orphan).getByText('Not active')).toBeInTheDocument();
	});

	it('adds a person, says so, and asks for the list again', async () => {
		vi.mocked(participantsApi.add).mockResolvedValue({ user: { id: 7, name: 'Nia New' } });
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		await userEvent.setup().click(screen.getByRole('button', { name: 'Add Nia New to the cycle' }));

		expect(participantsApi.add).toHaveBeenCalledWith(5, 7);
		expect(await screen.findByText('Nia New was added to the cycle.')).toBeInTheDocument();
		await waitFor(() => expect(participantsApi.listNotInCycle).toHaveBeenCalledTimes(2));
	});

	it('shows the message of the server when the person cannot be added', async () => {
		vi.mocked(participantsApi.add).mockRejectedValue(
			new ApiError(409, 'USER_WITHOUT_DEPARTMENT', 'This user has no department.'),
		);
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		await userEvent.setup().click(screen.getByRole('button', { name: 'Add Nia New to the cycle' }));

		expect(await screen.findByText('This user has no department.')).toBeInTheDocument();
		expect(screen.queryByText(/was added to the cycle/)).not.toBeInTheDocument();
	});

	it('shows a plain message when the add fails for another reason', async () => {
		vi.mocked(participantsApi.add).mockRejectedValue(new Error('network'));
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		await userEvent.setup().click(screen.getByRole('button', { name: 'Add Nia New to the cycle' }));

		expect(await screen.findByText('Could not add Nia New. Please try again.')).toBeInTheDocument();
	});

	it('filters by status and goes back to the first page', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		await userEvent.setup().selectOptions(screen.getByLabelText('Status'), 'USER_TOO_NEW');

		await waitFor(() =>
			expect(participantsApi.listNotInCycle).toHaveBeenLastCalledWith(5, {
				reason: 'USER_TOO_NEW',
				search: undefined,
				page: 1,
				pageSize: 20,
			}),
		);
	});

	it('searches by name after the typing stops', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		await userEvent.setup().type(screen.getByLabelText('Search'), 'nia');

		await waitFor(() =>
			expect(participantsApi.listNotInCycle).toHaveBeenLastCalledWith(5, {
				reason: undefined,
				search: 'nia',
				page: 1,
				pageSize: 20,
			}),
		);
		expect(participantsApi.listNotInCycle).not.toHaveBeenCalledWith(5, expect.objectContaining({ search: 'n' }));
	});

	it('clears the filters', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');
		const user = userEvent.setup();
		await user.selectOptions(screen.getByLabelText('Status'), 'READY_TO_ADD');

		await user.click(await screen.findByRole('button', { name: 'Clear filters' }));

		expect(screen.getByLabelText('Status')).toHaveValue('');
		expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
	});

	it('says everybody is in when the list is empty and nothing is filtered', async () => {
		vi.mocked(participantsApi.listNotInCycle).mockResolvedValue(page([]));
		renderWithProviders(<NotInCyclePanel cycleId={5} />);

		expect(await screen.findByText('Everyone who qualifies is in this cycle.')).toBeInTheDocument();
	});

	it('says no one matches when a filter is set and the list is empty', async () => {
		vi.mocked(participantsApi.listNotInCycle).mockResolvedValue(page([]));
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Everyone who qualifies is in this cycle.');

		await userEvent.setup().selectOptions(screen.getByLabelText('Status'), 'USER_TOO_NEW');

		expect(await screen.findByText('No one matches your filters.')).toBeInTheDocument();
	});

	it('pages through a long list', async () => {
		vi.mocked(participantsApi.listNotInCycle).mockResolvedValue(page([ready], 45));
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

		await waitFor(() =>
			expect(participantsApi.listNotInCycle).toHaveBeenLastCalledWith(5, expect.objectContaining({ page: 2 })),
		);
	});

	it('shows no paging for one short page', async () => {
		renderWithProviders(<NotInCyclePanel cycleId={5} />);
		await screen.findByText('Nia New');

		expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
	});

	it('shows the message of the server when the list cannot be loaded', async () => {
		vi.mocked(participantsApi.listNotInCycle).mockRejectedValue(
			new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'),
		);
		renderWithProviders(<NotInCyclePanel cycleId={5} />);

		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
	});
});
