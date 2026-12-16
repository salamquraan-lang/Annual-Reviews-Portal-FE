import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { peersApi } from '../api/peers';
import { renderWithProviders } from '../test/render';
import { makeCandidate, makePeerList, pageOf } from '../test/peopleFixtures';
import { AddPeerModal } from './AddPeerModal';

vi.mock('../api/peers');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({
		rows: [
			{ id: 3, name: 'Engineering', parentId: null, isActive: true, level: 1, ancestors: [], ancestorIds: [] },
			{ id: 4, name: 'Support', parentId: null, isActive: true, level: 1, ancestors: [], ancestorIds: [] },
		],
		isPending: false,
		isError: false,
		error: null,
	}),
}));

const reviewee = { id: 9, name: 'Eli Employee' };

function setup(showDepartmentFilter = false) {
	const onAdded = vi.fn();
	const onClose = vi.fn();
	return {
		onAdded,
		onClose,
		user: userEvent.setup(),
		...renderWithProviders(
			<AddPeerModal cycleId={5} reviewee={reviewee} showDepartmentFilter={showDepartmentFilter} onAdded={onAdded} onClose={onClose} />,
		),
	};
}

describe('AddPeerModal', () => {
	beforeEach(() => {
		vi.mocked(peersApi.candidates).mockReset();
		vi.mocked(peersApi.add).mockReset();
		vi.mocked(peersApi.candidates).mockResolvedValue(
			pageOf([makeCandidate(20, 'Lina Saleh'), makeCandidate(21, 'Sami Odeh', 'Support')], 2),
		);
	});

	it('lists the people the server allows, with their department', async () => {
		setup();
		expect(await screen.findByText('Lina Saleh')).toBeInTheDocument();
		expect(screen.getByText(/Support/)).toBeInTheDocument();
		expect(peersApi.candidates).toHaveBeenCalledWith(5, 9, { search: undefined, departmentId: undefined, page: 1, pageSize: 10 });
	});

	it('says who is not listed, because the server never does (U21)', async () => {
		setup();
		await screen.findByText('Lina Saleh');
		expect(screen.getByText(/Not listed: the person, their manager, their direct reports/)).toBeInTheDocument();
	});

	it('sends one search after the typing stops', async () => {
		const { user } = setup();
		await screen.findByText('Lina Saleh');
		vi.mocked(peersApi.candidates).mockClear();
		await user.type(screen.getByRole('searchbox'), 'sami');
		await waitFor(() =>
			expect(peersApi.candidates).toHaveBeenCalledWith(5, 9, { search: 'sami', departmentId: undefined, page: 1, pageSize: 10 }),
		);
		expect(vi.mocked(peersApi.candidates).mock.calls.filter(([, , params]) => params?.search !== undefined)).toHaveLength(1);
	});

	it('shows the department filter only when asked, because managers cannot load departments', async () => {
		setup(false);
		await screen.findByText('Lina Saleh');
		expect(screen.queryByLabelText('Department')).not.toBeInTheDocument();
	});

	it('filters by department for an admin', async () => {
		const { user } = setup(true);
		await screen.findByText('Lina Saleh');
		await user.selectOptions(screen.getByLabelText('Department'), 'Support');
		await waitFor(() =>
			expect(peersApi.candidates).toHaveBeenLastCalledWith(5, 9, { search: undefined, departmentId: 4, page: 1, pageSize: 10 }),
		);
	});

	it('chooses a person, says it, and stays open for the next one (U6, U22)', async () => {
		vi.mocked(peersApi.add).mockResolvedValue(makePeerList([]));
		const { user, onAdded, onClose } = setup();
		await user.click(await screen.findByRole('button', { name: 'Choose Lina Saleh as a peer' }));
		expect(peersApi.add).toHaveBeenCalledWith(5, 9, 20);
		expect(await screen.findByText('Added Lina Saleh.')).toBeInTheDocument();
		expect(onAdded).toHaveBeenCalledWith('Lina Saleh');
		expect(onClose).not.toHaveBeenCalled();
	});

	it.each([
		['PEER_ALREADY_CHOSEN', 'This person is already a peer.'],
		['PEER_NOT_ACTIVE', 'This person is not active.'],
		['PEER_IS_MANAGER', 'The manager cannot be a peer.'],
		['PEER_IS_DIRECT_REPORT', 'A direct report cannot be a peer.'],
		['PEER_IS_REVIEWEE', 'A person cannot be their own peer.'],
		['PEER_NOT_FOUND', 'This person does not take part in the cycle.'],
		['CYCLE_NOT_OPEN', 'Peers and snapshots change only while the cycle is open.'],
		['OWN_PEERS_NOT_ALLOWED', 'You cannot choose your own peers.'],
	])('shows a sentence for %s', async (code, sentence) => {
		vi.mocked(peersApi.add).mockRejectedValue(new ApiError(409, code, 'x'));
		const { user, onAdded } = setup();
		await user.click(await screen.findByRole('button', { name: 'Choose Lina Saleh as a peer' }));
		expect(await screen.findByText(sentence)).toBeInTheDocument();
		expect(onAdded).not.toHaveBeenCalled();
	});

	it('says what to do when nobody matches the search', async () => {
		vi.mocked(peersApi.candidates).mockResolvedValue(pageOf([], 0));
		const { user } = setup();
		await screen.findByText('No one is left to choose.');
		await user.type(screen.getByRole('searchbox'), 'zzz');
		expect(await screen.findByText('No one matches. Change the search or the department.')).toBeInTheDocument();
	});

	it('offers a way out of a page that is gone after the list got shorter (U26)', async () => {
		vi.mocked(peersApi.candidates).mockImplementation(async (_c, _u, params) =>
			params?.page === 2 ? pageOf([], 10, 2, 10) : pageOf(Array.from({ length: 10 }, (_, i) => makeCandidate(30 + i, `Person ${i}`)), 20, 1, 10),
		);
		const { user } = setup();
		await screen.findByText('Person 0');
		await user.click(screen.getByRole('button', { name: 'Next' }));
		expect(await screen.findByText('This page is empty.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Go to page 1' }));
		expect(await screen.findByText('Person 0')).toBeInTheDocument();
	});

	it('shows a failed load with a way to try again', async () => {
		vi.mocked(peersApi.candidates).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
		const { user } = setup();
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByText('Lina Saleh')).toBeInTheDocument();
	});

	it('closes with Done', async () => {
		const { user, onClose } = setup();
		await screen.findByText('Lina Saleh');
		await user.click(screen.getByRole('button', { name: 'Done' }));
		expect(onClose).toHaveBeenCalled();
	});
});
