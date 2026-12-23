import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { assignmentsApi } from '../api/participants';
import { makeCycle } from '../test/fixtures';
import { makeAssignment, pageOf } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { AssignmentsPage } from './AssignmentsPage';

vi.mock('../api/participants');
vi.mock('../api/cycles');
vi.mock('../hooks/useDepartmentRows', () => ({
	useDepartmentRows: () => ({
		rows: [{ id: 3, name: 'Engineering', parentId: null, isActive: true, level: 1, ancestors: [], ancestorIds: [] }],
		isPending: false,
		isError: false,
		error: null,
	}),
}));

const auth = vi.hoisted(() => ({ user: { id: 2, name: 'Ada Admin' } }));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: auth.user, login: vi.fn(), logout: vi.fn() }),
}));

const items = [
	makeAssignment(1, {
		reviewType: 'peer',
		status: 'submitted',
		submittedAt: '2026-12-05T09:00:00Z',
		reviewer: { id: 14, name: 'Dana Cohen' },
		reviewee: { id: 9, name: 'Eli Employee' },
	}),
	makeAssignment(2, { reviewType: 'peer', status: 'draft', reviewer: { id: 15, name: 'Omar Aziz' }, reviewee: { id: 9, name: 'Eli Employee' } }),
	makeAssignment(3, { reviewType: 'manager', reviewer: { id: 2, name: 'Ada Admin' }, reviewee: { id: 9, name: 'Eli Employee' } }),
];

function setup(route = '/cycles/5/assignments') {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/cycles/:id/assignments" element={<AssignmentsPage />} />
			</Routes>,
			route,
		),
	};
}

function lastParams() {
	const calls = vi.mocked(assignmentsApi.list).mock.calls;
	return calls[calls.length - 1][1];
}

describe('AssignmentsPage', () => {
	beforeEach(() => {
		vi.mocked(cyclesApi.get).mockResolvedValue(makeCycle({ id: 5, status: 'open' }));
		vi.mocked(assignmentsApi.list).mockReset();
		vi.mocked(assignmentsApi.list).mockResolvedValue(pageOf(items));
	});

	it('shows who writes about whom, with the status', async () => {
		setup();
		const rows = within(await screen.findByRole('table')).getAllByRole('row').slice(1);
		expect(rows).toHaveLength(3);
		expect(within(rows[0]).getByText('Peer review')).toBeInTheDocument();
		expect(within(rows[0]).getByRole('link', { name: 'Dana Cohen' })).toHaveAttribute('href', '/cycles/5/participants/14');
		expect(within(rows[0]).getByText('Submitted')).toBeInTheDocument();
		expect(screen.getByText('3 reviews')).toBeInTheDocument();
	});

	it('opens a submitted review and the admin own review, and says why the rest do not open (U3)', async () => {
		setup();
		const rows = within(await screen.findByRole('table')).getAllByRole('row').slice(1);
		expect(within(rows[0]).getByRole('link', { name: 'Open peer review by Dana Cohen about Eli Employee' })).toHaveAttribute('href', '/reviews/1');
		expect(within(rows[1]).getByText('Not submitted')).toBeInTheDocument();
		expect(within(rows[2]).getByRole('link', { name: /Open manager review/ })).toHaveAttribute('href', '/reviews/3');
	});

	it('sends the filters with the names the server expects', async () => {
		setup('/cycles/5/assignments?type=peer&status=draft&departmentId=3&reviewerId=15&page=2');
		await screen.findByRole('table');
		expect(lastParams()).toEqual({
			reviewType: 'peer',
			status: 'draft',
			departmentId: 3,
			reviewerId: 15,
			revieweeId: undefined,
			userId: undefined,
			page: 2,
			pageSize: 20,
		});
		expect(screen.getByLabelText('Review')).toHaveValue('peer');
		expect(screen.getByLabelText('Status')).toHaveValue('draft');
	});

	it('writes a status filter to the address and goes back to page 1', async () => {
		const { user } = setup('/cycles/5/assignments?page=3');
		await screen.findByRole('table');
		await user.selectOptions(screen.getByLabelText('Status'), 'In progress');
		expect(screen.getByTestId('location')).toHaveTextContent('/cycles/5/assignments?status=draft');
	});

	it('shows a person filter from a link as a chip with the name (U23)', async () => {
		const { user } = setup('/cycles/5/assignments?reviewerId=14&revieweeId=9&userId=15');
		expect(await screen.findByText('Written by Dana Cohen')).toBeInTheDocument();
		expect(screen.getByText('About Eli Employee')).toBeInTheDocument();
		expect(screen.getByText('Involving Omar Aziz')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Remove filter: About Eli Employee' }));
		expect(screen.getByTestId('location')).not.toHaveTextContent('revieweeId');
		expect(screen.getByTestId('location')).toHaveTextContent('reviewerId=14');
	});

	it('ignores an unknown type and status in the address', async () => {
		setup('/cycles/5/assignments?type=boss&status=late');
		await screen.findByRole('table');
		expect(lastParams()).toMatchObject({ reviewType: undefined, status: undefined });
	});

	it('says what to do when nothing matches', async () => {
		vi.mocked(assignmentsApi.list).mockResolvedValue(pageOf([]));
		setup('/cycles/5/assignments?status=submitted');
		expect(await screen.findByText('No review matches your filters.')).toBeInTheDocument();
	});

	it('says that the reviews are created when the cycle opens', async () => {
		vi.mocked(assignmentsApi.list).mockResolvedValue(pageOf([]));
		setup();
		expect(await screen.findByText('This cycle has no reviews yet. They are created when it opens.')).toBeInTheDocument();
	});

	it('tells the admin that reviews about them are never listed (P11)', async () => {
		setup();
		await screen.findByRole('table');
		expect(screen.getByText(/written about you are never listed/)).toBeInTheDocument();
	});
});
