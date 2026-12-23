import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { departmentsApi } from '../api/departments';
import { usersApi, type UserDetail, type UserFilters, type UserListItem } from '../api/users';
import { makeDepartmentNode } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import type { Role } from '../types/auth';
import { UsersPage } from './UsersPage';

vi.mock('../api/users');
vi.mock('../api/departments');

const auth = vi.hoisted(() => ({ role: 'super_admin' as Role }));

vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ user: { id: 1, role: auth.role } }),
}));

const engineering = { id: 10, name: 'Engineering' };

function person(id: number, name: string, role: Role, manager: { id: number; name: string } | null = null): UserListItem {
	return {
		id,
		name,
		email: `${name.split(' ')[0].toLowerCase()}@example.test`,
		role,
		department: engineering,
		manager,
		isActive: true,
	};
}

const sam = person(1, 'Sam Super', 'super_admin');
const max = person(2, 'Max Manager', 'manager');
const ann = person(3, 'Ann Lee', 'employee', { id: 2, name: 'Max Manager' });
const everyone = [ann, max, sam];

function detail(user: UserListItem, activeReportCount = 0): UserDetail {
	return { ...user, emailVerified: true, mustChangePassword: false, activeReportCount };
}

function list(filters: UserFilters = {}) {
	const items = everyone.filter((u) => !filters.role || u.role === filters.role);
	return Promise.resolve({ items, page: 1, pageSize: 20, total: items.length });
}

// The shared Modal has no accessible name, so a dialog is found by its title.
async function dialogTitled(title: string) {
	return (await screen.findByRole('heading', { name: title })).closest('dialog') as HTMLElement;
}

async function openEdit(name: string) {
	renderWithProviders(<UsersPage />);
	await screen.findByText('3 users');
	const row = screen.getAllByRole('row').find((r) => r.querySelector('td')?.textContent === name) as HTMLElement;
	await userEvent.click(within(row).getByRole('button', { name: 'Edit' }));
	return dialogTitled(`Edit ${name}`);
}

describe('UsersPage', () => {
	beforeEach(() => {
		auth.role = 'super_admin';
		vi.mocked(usersApi.list).mockReset().mockImplementation(list);
		vi.mocked(usersApi.get).mockReset().mockImplementation((id) =>
			Promise.resolve(detail(everyone.find((u) => u.id === id) as UserListItem, id === 2 ? 1 : 0)),
		);
		for (const call of [usersApi.update, usersApi.changeRole, usersApi.changeManager] as const) {
			vi.mocked(call).mockReset().mockResolvedValue(detail(ann));
		}
		vi.mocked(usersApi.moveReports).mockReset().mockResolvedValue({ movedCount: 1 });
		vi.mocked(usersApi.importCsv).mockReset();
		vi.mocked(departmentsApi.tree).mockResolvedValue([makeDepartmentNode(10, 'Engineering')]);
	});

	it('lets the super admin add, import and edit users', async () => {
		renderWithProviders(<UsersPage />);
		expect(await screen.findByText('3 users')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Add user' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Import CSV' })).toBeInTheDocument();
		expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(3);
	});

	it('lets an admin only read', async () => {
		auth.role = 'admin';
		renderWithProviders(<UsersPage />);
		expect(await screen.findByText('3 users')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Add user' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Import CSV' })).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
	});

	it('sorts the list by a column header', async () => {
		renderWithProviders(<UsersPage />);
		await screen.findByText('3 users');
		const user = userEvent.setup();

		await user.click(screen.getByRole('button', { name: 'Department' }));
		await waitFor(() =>
			expect(usersApi.list).toHaveBeenLastCalledWith(
				expect.objectContaining({ sortBy: 'department', sortDir: 'asc', page: 1 }),
			),
		);
		await user.click(screen.getByRole('button', { name: 'Department' }));
		await waitFor(() =>
			expect(usersApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ sortBy: 'department', sortDir: 'desc' })),
		);
		expect(screen.getByRole('columnheader', { name: 'Department' })).toHaveAttribute('aria-sort', 'descending');
		// The manager column is not sortable.
		expect(screen.queryByRole('button', { name: 'Manager' })).not.toBeInTheDocument();
	});

	it('changes only the role when only the role changed', async () => {
		const dialog = await openEdit('Ann Lee');
		await userEvent.selectOptions(within(dialog).getByLabelText('Role'), 'admin');
		expect(within(dialog).getByText(/signed out everywhere/)).toBeInTheDocument();
		await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(usersApi.changeRole).toHaveBeenCalledWith(3, 'admin'));
		expect(usersApi.update).not.toHaveBeenCalled();
		expect(usersApi.changeManager).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
	});

	it('sends the details first, then the manager', async () => {
		const dialog = await openEdit('Ann Lee');
		const name = within(dialog).getByLabelText('Name');
		await userEvent.clear(name);
		await userEvent.type(name, 'Ann Lee-Fox');
		const manager = within(dialog).getByLabelText('Manager');
		await waitFor(() => expect(within(manager).getByRole('option', { name: 'Sam Super (Super admin (IT))' })).toBeInTheDocument());
		await userEvent.selectOptions(manager, '1');
		await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(usersApi.changeManager).toHaveBeenCalledWith(3, 1));
		expect(usersApi.update).toHaveBeenCalledWith(3, { name: 'Ann Lee-Fox' });
		expect(vi.mocked(usersApi.update).mock.invocationCallOrder[0]).toBeLessThan(
			vi.mocked(usersApi.changeManager).mock.invocationCallOrder[0],
		);
		expect(usersApi.changeRole).not.toHaveBeenCalled();
	});

	it('shows a refused role change next to the role', async () => {
		vi.mocked(usersApi.changeRole).mockRejectedValue(
			new ApiError(409, 'USER_HAS_ACTIVE_REPORTS', 'This user manages active people.'),
		);
		const dialog = await openEdit('Max Manager');
		await userEvent.selectOptions(within(dialog).getByLabelText('Role'), 'employee');
		await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

		expect(await within(dialog).findByText('This user manages active people.')).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Edit Max Manager' })).toBeInTheDocument();
	});

	it('moves the direct reports of a manager', async () => {
		const dialog = await openEdit('Max Manager');
		expect(within(dialog).getByText(/manages 1 active person/)).toBeInTheDocument();
		const target = within(dialog).getByLabelText('Move reports to');
		await waitFor(() => expect(within(target).getByRole('option', { name: 'Sam Super (Super admin (IT))' })).toBeInTheDocument());
		await userEvent.selectOptions(target, '1');
		await userEvent.click(within(dialog).getByRole('button', { name: 'Move reports' }));

		await waitFor(() => expect(usersApi.moveReports).toHaveBeenCalledWith(2, 1));
		expect(await within(dialog).findByText('1 person was moved.')).toBeInTheDocument();
	});

	it('lists every problem of an imported file', async () => {
		vi.mocked(usersApi.importCsv).mockRejectedValue(
			new ApiError(400, 'IMPORT_INVALID', 'The file has problems. No user was created.', [
				{ row: 2, field: 'email', message: 'Another user already has this email.' },
			] as never),
		);
		renderWithProviders(<UsersPage />);
		await userEvent.click(await screen.findByRole('button', { name: 'Import CSV' }));
		const dialog = await dialogTitled('Import users');
		await userEvent.click(within(dialog).getByRole('button', { name: 'Import' }));

		expect(await within(dialog).findByText('The file has problems. No user was created.')).toBeInTheDocument();
		const problem = within(dialog).getByText('Another user already has this email.').closest('tr') as HTMLElement;
		expect(within(problem).getByText('2')).toBeInTheDocument();
		expect(within(problem).getByText('email')).toBeInTheDocument();
	});

	it('shows the temporary passwords of imported users once', async () => {
		vi.mocked(usersApi.importCsv).mockResolvedValue({
			createdCount: 1,
			users: [{ id: 9, name: 'Zoe Lead', email: 'zoe@example.test', temporaryPassword: 'Temp-Pass-123' }],
		});
		renderWithProviders(<UsersPage />);
		await userEvent.click(await screen.findByRole('button', { name: 'Import CSV' }));
		const dialog = await dialogTitled('Import users');
		await userEvent.click(within(dialog).getByRole('button', { name: 'Import' }));

		const done = await dialogTitled('1 user added');
		expect(within(done).getByText('Temp-Pass-123')).toBeInTheDocument();
		expect(within(done).getByText('zoe@example.test')).toBeInTheDocument();
	});
});
