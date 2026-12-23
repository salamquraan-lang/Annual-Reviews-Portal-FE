import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditApi } from '../api/audit';
import { ApiError } from '../api/client';
import { CHANGE_ID, makeEntry } from '../test/auditFixtures';
import { pageOf } from '../test/peopleFixtures';
import { renderWithProviders } from '../test/render';
import { AuditLogPage } from './AuditLogPage';

vi.mock('../api/audit');

const auth = vi.hoisted(() => ({ user: { id: 2, name: 'Ada Admin', role: 'admin' } }));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: auth.user, login: vi.fn(), logout: vi.fn() }),
}));

const entries = [
	makeEntry(3),
	makeEntry(2, {
		table: 'cycle_participants',
		recordKey: '5:9',
		action: 'remove_peer',
		oldValues: null,
		newValues: { peerId: 14, assignmentId: 103, status: 'pending' },
		actor: { id: 4, name: 'Noor Ali' },
	}),
	makeEntry(1, { table: 'cycles', recordKey: '6', action: 'delete', oldValues: { name: 'Old cycle', status: 'draft' }, newValues: null }),
];

function setup(route = '/audit-log') {
	return { user: userEvent.setup(), ...renderWithProviders(<AuditLogPage />, route) };
}

function lastParams() {
	const calls = vi.mocked(auditApi.list).mock.calls;
	return calls[calls.length - 1][0];
}

describe('AuditLogPage', () => {
	beforeEach(() => {
		auth.user = { id: 2, name: 'Ada Admin', role: 'admin' };
		vi.mocked(auditApi.list).mockReset();
		vi.mocked(auditApi.list).mockResolvedValue(pageOf(entries));
	});

	it('asks for the newest changes, 20 at a time, and says how to read the times', async () => {
		setup();
		expect(await screen.findByRole('list', { name: 'Changes, newest first' })).toBeInTheDocument();
		expect(lastParams()).toEqual({
			table: undefined,
			action: undefined,
			recordKey: undefined,
			actorId: undefined,
			changeId: undefined,
			from: undefined,
			to: undefined,
			page: 1,
			pageSize: 20,
		});
		expect(screen.getByText(/Times are shown in your time zone/)).toBeInTheDocument();
		expect(screen.getByText('3 changes')).toBeInTheDocument();
	});

	it('shows what happened in words: title, who, record, the change, the reason (U18)', async () => {
		setup();
		const rows = within(await screen.findByRole('list', { name: 'Changes, newest first' })).getAllByRole('listitem', { name: '' });
		const first = rows[0];
		expect(within(first).getByText('Reopened the cycle')).toBeInTheDocument();
		expect(within(first).getByRole('link', { name: 'Show the changes made by Ada Admin' })).toHaveAttribute('href', '/audit-log?actorId=2');
		expect(within(first).getByRole('link', { name: 'Cycle #5' })).toHaveAttribute('href', '/cycles/5');
		expect(within(first).getByText('Status: Closed → Open')).toBeInTheDocument();
		expect(within(first).getByText('Late peer reviews.')).toBeInTheDocument();
	});

	it('puts UTC in the tooltip of each time (U27)', async () => {
		setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		const time = document.querySelector('time') as HTMLTimeElement;
		expect(time).toHaveAttribute('datetime', '2026-12-03T08:30:00Z');
		expect(time).toHaveAttribute('title', 'UTC 2026-12-03 08:30');
	});

	it('links a participant row to the person, and a deleted record to nothing', async () => {
		setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		expect(screen.getByRole('link', { name: 'Cycle 5, person 9' })).toHaveAttribute('href', '/cycles/5/participants/9');
		expect(screen.queryByRole('link', { name: 'Cycle #6' })).not.toBeInTheDocument();
		expect(screen.getByText('Cycle #6')).toBeInTheDocument();
	});

	it('links every row to the history of its record', async () => {
		setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		expect(screen.getByRole('link', { name: 'History of Cycle 5, person 9' })).toHaveAttribute(
			'href',
			'/audit-log/cycle_participants/5%3A9',
		);
		expect(screen.getByRole('link', { name: 'History of Cycle #6' })).toHaveAttribute('href', '/audit-log/cycles/6');
	});

	it('shows an id as a number with a hash, never bare', async () => {
		setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		expect(screen.getByText('Peer: #14')).toBeInTheDocument();
		expect(screen.getByText('Review: #103')).toBeInTheDocument();
	});

	it('writes the table to the address and goes back to page 1', async () => {
		const { user } = setup('/audit-log?page=3');
		await screen.findByRole('list', { name: 'Changes, newest first' });
		await user.selectOptions(screen.getByLabelText('Table'), 'Cycles');
		expect(screen.getByTestId('location')).toHaveTextContent('/audit-log?table=cycles');
		expect(screen.getByTestId('location')).not.toHaveTextContent('page=');
		await waitFor(() => expect(lastParams()).toMatchObject({ table: 'cycles', page: 1 }));
	});

	it('offers only the actions of the chosen table, and drops an action that no longer fits', async () => {
		const { user } = setup('/audit-log?table=cycles&action=reopen');
		await screen.findByRole('list', { name: 'Changes, newest first' });
		const action = screen.getByLabelText('Action');
		expect(within(action).getByRole('option', { name: 'Reopened' })).toBeInTheDocument();
		expect(within(action).queryByRole('option', { name: 'Submitted' })).not.toBeInTheDocument();
		await user.selectOptions(screen.getByLabelText('Table'), 'Reviews');
		expect(screen.getByTestId('location')).toHaveTextContent('/audit-log?table=assignments');
		expect(screen.getByTestId('location')).not.toHaveTextContent('action=');
	});

	it('keeps an action that the new table also allows', async () => {
		const { user } = setup('/audit-log?table=cycles&action=create');
		await screen.findByRole('list', { name: 'Changes, newest first' });
		await user.selectOptions(screen.getByLabelText('Table'), 'Criteria');
		expect(screen.getByTestId('location')).toHaveTextContent('table=criteria');
		expect(screen.getByTestId('location')).toHaveTextContent('action=create');
	});

	it('lets a super admin choose only users and departments (L7)', async () => {
		auth.user = { id: 1, name: 'Root', role: 'super_admin' };
		setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		const table = screen.getByLabelText('Table');
		expect(within(table).getAllByRole('option').map((o) => o.textContent)).toEqual(['All tables', 'Users', 'Departments']);
		expect(screen.getByText(/You can read the changes to users and departments/)).toBeInTheDocument();
	});

	it('ignores a table in the address that a super admin may not read', async () => {
		auth.user = { id: 1, name: 'Root', role: 'super_admin' };
		setup('/audit-log?table=cycles');
		await screen.findByRole('list', { name: 'Changes, newest first' });
		expect(lastParams()).toMatchObject({ table: undefined });
	});

	it('disables the record box until a table is chosen', async () => {
		const { user } = setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		expect(screen.getByLabelText('Record')).toBeDisabled();
		await user.selectOptions(screen.getByLabelText('Table'), 'Participants');
		expect(screen.getByLabelText('Record')).toBeEnabled();
	});

	it('sends one request for the record, after the typing stops', async () => {
		const { user } = setup('/audit-log?table=cycle_participants');
		await screen.findByRole('list', { name: 'Changes, newest first' });
		vi.mocked(auditApi.list).mockClear();
		await user.type(screen.getByLabelText('Record'), '5:9');
		await waitFor(() => expect(lastParams()).toMatchObject({ table: 'cycle_participants', recordKey: '5:9' }));
		expect(vi.mocked(auditApi.list).mock.calls.filter(([p]) => p?.recordKey !== undefined)).toHaveLength(1);
		expect(screen.getByTestId('location')).toHaveTextContent('recordKey=5%3A9');
	});

	it('shows an error for a record in a wrong shape, and sends nothing', async () => {
		setup('/audit-log?table=cycles&recordKey=abc');
		expect(await screen.findByText('Use a number like 5, or two numbers like 5:9.')).toBeInTheDocument();
		expect(screen.getByText('Fix the filter above to see the changes.')).toBeInTheDocument();
		expect(auditApi.list).not.toHaveBeenCalled();
	});

	it('shows an error for a record with no table, and the box can still be cleared', async () => {
		setup('/audit-log?recordKey=5');
		expect(await screen.findByText(/Choose a table first/)).toBeInTheDocument();
		expect(screen.getByLabelText('Record')).toBeEnabled();
		expect(auditApi.list).not.toHaveBeenCalled();
	});

	it('writes a date to the address and sends it', async () => {
		setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
		expect(screen.getByTestId('location')).toHaveTextContent('from=2026-12-01');
		await waitFor(() => expect(lastParams()).toMatchObject({ from: '2026-12-01' }));
	});

	it('shows an error when From is after To, and sends nothing', async () => {
		setup('/audit-log?from=2026-12-31&to=2026-12-01');
		expect(await screen.findByText(/"From" is after "To"/)).toBeInTheDocument();
		expect(auditApi.list).not.toHaveBeenCalled();
	});

	it('shows a person filter as a chip with the name once a row has it, and removes it (U23)', async () => {
		const { user } = setup('/audit-log?actorId=4');
		expect(await screen.findByText('By Noor Ali')).toBeInTheDocument();
		expect(lastParams()).toMatchObject({ actorId: 4 });
		await user.click(screen.getByRole('button', { name: 'Remove filter: By Noor Ali' }));
		expect(screen.getByTestId('location')).not.toHaveTextContent('actorId');
	});

	it('names an unknown person by number', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(pageOf([]));
		setup('/audit-log?actorId=77');
		expect(await screen.findByText('By person #77')).toBeInTheDocument();
	});

	it('shows a change filter as a short chip', async () => {
		const { user } = setup(`/audit-log?changeId=${CHANGE_ID}`);
		expect(await screen.findByText('Change 3f0c…9087')).toBeInTheDocument();
		expect(lastParams()).toMatchObject({ changeId: CHANGE_ID });
		await user.click(screen.getByRole('button', { name: 'Remove filter: Change 3f0c…9087' }));
		expect(screen.getByTestId('location')).not.toHaveTextContent('changeId');
	});

	it('says what to do when no change matches', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(pageOf([]));
		const { user } = setup('/audit-log?table=cycles');
		expect(await screen.findByText('No change matches your filters.')).toBeInTheDocument();
		await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
		expect(screen.getByTestId('location')).toHaveTextContent(/^\/audit-log$/);
	});

	it('says that nothing is logged yet', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(pageOf([]));
		setup();
		expect(await screen.findByText('Nothing has been logged yet.')).toBeInTheDocument();
	});

	it('offers a way out of a page past the end (U26)', async () => {
		vi.mocked(auditApi.list).mockImplementation(async (params) => (params?.page === 2 ? pageOf([], 20, 2) : pageOf(entries, 20, 1)));
		const { user } = setup('/audit-log?page=2');
		expect(await screen.findByText('This page is empty. The list is shorter now.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Go to page 1' }));
		expect(await screen.findByRole('list', { name: 'Changes, newest first' })).toBeInTheDocument();
	});

	it('opens the details with before and after, the reason and the links', async () => {
		const { user } = setup();
		await screen.findByRole('list', { name: 'Changes, newest first' });
		await user.click(screen.getAllByRole('button', { name: /^Details of reopened the cycle/ })[0]);
		const dialog = screen.getByRole('dialog');
		expect(within(dialog).getByRole('heading', { name: 'Reopened the cycle' })).toBeInTheDocument();
		const row = within(dialog).getByRole('row', { name: /Status/ });
		expect(within(row).getByText('Closed')).toBeInTheDocument();
		expect(within(row).getByText('Open')).toBeInTheDocument();
		expect(within(dialog).getByText('Late peer reviews.')).toBeInTheDocument();
		expect(within(dialog).getByText(CHANGE_ID)).toBeInTheDocument();
		expect(within(dialog).getByRole('link', { name: 'Everything from this change' })).toHaveAttribute(
			'href',
			`/audit-log?changeId=${CHANGE_ID}`,
		);
		expect(within(dialog).getByRole('link', { name: 'History of this record' })).toHaveAttribute('href', '/audit-log/cycles/5');
	});

	it('shows before as a dash for a create and after as a dash for a delete', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(
			pageOf([makeEntry(7, { action: 'delete', recordKey: '6', oldValues: { name: 'Old cycle' }, newValues: null })]),
		);
		const { user } = setup();
		await user.click(await screen.findByRole('button', { name: /^Details of deleted the cycle/ }));
		const row = within(screen.getByRole('dialog')).getByRole('row', { name: /Name/ });
		expect(within(row).getByText('Old cycle')).toBeInTheDocument();
		expect(within(row).getByText('—')).toBeInTheDocument();
	});

	it('says so when a change stored no values', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(pageOf([makeEntry(7, { action: 'close', oldValues: null, newValues: null })]));
		const { user } = setup();
		await user.click(await screen.findByRole('button', { name: /^Details of closed the cycle/ }));
		expect(within(screen.getByRole('dialog')).getByText('This change stored no field values.')).toBeInTheDocument();
	});

	it('renders a table and an action it does not know, instead of failing (U29)', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(
			pageOf([makeEntry(8, { table: 'invoices', recordKey: '3', action: 'export_all', oldValues: null, newValues: { totalAmount: 5 } })]),
		);
		setup();
		expect(await screen.findByText('Export all (invoices)')).toBeInTheDocument();
		expect(screen.getByText('Invoices #3')).toBeInTheDocument();
		expect(screen.getByText('Total amount: 5')).toBeInTheDocument();
	});

	it('shows what people typed as text, never as markup (U28)', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(
			pageOf([makeEntry(9, { newValues: { name: '<b id="bold">Bold</b>', reason: '<img src=x onerror=alert(1)>' }, oldValues: null })]),
		);
		setup();
		expect(await screen.findByText('Name: <b id="bold">Bold</b>')).toBeInTheDocument();
		expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
		expect(document.getElementById('bold')).toBeNull();
		expect(document.querySelector('img')).toBeNull();
	});

	it('cuts a long list of fields in the row and keeps all of them in the details', async () => {
		vi.mocked(auditApi.list).mockResolvedValue(
			pageOf([makeEntry(10, { action: 'create', oldValues: null, newValues: { name: 'A', type: 'annual', year: 2026, startDate: '2026-01-01', endDate: '2026-12-31' } })]),
		);
		const { user } = setup();
		expect(await screen.findByText('and 2 more in the details')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: /^Details of created the cycle/ }));
		expect(within(screen.getByRole('dialog')).getAllByRole('row')).toHaveLength(6);
	});

	it('shows an error with a way to try again', async () => {
		vi.mocked(auditApi.list).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
		const { user } = setup();
		expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));
		expect(await screen.findByRole('list', { name: 'Changes, newest first' })).toBeInTheDocument();
	});
});
