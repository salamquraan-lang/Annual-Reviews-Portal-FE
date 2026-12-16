import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { ApiError } from '../api/client';
import { cyclesApi } from '../api/cycles';
import { peersApi } from '../api/peers';
import { teamApi } from '../api/team';
import { makeCycle } from '../test/fixtures';
import { makeTeamDetail } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { TeamMemberPage } from './TeamMemberPage';

vi.mock('../api/team');
vi.mock('../api/cycles');
vi.mock('../api/peers');

function setup(route = '/team-reviews/9') {
	return renderWithProviders(
		<Routes>
			<Route path="/team-reviews/:userId" element={<TeamMemberPage />} />
		</Routes>,
		route,
	);
}

describe('TeamMemberPage', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.current).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(teamApi.member).mockReset();
		vi.mocked(teamApi.member).mockResolvedValue(makeTeamDetail());
	});

	it('loads the report of the open cycle', async () => {
		setup();
		expect(await screen.findByRole('heading', { name: 'Eli Employee' })).toBeInTheDocument();
		expect(teamApi.member).toHaveBeenCalledWith(5, 9);
	});

	it('shows both reviews, and where to write mine', async () => {
		setup();
		expect(await screen.findByText('Your review of Eli Employee')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Start your review of Eli Employee' })).toHaveAttribute('href', '/reviews/92');
		expect(screen.getByText('You can read it after Eli Employee submits it.')).toBeInTheDocument();
	});

	it('says there is no review of mine when I am not in the cycle', async () => {
		vi.mocked(teamApi.member).mockResolvedValue(makeTeamDetail({ manager: null }));
		setup();
		expect(await screen.findByText('Your review of Eli Employee')).toBeInTheDocument();
		expect(screen.getByText('There is none. You are not in this cycle.')).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /your review of Eli Employee/ })).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Add peer' })).toBeInTheDocument();
	});

	it('links to the self review once it is submitted', async () => {
		vi.mocked(teamApi.member).mockResolvedValue(makeTeamDetail({ selfStatus: 'submitted' }));
		setup();
		expect(await screen.findByRole('link', { name: 'Read the self review of Eli Employee' })).toHaveAttribute('href', '/reviews/91');
	});

	it('shows the peers with their names and the manager controls', async () => {
		setup();
		expect(await screen.findByText('Dana Cohen')).toBeInTheDocument();
		expect(screen.getByText('Omar Aziz')).toBeInTheDocument();
		expect(screen.getByText('Needs 1 more')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Add peer' })).toBeInTheDocument();
		expect(peersApi.candidates).not.toHaveBeenCalled();
	});

	it('shows "not found" for a person who is not a report', async () => {
		vi.mocked(teamApi.member).mockRejectedValue(new ApiError(404, 'TEAM_MEMBER_NOT_FOUND', 'Team member not found.'));
		setup();
		expect(await screen.findByRole('heading', { name: 'Person not found' })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Back to team reviews' })).toHaveAttribute('href', '/team-reviews');
	});

	it('shows "not found" for an address that is not an id, without a request', () => {
		setup('/team-reviews/abc');
		expect(screen.getByRole('heading', { name: 'Person not found' })).toBeInTheDocument();
		expect(teamApi.member).not.toHaveBeenCalled();
	});

	it('says that no cycle is open', async () => {
		vi.mocked(cyclesApi.current).mockRejectedValue(new ApiError(404, 'NO_OPEN_CYCLE', 'No open cycle.'));
		setup();
		expect(await screen.findByRole('heading', { name: 'No review cycle is open' })).toBeInTheDocument();
	});

	it('shows an Inactive badge for a deactivated report', async () => {
		vi.mocked(teamApi.member).mockResolvedValue(makeTeamDetail({ user: { id: 9, name: 'Eli Employee', isActive: false } }));
		setup();
		expect(await screen.findByText('Inactive')).toBeInTheDocument();
	});
});
