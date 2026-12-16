import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { renderWithProviders } from '../test/render';
import { ReadinessPanel } from './ReadinessPanel';

vi.mock('../api/cycles');

describe('ReadinessPanel: Review forms link', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.readiness).mockReset();
	});

	it('links to the forms of the cycle when it is not ready', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({
			ready: false,
			problems: [{ code: 'X', message: 'A form has no questions.' }],
		});
		renderWithProviders(<ReadinessPanel cycleId={7} />);

		await screen.findByText('A form has no questions.');
		expect(screen.getByRole('link', { name: 'Review forms' })).toHaveAttribute(
			'href',
			'/cycles/7/templates',
		);
	});

	it('still offers the link when the cycle is ready', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({ ready: true, problems: [] });
		renderWithProviders(<ReadinessPanel cycleId={7} />);

		await screen.findByText('No problems found. This cycle can be opened.');
		expect(screen.getByRole('link', { name: 'Review forms' })).toBeInTheDocument();
	});

	it('shows the link while the check is loading', () => {
		vi.mocked(cyclesApi.readiness).mockReturnValue(new Promise(() => {}));
		renderWithProviders(<ReadinessPanel cycleId={7} />);
		expect(screen.getByRole('link', { name: 'Review forms' })).toBeInTheDocument();
	});

	it('does not ask the server for anything more', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({ ready: true, problems: [] });
		renderWithProviders(<ReadinessPanel cycleId={7} />);

		await screen.findByText('No problems found. This cycle can be opened.');
		expect(cyclesApi.readiness).toHaveBeenCalledTimes(1);
	});

	it('shows nothing, link included, after the cycle stops being a draft', async () => {
		vi.mocked(cyclesApi.readiness).mockRejectedValue(
			new ApiError(409, 'CYCLE_INVALID_STATUS', 'Cycle is not a draft.'),
		);
		renderWithProviders(<ReadinessPanel cycleId={7} />);

		await waitFor(() => expect(cyclesApi.readiness).toHaveBeenCalled());
		await waitFor(() => expect(screen.queryByText('Readiness')).not.toBeInTheDocument());
		expect(screen.queryByRole('link', { name: 'Review forms' })).not.toBeInTheDocument();
	});
});
