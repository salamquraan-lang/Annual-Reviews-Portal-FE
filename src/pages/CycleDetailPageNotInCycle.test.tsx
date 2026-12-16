import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { participantsApi } from '../api/participants';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import type { CycleStatus } from '../types/cycles';
import { CycleDetailPage } from './CycleDetailPage';

vi.mock('../api/cycles');
vi.mock('../api/participants');

function show(status: CycleStatus) {
	vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ status }));
	renderWithProviders(
		<Routes>
			<Route path="/cycles/:id" element={<CycleDetailPage />} />
		</Routes>,
		'/cycles/1',
	);
}

describe('CycleDetailPage: people not in the cycle', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({ ready: true, problems: [] });
		vi.mocked(participantsApi.listNotInCycle).mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 });
	});

	it('shows the list for an open cycle', async () => {
		show('open');

		expect(await screen.findByRole('heading', { name: 'People not in this cycle' })).toBeInTheDocument();
		expect(participantsApi.listNotInCycle).toHaveBeenCalled();
	});

	it.each(['draft', 'closed', 'finalized'] as const)('does not show the list for a %s cycle', async (status) => {
		show(status);

		await screen.findByRole('heading', { name: 'Details' });
		expect(screen.queryByRole('heading', { name: 'People not in this cycle' })).not.toBeInTheDocument();
		expect(participantsApi.listNotInCycle).not.toHaveBeenCalled();
	});
});
