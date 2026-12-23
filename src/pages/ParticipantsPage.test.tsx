import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { participantsApi } from '../api/participants';
import { makeCycle } from '../test/fixtures';
import { makeParticipant, pageOf } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { ParticipantsPage } from './ParticipantsPage';

vi.mock('../api/participants');
vi.mock('../api/cycles');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({
		rows: [{ id: 3, name: 'Engineering', parentId: null, isActive: true, level: 1, ancestors: [], ancestorIds: [] }],
		isPending: false,
		isError: false,
		error: null,
	}),
}));

const items = [
	makeParticipant(9, 'Eli Employee'),
	makeParticipant(10, 'Fadi Khoury', { manager: null }),
	makeParticipant(11, 'Gina Sabbagh', { user: { id: 11, name: 'Gina Sabbagh', isActive: false } }),
];

function setup(route = '/cycles/5/participants') {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/cycles/:id/participants" element={<ParticipantsPage />} />
			</Routes>,
			route,
		),
	};
}

function lastParams() {
	const calls = vi.mocked(participantsApi.list).mock.calls;
	return calls[calls.length - 1][1];
}

describe('ParticipantsPage', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.get).mockReset();
		vi.mocked(participantsApi.list).mockReset();
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(participantsApi.list).mockResolvedValue(pageOf(items));
	});

	it('shows the cycle and a row for each participant, with the snapshot values', async () => {
		setup();
		expect(await screen.findByRole('heading', { name: 'Participants' })).toBeInTheDocument();
		const table = await screen.findByRole('table');
		const rows = within(table).getAllByRole('row').slice(1);
		expect(rows).toHaveLength(3);
		expect(within(rows[0]).getByRole('link', { name: 'Eli Employee' })).toHaveAttribute('href', '/cycles/5/participants/9');
		expect(within(rows[0]).getByText('Engineering')).toBeInTheDocument();
		expect(within(rows[1]).getByText('No manager')).toBeInTheDocument();
		expect(within(rows[2]).getByText('Inactive')).toBeInTheDocument();
		expect(screen.getByText('3 people')).toBeInTheDocument();
	});

	it('links the manager to the list of their team (U23)', async () => {
		setup();
		const link = (await screen.findAllByRole('link', { name: 'Show the team of Ada Admin' }))[0];
		expect(link).toHaveAttribute('href', '/cycles/5/participants?managerId=2');
	});

	it('reads the filters from the address and asks the server for them', async () => {
		setup('/cycles/5/participants?q=eli&departmentId=3&managerId=2&page=2');
		await screen.findByRole('table');
		expect(participantsApi.list).toHaveBeenCalledWith(5, { search: 'eli', departmentId: 3, managerId: 2, page: 2, pageSize: 20 });
		expect(screen.getByRole('searchbox')).toHaveValue('eli');
		expect(screen.getByLabelText('Department')).toHaveValue('3');
	});

	it('ignores bad values in the address', async () => {
		setup('/cycles/5/participants?departmentId=abc&managerId=-1&page=zero');
		await screen.findByRole('table');
		expect(lastParams()).toEqual({ search: undefined, departmentId: undefined, managerId: undefined, page: 1, pageSize: 20 });
	});

	it('writes a department filter to the address and goes back to page 1', async () => {
		const { user } = setup('/cycles/5/participants?page=3');
		await screen.findByRole('table');
		await user.selectOptions(screen.getByLabelText('Department'), 'Engineering');
		expect(screen.getByTestId('location')).toHaveTextContent('/cycles/5/participants?departmentId=3');
	});

	it('writes the search to the address after the typing stops', async () => {
		const { user } = setup();
		await screen.findByRole('table');
		await user.type(screen.getByRole('searchbox'), 'fa');
		await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/cycles/5/participants?q=fa'));
		await waitFor(() => expect(lastParams()).toMatchObject({ search: 'fa' }));
	});

	it('shows the manager filter as a chip with the name, and removes it', async () => {
		const { user } = setup('/cycles/5/participants?managerId=2');
		const chip = await screen.findByText('Manager: Ada Admin');
		expect(chip).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Remove filter: Manager: Ada Admin' }));
		expect(screen.getByTestId('location')).toHaveTextContent('/cycles/5/participants');
		expect(screen.getByTestId('location')).not.toHaveTextContent('managerId');
	});

	it('names an unknown manager by their number when no row shows the name', async () => {
		vi.mocked(participantsApi.list).mockResolvedValue(pageOf([]));
		setup('/cycles/5/participants?managerId=77');
		expect(await screen.findByText('Manager: person #77')).toBeInTheDocument();
	});

	it('says what to do when no one matches', async () => {
		vi.mocked(participantsApi.list).mockResolvedValue(pageOf([]));
		const { user } = setup('/cycles/5/participants?q=zzz');
		expect(await screen.findByText('No one matches your filters.')).toBeInTheDocument();
		await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
		expect(screen.getByTestId('location')).toHaveTextContent('/cycles/5/participants');
		expect(screen.getByTestId('location')).not.toHaveTextContent('q=');
	});

	it('explains an empty draft cycle', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'draft' }));
		vi.mocked(participantsApi.list).mockResolvedValue(pageOf([]));
		setup();
		expect(await screen.findByText('People join when the cycle opens.')).toBeInTheDocument();
	});

	it('pages, and offers a way out of a page past the end (U26)', async () => {
		vi.mocked(participantsApi.list).mockImplementation(async (_id, params) =>
			params?.page === 2 ? pageOf([], 20, 2) : pageOf(items, 20, 1),
		);
		const { user } = setup('/cycles/5/participants?page=2');
		expect(await screen.findByText('This page is empty. The list is shorter now.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Go to page 1' }));
		expect(await screen.findByRole('table')).toBeInTheDocument();
	});

	it('shows "Cycle not found" for an unknown cycle', async () => {
		vi.mocked(cyclesApi.get).mockRejectedValue(new ApiError(404, 'CYCLE_NOT_FOUND', 'Cycle not found.'));
		setup();
		expect(await screen.findByRole('heading', { name: 'Cycle not found' })).toBeInTheDocument();
	});

	it('shows an error with a way to try again', async () => {
		vi.mocked(participantsApi.list).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
		const { user } = setup();
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByRole('table')).toBeInTheDocument();
	});

	it('links to the other two lists of the cycle (U17)', async () => {
		setup();
		await screen.findByRole('table');
		const nav = screen.getByRole('navigation', { name: 'People in this cycle' });
		expect(within(nav).getByRole('link', { name: 'Participants' })).toHaveAttribute('aria-current', 'page');
		expect(within(nav).getByRole('link', { name: 'Assignments' })).toHaveAttribute('href', '/cycles/5/assignments');
		expect(within(nav).getByRole('link', { name: 'Peer gaps' })).toHaveAttribute('href', '/cycles/5/peer-gaps');
	});
});
