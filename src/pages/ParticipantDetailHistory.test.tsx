import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { participantsApi } from '../api/participants';
import { makeCycle } from '../test/fixtures';
import { makeDetail } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { ParticipantDetailPage } from './ParticipantDetailPage';

vi.mock('../api/participants');
vi.mock('../api/cycles');
vi.mock('../api/peers');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({ rows: [], isPending: false, isError: false, error: null }),
}));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: { id: 2, name: 'Ada Admin' }, login: vi.fn(), logout: vi.fn() }),
}));

describe('ParticipantDetailPage history link', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(participantsApi.get).mockResolvedValue(makeDetail());
	});

	it('links to the history of this person in this cycle', async () => {
		renderWithProviders(
			<Routes>
				<Route path="/cycles/:id/participants/:userId" element={<ParticipantDetailPage />} />
			</Routes>,
			'/cycles/5/participants/9',
		);
		const link = await screen.findByRole('link', { name: 'Changes to this person in this cycle' });
		expect(link).toHaveAttribute('href', '/audit-log/cycle_participants/5%3A9');
	});
});
