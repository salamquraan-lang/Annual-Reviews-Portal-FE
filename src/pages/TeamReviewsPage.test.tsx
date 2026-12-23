import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { teamApi } from '../api/team';
import { makeCycle } from '../test/fixtures';
import { makeTeamMember } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { TeamReviewsPage } from './TeamReviewsPage';

vi.mock('../api/team');
vi.mock('../api/cycles');

const team = [
	makeTeamMember(1, 'Anna Haddad', {
		selfStatus: 'submitted',
		manager: { assignmentId: 12, status: 'submitted', submittedAt: '2026-12-02T10:00:00Z' },
		peers: { chosen: 3, submitted: 2 },
	}),
	makeTeamMember(2, 'Bassam Nasser', { manager: { assignmentId: 22, status: 'draft', submittedAt: null }, peers: { chosen: 2, submitted: 0 } }),
	makeTeamMember(3, 'Carla Saad', { user: { id: 3, name: 'Carla Saad', isActive: false } }),
];

function setup(route = '/team-reviews') {
	return { user: userEvent.setup(), ...renderWithProviders(<TeamReviewsPage />, route) };
}

describe('TeamReviewsPage', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.current).mockReset();
		vi.mocked(teamApi.list).mockReset();
		vi.mocked(cyclesApi.current).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(teamApi.list).mockResolvedValue({ items: team });
	});

	it('asks for the team of the open cycle', async () => {
		setup();
		await screen.findByText('Anna Haddad');
		expect(teamApi.list).toHaveBeenCalledWith(5);
	});

	it('says that no cycle is open, as a normal state', async () => {
		vi.mocked(cyclesApi.current).mockRejectedValue(new ApiError(404, 'NO_OPEN_CYCLE', 'No open cycle.'));
		setup();
		expect(await screen.findByRole('heading', { name: 'No review cycle is open' })).toBeInTheDocument();
		expect(teamApi.list).not.toHaveBeenCalled();
	});

	it('says so when the person has no reports', async () => {
		vi.mocked(teamApi.list).mockResolvedValue({ items: [] });
		setup();
		expect(await screen.findByRole('heading', { name: 'No direct reports' })).toBeInTheDocument();
	});

	it('shows a row for each report with the action on the row (U19)', async () => {
		setup();
		const rows = within(await screen.findByRole('table')).getAllByRole('row').slice(1);
		expect(rows).toHaveLength(3);
		const bassam = rows[1];
		expect(within(bassam).getByText('In progress')).toBeInTheDocument();
		expect(within(bassam).getByRole('link', { name: 'Continue your review of Bassam Nasser' })).toHaveAttribute('href', '/reviews/22');
		expect(within(bassam).getByText('2 chosen, 0 submitted')).toBeInTheDocument();
		expect(within(bassam).getByText('Needs 1 more')).toBeInTheDocument();
		expect(within(bassam).getByRole('link', { name: 'Manage peers of Bassam Nasser' })).toHaveAttribute('href', '/team-reviews/2');
	});

	it('says there is no review to write when the manager is not in the cycle, and still offers the peers', async () => {
		vi.mocked(teamApi.list).mockResolvedValue({ items: [makeTeamMember(7, 'Eman Odeh', { manager: null })] });
		setup();
		const row = (await screen.findByText('Eman Odeh')).closest('tr') as HTMLElement;
		expect(within(row).getByText('None. You are not in this cycle.')).toBeInTheDocument();
		expect(within(row).queryByRole('link', { name: /your review of/ })).not.toBeInTheDocument();
		expect(within(row).getByRole('link', { name: 'Manage peers of Eman Odeh' })).toHaveAttribute('href', '/team-reviews/7');
		expect(screen.queryByRole('link', { name: 'Write next review' })).not.toBeInTheDocument();
	});

	it('lets the manager read a self review only when it is submitted', async () => {
		setup();
		await screen.findByRole('table');
		expect(screen.getByRole('link', { name: 'Read the self review of Anna Haddad' })).toHaveAttribute('href', '/reviews/11');
		expect(screen.queryByRole('link', { name: 'Read the self review of Bassam Nasser' })).not.toBeInTheDocument();
	});

	it('keeps an inactive person in the list and does not ask for their peers', async () => {
		setup();
		const row = (await screen.findByText('Carla Saad')).closest('tr') as HTMLElement;
		expect(within(row).getByText('Inactive')).toBeInTheDocument();
		expect(within(row).queryByText(/Needs/)).not.toBeInTheDocument();
	});

	it('offers the next review in the header: the started one first', async () => {
		setup();
		expect(await screen.findByRole('link', { name: 'Write next review' })).toHaveAttribute('href', '/reviews/22');
	});

	it('filters by what is left, in the address (U8)', async () => {
		const { user } = setup();
		await screen.findByRole('table');
		await user.click(screen.getByRole('button', { name: /Need peers/ }));
		expect(screen.getByTestId('location')).toHaveTextContent('/team-reviews?show=peers');
		const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
		expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining('Bassam Nasser')]);
		expect(screen.getByText('Showing 1 of 3 reports')).toBeInTheDocument();
	});

	it('reads the filter from the address and clears it', async () => {
		const { user } = setup('/team-reviews?show=review');
		await screen.findByRole('table');
		expect(screen.getByRole('button', { name: /My reviews to write/ })).toHaveAttribute('aria-pressed', 'true');
		await user.click(screen.getByRole('button', { name: 'Clear filters' }));
		expect(screen.getByTestId('location')).toHaveTextContent('/team-reviews');
		expect(screen.getByText('3 reports')).toBeInTheDocument();
	});

	it('shows no search for a small team (U7)', async () => {
		setup();
		await screen.findByRole('table');
		expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
	});

	it('searches by name for a large team', async () => {
		vi.mocked(teamApi.list).mockResolvedValue({
			items: Array.from({ length: 9 }, (_, i) => makeTeamMember(i + 1, `Person ${i + 1}`)),
		});
		const { user } = setup();
		await screen.findByRole('table');
		await user.type(screen.getByRole('searchbox'), '7');
		expect(screen.getByText('Showing 1 of 9 reports')).toBeInTheDocument();
	});

	it('says what to do when no one matches', async () => {
		const { user } = setup('/team-reviews?show=peers&q=zzz');
		expect(await screen.findByText('No one matches your filters.')).toBeInTheDocument();
		await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
		expect(await screen.findByRole('table')).toBeInTheDocument();
	});

	it('shows an error with a way to try again', async () => {
		vi.mocked(teamApi.list).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
		const { user } = setup();
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByRole('table')).toBeInTheDocument();
	});
});
