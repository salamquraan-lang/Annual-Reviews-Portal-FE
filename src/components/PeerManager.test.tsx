import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { peersApi } from '../api/peers';
import { renderWithProviders } from '../test/render';
import { makeCandidate, makePeerItem, makePeerList, pageOf } from '../test/peopleFixtures';
import { PeerManager } from './PeerManager';

vi.mock('../api/peers');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({ rows: [], isPending: false, isError: false, error: null }),
}));

const reviewee = { id: 9, name: 'Eli Employee' };
const peers = [
	makePeerItem(103, 14, 'Dana Cohen', 'submitted'),
	makePeerItem(104, 15, 'Omar Aziz', 'draft'),
	makePeerItem(105, 16, 'Noor Ali', 'pending'),
];

function setup(props: Partial<React.ComponentProps<typeof PeerManager>> = {}) {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<PeerManager
				cycleId={5}
				reviewee={reviewee}
				peers={peers}
				canChange
				readOnlyReason="Peers can only change while the cycle is open."
				showDepartmentFilter={false}
				{...props}
			/>,
		),
	};
}

describe('PeerManager', () => {
	beforeEach(() => {
		vi.mocked(peersApi.remove).mockReset();
		vi.mocked(peersApi.add).mockReset();
		vi.mocked(peersApi.candidates).mockReset();
		vi.mocked(peersApi.candidates).mockResolvedValue(pageOf([makeCandidate(20, 'Lina Saleh')]));
	});

	it('shows each peer with a status, and the count', () => {
		setup();
		const list = screen.getByRole('list');
		expect(within(list).getAllByRole('listitem')).toHaveLength(3);
		expect(within(list).getByText('Submitted')).toBeInTheDocument();
		expect(within(list).getByText('In progress')).toBeInTheDocument();
		expect(screen.getByText('3 chosen, 1 submitted')).toBeInTheDocument();
		expect(screen.queryByText(/Needs/)).not.toBeInTheDocument();
	});

	it('warns below three peers, and explains why three (U20, U21)', () => {
		setup({ peers: peers.slice(0, 2) });
		expect(screen.getByText('Needs 1 more')).toBeInTheDocument();
		expect(screen.getByText(/Choose at least 3 peers/)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Add peer' })).toBeEnabled();
	});

	it('lets a submitted review be read, and not removed', () => {
		setup();
		expect(screen.getByRole('link', { name: 'Read the review by Dana Cohen' })).toHaveAttribute('href', '/reviews/103');
		expect(screen.queryByRole('button', { name: 'Remove Dana Cohen as a peer' })).not.toBeInTheDocument();
		expect(screen.getByText('Submitted. Cannot be removed.')).toBeInTheDocument();
	});

	it('removes a peer nobody started at once, without a question (U30)', async () => {
		vi.mocked(peersApi.remove).mockResolvedValue(makePeerList([peers[0], peers[1]]));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Remove Noor Ali as a peer' }));
		expect(peersApi.remove).toHaveBeenCalledWith(5, 9, 16);
		expect(await screen.findByText('Removed Noor Ali.')).toBeInTheDocument();
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('asks before it removes a started draft, and says what is lost (U30)', async () => {
		vi.mocked(peersApi.remove).mockResolvedValue(makePeerList([peers[0], peers[2]]));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Remove Omar Aziz as a peer' }));
		const dialog = screen.getByRole('dialog');
		expect(within(dialog).getByText(/Their draft will be deleted/)).toBeInTheDocument();
		expect(peersApi.remove).not.toHaveBeenCalled();
		await user.click(within(dialog).getByRole('button', { name: 'Remove peer' }));
		expect(peersApi.remove).toHaveBeenCalledWith(5, 9, 15);
		expect(await screen.findByText('Removed Omar Aziz.')).toBeInTheDocument();
	});

	it('keeps the draft when the question is cancelled', async () => {
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Remove Omar Aziz as a peer' }));
		await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
		expect(peersApi.remove).not.toHaveBeenCalled();
	});

	it('shows the sentence of an error from the server', async () => {
		vi.mocked(peersApi.remove).mockRejectedValue(new ApiError(409, 'PEER_REVIEW_SUBMITTED', 'x'));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Remove Noor Ali as a peer' }));
		expect(await screen.findByText('This peer has already submitted. A submitted review stays.')).toBeInTheDocument();
	});

	it('shows the reason instead of the buttons when it cannot change', () => {
		setup({ canChange: false });
		expect(screen.getByText('Peers can only change while the cycle is open.')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Add peer' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
	});

	it('says so when no peer is chosen', () => {
		setup({ peers: [] });
		expect(screen.getByText('No peers chosen yet.')).toBeInTheDocument();
		expect(screen.getByText('Needs 3 more')).toBeInTheDocument();
	});

	it('adds a peer from the picker and says it (U22)', async () => {
		vi.mocked(peersApi.add).mockResolvedValue(makePeerList([...peers, makePeerItem(106, 20, 'Lina Saleh')]));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Add peer' }));
		await user.click(await screen.findByRole('button', { name: 'Choose Lina Saleh as a peer' }));
		await waitFor(() => expect(peersApi.add).toHaveBeenCalledWith(5, 9, 20));
		expect(await screen.findAllByText('Added Lina Saleh.')).not.toHaveLength(0);
	});
});
