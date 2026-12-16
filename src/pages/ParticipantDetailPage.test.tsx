import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { participantsApi } from '../api/participants';
import { makeCycle } from '../test/fixtures';
import { makeChanges, makeDetail, makeRefresh } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { ParticipantDetailPage } from './ParticipantDetailPage';

vi.mock('../api/participants');
vi.mock('../api/cycles');
vi.mock('../api/peers');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({ rows: [], isPending: false, isError: false, error: null }),
}));

const auth = vi.hoisted(() => ({ user: { id: 2, name: 'Ada Admin' } }));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: auth.user, login: vi.fn(), logout: vi.fn() }),
}));

function setup(route = '/cycles/5/participants/9') {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/cycles/:id/participants/:userId" element={<ParticipantDetailPage />} />
			</Routes>,
			route,
		),
	};
}

describe('ParticipantDetailPage', () => {
	beforeEach(() => {
		auth.user = { id: 2, name: 'Ada Admin' };
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(participantsApi.get).mockReset();
		vi.mocked(participantsApi.get).mockResolvedValue(makeDetail());
	});

	it('shows the snapshot with its explanation', async () => {
		setup();
		expect(await screen.findByRole('heading', { name: 'Eli Employee' })).toBeInTheDocument();
		expect(screen.getByText('Engineering')).toBeInTheDocument();
		expect(screen.getAllByRole('link', { name: 'Ada Admin' })[0]).toHaveAttribute('href', '/cycles/5/participants/2');
		expect(screen.getByText(/snapshot from the day the cycle opened/)).toBeInTheDocument();
		expect(participantsApi.get).toHaveBeenCalledWith(5, 9);
	});

	it('derives the peers from the reviews written about the person (E17)', async () => {
		setup();
		const peers = await screen.findByRole('region', { name: 'Peers' });
		expect(within(peers).getByText('Dana Cohen')).toBeInTheDocument();
		expect(within(peers).getByText('Omar Aziz')).toBeInTheDocument();
		expect(within(peers).getByText('2 chosen, 1 submitted')).toBeInTheDocument();
		expect(within(peers).getByText('Needs 1 more')).toBeInTheDocument();
	});

	it('shows both lists of reviews, and who can be opened', async () => {
		setup();
		const writes = await screen.findByRole('region', { name: 'Reviews Eli Employee writes' });
		expect(within(writes).getAllByRole('row')).toHaveLength(2);
		const about = screen.getByRole('region', { name: 'Reviews about Eli Employee' });
		expect(within(about).getAllByRole('row')).toHaveLength(5);
		expect(within(about).getByRole('link', { name: 'Open peer review by Dana Cohen about Eli Employee' })).toHaveAttribute('href', '/reviews/103');
		expect(within(about).getAllByText('Not submitted')).toHaveLength(2);
	});

	it('refreshes through the dialog', async () => {
		vi.mocked(participantsApi.refresh).mockResolvedValue(makeRefresh(makeChanges()));
		const { user } = setup();
		await user.click(await screen.findByRole('button', { name: 'Refresh from current data' }));
		await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Refresh now' }));
		expect(await screen.findByText(/Already up to date/)).toBeInTheDocument();
	});

	it('does not offer refresh or peer changes when the cycle is closed (U25)', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'closed' }));
		setup();
		await screen.findByRole('heading', { name: 'Eli Employee' });
		expect(screen.queryByRole('button', { name: 'Refresh from current data' })).not.toBeInTheDocument();
		expect(screen.getByText('The snapshot can only be refreshed while the cycle is open.')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Add peer' })).not.toBeInTheDocument();
		expect(screen.getByText('Peers can only change while the cycle is open.')).toBeInTheDocument();
	});

	it('does not let an admin choose their own peers, and says why (V4)', async () => {
		vi.mocked(participantsApi.get).mockResolvedValue(
			makeDetail({ user: { id: 2, name: 'Ada Admin', isActive: true }, assignmentsAsReviewee: [] }),
		);
		setup('/cycles/5/participants/2');
		expect(await screen.findByText('You cannot choose your own peers.')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Add peer' })).not.toBeInTheDocument();
		expect(screen.getByText(/written about you are hidden from you/)).toBeInTheDocument();
	});

	it('shows "not found" for a person who does not take part', async () => {
		vi.mocked(participantsApi.get).mockRejectedValue(new ApiError(404, 'PARTICIPANT_NOT_FOUND', 'Participant not found.'));
		setup();
		expect(await screen.findByRole('heading', { name: 'Person not found' })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Back to participants' })).toHaveAttribute('href', '/cycles/5/participants');
	});

	it('shows "not found" for an address that is not an id, without a request', async () => {
		setup('/cycles/5/participants/abc');
		expect(await screen.findByRole('heading', { name: 'Person not found' })).toBeInTheDocument();
		expect(participantsApi.get).not.toHaveBeenCalled();
	});

	it('marks a deactivated person', async () => {
		vi.mocked(participantsApi.get).mockResolvedValue(makeDetail({ user: { id: 9, name: 'Eli Employee', isActive: false } }));
		setup();
		expect(await screen.findByText('Inactive')).toBeInTheDocument();
	});
});
