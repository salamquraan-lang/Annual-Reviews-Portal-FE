import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditApi } from '../api/audit';
import { ApiError } from '../api/client';
import { makeEntry } from '../test/auditFixtures';
import { pageOf } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { RecordHistoryPage } from './RecordHistoryPage';

vi.mock('../api/audit');

const auth = vi.hoisted(() => ({ user: { id: 2, name: 'Ada Admin', role: 'admin' } }));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: auth.user, login: vi.fn(), logout: vi.fn() }),
}));

const history = [
	makeEntry(1, { table: 'cycle_participants', recordKey: '5:9', action: 'add', oldValues: null, newValues: { departmentId: 3, managerId: 2 }, createdAt: '2026-12-01T08:00:00Z' }),
	makeEntry(2, { table: 'cycle_participants', recordKey: '5:9', action: 'add_peer', oldValues: null, newValues: { peerId: 14 }, createdAt: '2026-12-02T08:00:00Z' }),
];

function setup(route = '/audit-log/cycle_participants/5%3A9') {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/audit-log/:table/:recordKey" element={<RecordHistoryPage />} />
			</Routes>,
			route,
		),
	};
}

describe('RecordHistoryPage', () => {
	beforeEach(() => {
		auth.user = { id: 2, name: 'Ada Admin', role: 'admin' };
		vi.mocked(auditApi.history).mockReset();
		vi.mocked(auditApi.history).mockResolvedValue(pageOf(history));
	});

	it('asks for the history of one record and names it', async () => {
		setup();
		expect(await screen.findByRole('heading', { name: 'History of Cycle 5, person 9' })).toBeInTheDocument();
		expect(auditApi.history).toHaveBeenCalledWith('cycle_participants', '5:9', { page: 1, pageSize: 20 });
		expect(screen.getByRole('link', { name: '← Audit log' })).toHaveAttribute('href', '/audit-log');
	});

	it('lists the changes in the order the server sends, oldest first', async () => {
		setup();
		const list = await screen.findByRole('list', { name: 'Changes, oldest first' });
		const titles = within(list).getAllByText(/Added a/).map((el) => el.textContent);
		expect(titles).toEqual(['Added a participant', 'Added a peer']);
	});

	it('does not repeat the record or its history link on each row', async () => {
		setup();
		await screen.findByRole('list', { name: 'Changes, oldest first' });
		expect(screen.queryByRole('link', { name: /^History of/ })).not.toBeInTheDocument();
		expect(screen.queryByText('Cycle 5, person 9', { selector: 'span' })).not.toBeInTheDocument();
	});

	it('links to the record itself', async () => {
		setup();
		expect(await screen.findByRole('link', { name: 'Open the record' })).toHaveAttribute('href', '/cycles/5/participants/9');
	});

	it('does not link to a record that was deleted', async () => {
		vi.mocked(auditApi.history).mockResolvedValue(
			pageOf([makeEntry(1, { action: 'create', recordKey: '6', oldValues: null, newValues: { name: 'A' } }), makeEntry(2, { action: 'delete', recordKey: '6', oldValues: { name: 'A' }, newValues: null })]),
		);
		setup('/audit-log/cycles/6');
		await screen.findByRole('list', { name: 'Changes, oldest first' });
		expect(screen.queryByRole('link', { name: 'Open the record' })).not.toBeInTheDocument();
	});

	it('opens the details, without a second history link', async () => {
		const { user } = setup();
		await user.click((await screen.findAllByRole('button', { name: /^Details of/ }))[1]);
		const dialog = screen.getByRole('dialog');
		expect(within(dialog).getByText('Peer')).toBeInTheDocument();
		expect(within(dialog).getByText('#14')).toBeInTheDocument();
		expect(within(dialog).getByRole('link', { name: 'Everything from this change' })).toBeInTheDocument();
		expect(within(dialog).queryByRole('link', { name: 'History of this record' })).not.toBeInTheDocument();
	});

	it('says when nothing was logged for the record', async () => {
		vi.mocked(auditApi.history).mockResolvedValue(pageOf([]));
		setup();
		expect(await screen.findByText('Nothing has been logged for this record.')).toBeInTheDocument();
	});

	it('reads the page from the address', async () => {
		setup('/audit-log/cycle_participants/5%3A9?page=2');
		await screen.findByRole('heading', { name: 'History of Cycle 5, person 9' });
		expect(auditApi.history).toHaveBeenCalledWith('cycle_participants', '5:9', { page: 2, pageSize: 20 });
	});

	it.each([
		['/audit-log/invoices/5', 'a table that does not exist'],
		['/audit-log/cycles/abc', 'a record key in a wrong shape'],
		['/audit-log/cycles/0', 'a record key of zero'],
	])('says "not available" for %s (%s) and asks nothing', async (route) => {
		setup(route);
		expect(await screen.findByRole('heading', { name: 'History not available' })).toBeInTheDocument();
		expect(auditApi.history).not.toHaveBeenCalled();
	});

	it('does not offer a super admin the history of a cycle (L7)', async () => {
		auth.user = { id: 1, name: 'Root', role: 'super_admin' };
		setup('/audit-log/cycles/5');
		expect(await screen.findByRole('heading', { name: 'History not available' })).toBeInTheDocument();
		expect(auditApi.history).not.toHaveBeenCalled();
	});

	it('shows an error with a way to try again', async () => {
		vi.mocked(auditApi.history).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
		const { user } = setup();
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByRole('list', { name: 'Changes, oldest first' })).toBeInTheDocument();
	});
});
