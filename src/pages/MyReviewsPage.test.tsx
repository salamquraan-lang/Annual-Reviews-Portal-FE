import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { myWorkApi } from '../api/myWork';
import { makeMyAssignment, makeMyAssignments } from '../test/reviewFixtures';
import { renderWithProviders } from '../test/render';
import { MyReviewsPage } from './MyReviewsPage';

vi.mock('../api/myWork');

const auth = vi.hoisted(() => ({ user: { id: 5, name: 'Me Myself' } }));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: auth.user, login: vi.fn(), logout: vi.fn() }),
}));

const items = [
	makeMyAssignment(1, { reviewType: 'self', status: 'submitted', submittedAt: '2026-12-03T10:15:00Z', reviewee: { id: 5, name: 'Me Myself' } }),
	makeMyAssignment(2, { reviewType: 'manager', reviewee: { id: 11, name: 'Omar Haddad' } }),
	makeMyAssignment(3, { reviewType: 'peer', status: 'draft', overdue: true, reviewee: { id: 12, name: 'Dana Cohen' } }),
	makeMyAssignment(4, { reviewType: 'peer', reviewee: { id: 13, name: 'Noor Ali' } }),
];

function setup(route = '/my-reviews') {
	return { user: userEvent.setup(), ...renderWithProviders(<MyReviewsPage />, route) };
}

describe('MyReviewsPage', () => {
	beforeEach(() => {
		vi.mocked(myWorkApi.assignments).mockReset();
		vi.mocked(myWorkApi.assignments).mockResolvedValue(makeMyAssignments(items));
	});

	it('shows a loading message first', () => {
		vi.mocked(myWorkApi.assignments).mockReturnValue(new Promise(() => {}));
		setup();
		expect(screen.getByText('Loading your reviews…')).toBeInTheDocument();
	});

	it('says that no cycle is open, as a normal state', async () => {
		vi.mocked(myWorkApi.assignments).mockRejectedValue(new ApiError(404, 'NO_OPEN_CYCLE', 'No open cycle.'));
		setup();
		expect(await screen.findByRole('heading', { name: 'No review cycle is open' })).toBeInTheDocument();
	});

	it('shows an error with a way to try again', async () => {
		vi.mocked(myWorkApi.assignments).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
		const { user } = setup();
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByRole('heading', { name: 'Peer reviews' })).toBeInTheDocument();
	});

	it('shows the cycle and the reviews in groups, in the order of the server', async () => {
		setup();
		expect(await screen.findByText(/Annual 2026 · ends 31 Dec 2026/)).toBeInTheDocument();
		expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
			'Your self review',
			'Reviews of your team',
			'Peer reviews',
		]);
		const peers = screen.getByRole('region', { name: 'Peer reviews' });
		expect(within(peers).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
			expect.stringContaining('Dana Cohen'),
			expect.stringContaining('Noor Ali'),
		]);
		expect(within(peers).getByText('Overdue')).toBeInTheDocument();
		expect(within(peers).getByText('0 of 2 submitted')).toBeInTheDocument();
	});

	it('calls the own review "Yourself" and links each row with the right action', async () => {
		setup();
		const self = await screen.findByRole('link', { name: 'View review of yourself' });
		expect(self).toHaveAttribute('href', '/reviews/1');
		expect(screen.getByRole('link', { name: 'Continue review of Dana Cohen' })).toHaveAttribute('href', '/reviews/3');
		expect(screen.getByRole('link', { name: 'Start review of Noor Ali' })).toHaveAttribute('href', '/reviews/4');
	});

	it('offers to continue with the first draft', async () => {
		setup();
		expect(await screen.findByRole('link', { name: 'Continue with next review' })).toHaveAttribute('href', '/reviews/3');
	});

	it('shows counts that act as status filters, kept in the address', async () => {
		const { user } = setup();
		const todo = await screen.findByRole('button', { name: /To do/ });
		expect(todo).toHaveTextContent('3');
		await user.click(todo);

		expect(screen.getByTestId('location')).toHaveTextContent('/my-reviews?status=todo');
		expect(todo).toHaveAttribute('aria-pressed', 'true');
		expect(screen.queryByText('Yourself')).not.toBeInTheDocument();
		expect(screen.getByText('Showing 3 of 4 reviews')).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: /All/ }));
		expect(screen.getByTestId('location')).toHaveTextContent(/^\/my-reviews$/);
	});

	it('reads the filters from the address', async () => {
		setup('/my-reviews?type=peer&status=overdue');
		expect(await screen.findByText('Dana Cohen')).toBeInTheDocument();
		expect(screen.queryByText('Noor Ali')).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Overdue/ })).toHaveAttribute('aria-pressed', 'true');
	});

	it('filters by type and shows a way back when nothing matches', async () => {
		const { user } = setup();
		await user.selectOptions(await screen.findByLabelText('Type'), 'manager');
		expect(screen.getByTestId('location')).toHaveTextContent('type=manager');
		await user.click(screen.getByRole('button', { name: /Submitted/ }));
		expect(await screen.findByText('No reviews match your filters.')).toBeInTheDocument();

		const clear = screen.getAllByRole('button', { name: 'Clear filters' });
		await user.click(clear[clear.length - 1]);
		expect(screen.getByTestId('location')).toHaveTextContent(/^\/my-reviews$/);
		expect(screen.getByText('Omar Haddad')).toBeInTheDocument();
	});

	it('shows no search and no type filter when they cannot help', async () => {
		vi.mocked(myWorkApi.assignments).mockResolvedValue(makeMyAssignments([items[2], items[3]]));
		setup();
		await screen.findByText('Dana Cohen');
		expect(screen.queryByLabelText('Type')).not.toBeInTheDocument();
		expect(screen.queryByPlaceholderText('Search by name')).not.toBeInTheDocument();
	});

	it('searches by name when there are many reviews', async () => {
		const many = Array.from({ length: 9 }, (_, i) =>
			makeMyAssignment(i + 1, { reviewee: { id: 100 + i, name: i === 4 ? 'Layla Nasser' : `Person ${i}` } }),
		);
		vi.mocked(myWorkApi.assignments).mockResolvedValue(makeMyAssignments(many));
		const { user } = setup();
		await user.type(await screen.findByPlaceholderText('Search by name'), 'layla');
		expect(screen.getByText('Layla Nasser')).toBeInTheDocument();
		expect(screen.queryByText('Person 0')).not.toBeInTheDocument();
		expect(screen.getByTestId('location')).toHaveTextContent('q=layla');
	});

	it('says when everything is submitted, and offers no next review', async () => {
		vi.mocked(myWorkApi.assignments).mockResolvedValue(
			makeMyAssignments([makeMyAssignment(1, { status: 'submitted', submittedAt: '2026-12-03T10:15:00Z' })]),
		);
		setup();
		expect(await screen.findByText('All your reviews are submitted.')).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Continue with next review' })).not.toBeInTheDocument();
	});

	it('says when there is nothing to write', async () => {
		vi.mocked(myWorkApi.assignments).mockResolvedValue(makeMyAssignments([]));
		setup();
		expect(await screen.findByText('You have no reviews to write in this cycle.')).toBeInTheDocument();
	});
});
