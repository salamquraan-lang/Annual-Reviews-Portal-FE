import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { peersApi } from '../api/peers';
import { makeCycle } from '../test/fixtures';
import { makeGap, pageOf } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { PeerGapsPage } from './PeerGapsPage';

vi.mock('../api/peers');
vi.mock('../api/cycles');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({ rows: [], isPending: false, isError: false, error: null }),
}));

function setup(route = '/cycles/5/peer-gaps') {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/cycles/:id/peer-gaps" element={<PeerGapsPage />} />
			</Routes>,
			route,
		),
	};
}

describe('PeerGapsPage', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(peersApi.gaps).mockReset();
		vi.mocked(peersApi.gaps).mockResolvedValue(pageOf([makeGap(9, 'Eli Employee'), makeGap(10, 'Fadi Khoury', { peerCount: 0, missing: 3 })]));
	});

	it('lists who needs peers, with how many', async () => {
		setup();
		const rows = within(await screen.findByRole('table')).getAllByRole('row').slice(1);
		expect(within(rows[0]).getByText('1 of 3')).toBeInTheDocument();
		expect(within(rows[0]).getByText('Needs 2 more')).toBeInTheDocument();
		expect(within(rows[1]).getByText('0 of 3')).toBeInTheDocument();
		expect(screen.getByText('2 people need more peers')).toBeInTheDocument();
		expect(peersApi.gaps).toHaveBeenCalledWith(5, { departmentId: undefined, managerId: undefined, page: 1, pageSize: 20 });
	});

	it('puts the next step on the row while the cycle is open (U19)', async () => {
		setup();
		const link = await screen.findByRole('link', { name: 'Choose peers for Eli Employee' });
		expect(link).toHaveAttribute('href', '/cycles/5/participants/9');
	});

	it('offers only a view when the cycle is not open (U25)', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'closed' }));
		setup();
		expect(await screen.findByRole('link', { name: 'View Eli Employee' })).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Choose peers/ })).not.toBeInTheDocument();
	});

	it('filters by manager from a link, and shows it as a chip', async () => {
		const { user } = setup('/cycles/5/peer-gaps?managerId=2');
		expect(await screen.findByText('Manager: Ada Admin')).toBeInTheDocument();
		expect(peersApi.gaps).toHaveBeenCalledWith(5, { departmentId: undefined, managerId: 2, page: 1, pageSize: 20 });
		await user.click(screen.getByRole('button', { name: 'Remove filter: Manager: Ada Admin' }));
		expect(screen.getByTestId('location')).not.toHaveTextContent('managerId');
	});

	it('says that there are no gaps', async () => {
		vi.mocked(peersApi.gaps).mockResolvedValue(pageOf([]));
		setup();
		expect(await screen.findByRole('heading', { name: 'No gaps' })).toBeInTheDocument();
	});

	it('says that nothing matches the filter, and how to clear it', async () => {
		vi.mocked(peersApi.gaps).mockResolvedValue(pageOf([]));
		setup('/cycles/5/peer-gaps?managerId=2');
		expect(await screen.findByText('No one matches your filters.')).toBeInTheDocument();
	});
});
