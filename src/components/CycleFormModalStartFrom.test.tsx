import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import type { Cycle } from '../types/cycles';
import type { CycleFormMode } from './CycleFormModal';
import { CycleFormModal } from './CycleFormModal';

vi.mock('../api/cycles');

const annual2026 = makeCycle({ id: 2, name: 'Annual 2026', status: 'finalized' });
const midyear2025 = makeCycle({
	id: 1,
	name: 'Midyear 2025',
	type: 'midyear',
	year: 2025,
	startDate: '2025-06-01',
	endDate: '2025-06-30',
	status: 'closed',
});

function listOf(items: Cycle[]) {
	return { items, page: 1, pageSize: 100, total: items.length };
}

function setup(mode: CycleFormMode = { kind: 'create' }) {
	const onClose = vi.fn();
	const onSaved = vi.fn();
	renderWithProviders(<CycleFormModal mode={mode} onClose={onClose} onSaved={onSaved} />);
	return { onClose, onSaved, user: userEvent.setup() };
}

async function chooseCopy(user: ReturnType<typeof userEvent.setup>) {
	await user.click(screen.getByRole('radio', { name: 'Copy from an earlier cycle' }));
	return screen.findByLabelText('Copy from');
}

describe('CycleFormModal: start from', () => {
	beforeEach(() => {
		for (const fn of Object.values(cyclesApi)) vi.mocked(fn).mockReset();
		vi.mocked(cyclesApi.list).mockResolvedValue(listOf([annual2026, midyear2025]));
	});

	it('offers empty forms and a copy, with empty forms chosen', () => {
		setup();
		expect(screen.getByRole('group', { name: 'Review forms' })).toBeInTheDocument();
		expect(screen.getByRole('radio', { name: 'Empty forms' })).toBeChecked();
		expect(screen.getByRole('radio', { name: 'Copy from an earlier cycle' })).not.toBeChecked();
		expect(screen.queryByLabelText('Copy from')).not.toBeInTheDocument();
	});

	it('is not offered when editing or copying a cycle', () => {
		setup({ kind: 'edit', cycle: annual2026 });
		expect(screen.queryByRole('group', { name: 'Review forms' })).not.toBeInTheDocument();
	});

	it('is not offered in copy mode, where the source is already known', () => {
		setup({ kind: 'copy', source: annual2026 });
		expect(screen.queryByRole('group', { name: 'Review forms' })).not.toBeInTheDocument();
	});

	it('keeps the focus on Name', () => {
		setup();
		expect(screen.getByLabelText('Name')).toHaveFocus();
	});

	it('does not ask the server for cycles until a copy is chosen', async () => {
		const { user } = setup();
		expect(cyclesApi.list).not.toHaveBeenCalled();

		await chooseCopy(user);
		expect(cyclesApi.list).toHaveBeenCalledWith({ pageSize: 100 });
	});

	it('lists the cycles with their status and says what is copied', async () => {
		const { user } = setup();
		const select = await chooseCopy(user);

		expect(select).toHaveValue('');
		expect(screen.getByRole('option', { name: 'Annual 2026 (Finalized)' })).toBeInTheDocument();
		expect(screen.getByRole('option', { name: 'Midyear 2025 (Closed)' })).toBeInTheDocument();
		expect(
			screen.getByText(/Copies the four review forms with their questions, order and weights/),
		).toBeInTheDocument();
		expect(screen.getByText(/Participants are not copied\./)).toBeInTheDocument();
	});

	it('fills the form from the chosen cycle and names the button Create copy', async () => {
		const { user } = setup();
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');

		expect(screen.getByLabelText('Name')).toHaveValue('Annual 2027');
		expect(screen.getByLabelText('Type')).toHaveValue('annual');
		expect(screen.getByLabelText('Year')).toHaveValue('2027');
		expect(screen.getByLabelText('Start date')).toHaveValue('2027-01-01');
		expect(screen.getByLabelText('End date')).toHaveValue('2027-12-31');
		expect(screen.getByRole('button', { name: 'Create copy' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
	});

	it('keeps a name the admin already typed', async () => {
		const { user } = setup();
		await user.type(screen.getByLabelText('Name'), 'Our yearly review');
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');

		expect(screen.getByLabelText('Name')).toHaveValue('Our yearly review');
		expect(screen.getByLabelText('Year')).toHaveValue('2027');
	});

	it('moves the suggestions when another cycle is chosen', async () => {
		const { user } = setup();
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');
		await user.selectOptions(select, 'Midyear 2025 (Closed)');

		expect(screen.getByLabelText('Name')).toHaveValue('Midyear 2026');
		expect(screen.getByLabelText('Type')).toHaveValue('midyear');
		expect(screen.getByLabelText('Start date')).toHaveValue('2026-06-01');
	});

	it('goes back to empty forms and the blank form', async () => {
		const { user } = setup();
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');
		await user.click(screen.getByRole('radio', { name: 'Empty forms' }));

		expect(screen.queryByLabelText('Copy from')).not.toBeInTheDocument();
		expect(screen.getByLabelText('Name')).toHaveValue('');
		expect(screen.getByLabelText('Start date')).toHaveValue('');
		expect(screen.getByLabelText('Year')).toHaveValue(String(new Date().getFullYear()));
		expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
	});

	it('creates a copy of the chosen cycle and reports the new cycle', async () => {
		vi.mocked(cyclesApi.copy).mockResolvedValue(makeCycle({ id: 10, name: 'Annual 2027' }));
		const { onClose, onSaved, user } = setup();
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');
		await user.click(screen.getByRole('button', { name: 'Create copy' }));

		await waitFor(() =>
			expect(cyclesApi.copy).toHaveBeenCalledWith(2, {
				name: 'Annual 2027',
				type: 'annual',
				year: 2027,
				startDate: '2027-01-01',
				endDate: '2027-12-31',
			}),
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
		expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 10 }));
		expect(cyclesApi.create).not.toHaveBeenCalled();
	});

	it('still creates an empty cycle with create when nothing is copied', async () => {
		vi.mocked(cyclesApi.create).mockResolvedValue(makeCycle({ id: 9 }));
		const { user } = setup();
		await user.type(screen.getByLabelText('Name'), 'Annual 2026');
		await user.clear(screen.getByLabelText('Year'));
		await user.type(screen.getByLabelText('Year'), '2026');
		fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-01-01' } });
		fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-31' } });
		await user.click(screen.getByRole('button', { name: 'Create' }));

		await waitFor(() => expect(cyclesApi.create).toHaveBeenCalledTimes(1));
		expect(cyclesApi.copy).not.toHaveBeenCalled();
	});

	it('asks for a cycle when a copy is chosen but no cycle is picked', async () => {
		const { user } = setup();
		await chooseCopy(user);
		await user.type(screen.getByLabelText('Name'), 'Annual 2026');
		await user.clear(screen.getByLabelText('Year'));
		await user.type(screen.getByLabelText('Year'), '2026');
		fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-01-01' } });
		fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-31' } });
		await user.click(screen.getByRole('button', { name: 'Create' }));

		expect(await screen.findByText('Choose a cycle to copy from.')).toBeInTheDocument();
		expect(cyclesApi.copy).not.toHaveBeenCalled();
		expect(cyclesApi.create).not.toHaveBeenCalled();
	});

	it('clears that message when a cycle is picked', async () => {
		const { user } = setup();
		const select = await chooseCopy(user);
		await user.click(screen.getByRole('button', { name: 'Create' }));
		await screen.findByText('Choose a cycle to copy from.');

		await user.selectOptions(select, 'Annual 2026 (Finalized)');
		expect(screen.queryByText('Choose a cycle to copy from.')).not.toBeInTheDocument();
	});

	it('shows the message under the choice even when there is no cycle to pick', async () => {
		vi.mocked(cyclesApi.list).mockResolvedValue(listOf([]));
		const { user } = setup();
		await user.click(screen.getByRole('radio', { name: 'Copy from an earlier cycle' }));
		expect(await screen.findByText(/There is no earlier cycle to copy yet/)).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Create' }));
		expect(await screen.findByText('Choose a cycle to copy from.')).toBeInTheDocument();
	});

	it('shows the server message when the cycles cannot be loaded', async () => {
		vi.mocked(cyclesApi.list).mockRejectedValue(
			new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'),
		);
		const { user } = setup();
		await user.click(screen.getByRole('radio', { name: 'Copy from an earlier cycle' }));
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
	});

	it('asks for another cycle when the chosen one no longer exists', async () => {
		vi.mocked(cyclesApi.copy).mockRejectedValue(new ApiError(404, 'CYCLE_NOT_FOUND', 'Gone.'));
		const { onClose, user } = setup();
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');
		await user.click(screen.getByRole('button', { name: 'Create copy' }));

		expect(
			await screen.findByText('That cycle no longer exists. Choose another one.'),
		).toBeInTheDocument();
		expect(screen.getByLabelText('Copy from')).toHaveValue('');
		expect(onClose).not.toHaveBeenCalled();
	});

	it('shows a taken year under Year, as for any other copy', async () => {
		vi.mocked(cyclesApi.copy).mockRejectedValue(
			new ApiError(409, 'CYCLE_YEAR_TYPE_TAKEN', 'Taken.'),
		);
		const { user } = setup();
		const select = await chooseCopy(user);
		await user.selectOptions(select, 'Annual 2026 (Finalized)');
		await user.click(screen.getByRole('button', { name: 'Create copy' }));

		expect(await screen.findByText('Annual cycle for 2027 already exists.')).toBeInTheDocument();
	});
});
