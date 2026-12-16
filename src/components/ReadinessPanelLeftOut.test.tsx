import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { renderWithProviders } from '../test/render';
import { ReadinessPanel } from './ReadinessPanel';

vi.mock('../api/cycles');

describe('ReadinessPanel: people who are left out', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.readiness).mockReset();
	});

	it('says the cycle can be opened and still names the people who will be left out', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({
			ready: true,
			problems: [],
			warnings: [{ code: 'USER_WITHOUT_DEPARTMENT', message: 'Eli has no department.', userId: 2 }],
			skippedCount: 1,
			tooNewCount: 0,
		});
		renderWithProviders(<ReadinessPanel cycleId={1} />);

		expect(await screen.findByText('No problems found. This cycle can be opened.')).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: '1 person will not be in this cycle' })).toBeInTheDocument();
		expect(screen.getByText('Eli has no department.')).toBeInTheDocument();
	});

	it('shows the problems and the people apart when both exist', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({
			ready: false,
			problems: [{ code: 'NO_TEMPLATE', message: 'The manager template is missing.' }],
			warnings: [{ code: 'USER_WITHOUT_MANAGER', message: 'Cleo has no manager.', userId: 1 }],
			skippedCount: 1,
			tooNewCount: 0,
		});
		renderWithProviders(<ReadinessPanel cycleId={1} />);

		expect(await screen.findByText(/This cycle is not ready to open/)).toBeInTheDocument();
		expect(screen.getByText('The manager template is missing.')).toBeInTheDocument();
		expect(screen.getByText('Cleo has no manager.')).toBeInTheDocument();
	});

	it('shows no left-out block when everybody takes part', async () => {
		vi.mocked(cyclesApi.readiness).mockResolvedValue({
			ready: true,
			problems: [],
			warnings: [],
			skippedCount: 0,
			tooNewCount: 0,
		});
		renderWithProviders(<ReadinessPanel cycleId={1} />);

		await screen.findByText('No problems found. This cycle can be opened.');
		expect(screen.queryByText(/will not be in this cycle/)).not.toBeInTheDocument();
	});
});
