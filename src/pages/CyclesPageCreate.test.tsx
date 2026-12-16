import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { CyclesPage } from './CyclesPage';

vi.mock('../api/cycles');

function setup() {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/cycles" element={<CyclesPage />} />
				<Route path="/cycles/:id" element={<p>Cycle page</p>} />
			</Routes>,
			'/cycles',
		),
	};
}

describe('CyclesPage: after creating a cycle', () => {
	beforeEach(() => {
		for (const fn of Object.values(cyclesApi)) vi.mocked(fn).mockReset();
		vi.mocked(cyclesApi.list).mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 });
	});

	it('opens the new cycle', async () => {
		const year = new Date().getFullYear();
		vi.mocked(cyclesApi.create).mockResolvedValue(makeCycle({ id: 9, year }));
		const { user } = setup();

		await user.click(await screen.findByRole('button', { name: 'New cycle' }));
		await user.type(screen.getByLabelText('Name'), `Annual ${year}`);
		fireEvent.change(screen.getByLabelText('Start date'), { target: { value: `${year}-01-01` } });
		fireEvent.change(screen.getByLabelText('End date'), { target: { value: `${year}-12-31` } });
		await user.click(screen.getByRole('button', { name: 'Create' }));

		await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/cycles/9'));
		expect(screen.getByText('Cycle page')).toBeInTheDocument();
	});

	it('stays on the list when the form is cancelled', async () => {
		const { user } = setup();
		await user.click(await screen.findByRole('button', { name: 'New cycle' }));
		await user.click(screen.getByRole('button', { name: 'Cancel' }));

		expect(screen.getByTestId('location')).toHaveTextContent(/^\/cycles$/);
	});
});
