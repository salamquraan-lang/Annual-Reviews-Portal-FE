import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { CycleLifecycle } from './CycleLifecycle';

vi.mock('../api/cycles');

describe('CycleLifecycle: opening with people left out', () => {
	beforeEach(() => {
		for (const fn of Object.values(cyclesApi)) vi.mocked(fn).mockReset();
	});

	it('tells the admin how many people will not be in the cycle before they confirm', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({
			ready: true,
			problems: [],
			warnings: [],
			skippedCount: 3,
			tooNewCount: 1,
		});
		renderWithProviders(<CycleLifecycle cycle={makeCycle({ status: 'draft' })} />);
		await vi.waitFor(() => expect(cyclesApi.readiness).toHaveBeenCalled());

		await userEvent.setup().click(await screen.findByRole('button', { name: 'Open cycle' }));

		expect(await screen.findByText(/3 people will not be in this cycle/)).toBeInTheDocument();
		expect(screen.getByText(/every active person who qualifies/)).toBeInTheDocument();
	});

	it('says nothing about left-out people when there are none', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({
			ready: true,
			problems: [],
			warnings: [],
			skippedCount: 0,
			tooNewCount: 0,
		});
		renderWithProviders(<CycleLifecycle cycle={makeCycle({ status: 'draft' })} />);
		await vi.waitFor(() => expect(cyclesApi.readiness).toHaveBeenCalled());

		await userEvent.setup().click(await screen.findByRole('button', { name: 'Open cycle' }));

		expect(await screen.findByRole('dialog')).toBeInTheDocument();
		expect(screen.queryByText(/will not be in this cycle/)).not.toBeInTheDocument();
	});

	it('still opens the dialog when the readiness check fails', async () => {
		vi.mocked(cyclesApi.readiness).mockRejectedValue(new Error('down'));
		renderWithProviders(<CycleLifecycle cycle={makeCycle({ status: 'draft' })} />);

		await userEvent.setup().click(await screen.findByRole('button', { name: 'Open cycle' }));

		expect(await screen.findByRole('dialog')).toBeInTheDocument();
	});

	it('does not ask for readiness when the cycle is not a draft', () => {
		renderWithProviders(<CycleLifecycle cycle={makeCycle({ status: 'open' })} />);

		expect(cyclesApi.readiness).not.toHaveBeenCalled();
	});
});
