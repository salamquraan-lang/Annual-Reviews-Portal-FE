import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import type { CycleStatus } from '../types/cycles';
import { CycleDetailPage } from './CycleDetailPage';

vi.mock('../api/cycles');

function setup(route: string) {
	return renderWithProviders(
		<Routes>
			<Route path="/cycles/:id" element={<CycleDetailPage />} />
		</Routes>,
		route,
	);
}

describe('CycleDetailPage: Review forms link', () => {
	beforeEach(() => {
		for (const fn of Object.values(cyclesApi)) vi.mocked(fn).mockReset();
		vi.mocked(cyclesApi.readiness).mockResolvedValue({ ready: true, problems: [] });
	});

	it.each<CycleStatus>(['draft', 'open', 'closed', 'finalized'])(
		'links to the forms of a %s cycle',
		async (status) => {
			vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 4, status }));
			setup('/cycles/4');

			const links = await screen.findAllByRole('link', { name: 'Review forms' });
			expect(links[0]).toHaveAttribute('href', '/cycles/4/templates');
		},
	);

	it('puts the link in the header, before the other actions', async () => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 4, status: 'draft' }));
		setup('/cycles/4');

		const header = (await screen.findByRole('heading', { level: 1 })).closest(
			'.page-header',
		) as HTMLElement;
		const link = header.querySelector('a.button');
		expect(link).toHaveTextContent('Review forms');
	});

	it('is not shown when the cycle does not exist', async () => {
		setup('/cycles/abc');
		expect(screen.queryByRole('link', { name: 'Review forms' })).not.toBeInTheDocument();
	});
});
