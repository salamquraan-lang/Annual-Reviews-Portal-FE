import { useState, type ChangeEvent, type FormEvent } from 'react';
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import {
	usersApi,
	type ImportedUser,
	type ImportProblem,
	type NewUser,
	type UserDetail,
	type UserListItem,
	type UserSortField,
	type UserUpdate,
} from '../api/users';
import { useAuth } from '../auth/AuthContext';
import { EMAIL_PATTERN } from '../auth/passwordRules';
import { DepartmentSelect } from '../components/DepartmentSelect';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { SortableHeader } from '../components/SortableHeader';
import { useSort } from '../hooks/useSort';
import { ROLE_LABELS, type Role } from '../types/auth';

const PAGE_SIZE = 20;
const ROLES = Object.keys(ROLE_LABELS) as Role[];
// U9: the roles that can be someone's manager.
const MANAGER_ROLES: Role[] = ['manager', 'admin', 'super_admin'];
const IMPORT_HEADER = 'name,email,role,departmentId,managerEmail';

function errorText(err: unknown): string {
	return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}

function fieldErrorsOf(err: unknown): Record<string, string> {
	if (err instanceof ApiError && err.fieldErrors.length) {
		return Object.fromEntries(err.fieldErrors.map((f) => [f.field || 'form', f.message]));
	}
	return { form: errorText(err) };
}

function CopyButton({ text }: { text: string }) {
	const [copied, setCopied] = useState(false);
	return (
		<button type="button" className="button" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>
			{copied ? 'Copied' : 'Copy'}
		</button>
	);
}

// A temporary password is shown once, so the super admin can pass it on. The user must change it at login.
function TemporaryPasswordNotice({ name, password, onClose }: { name: string; password: string; onClose: () => void }) {
	return (
		<Modal title="Temporary password" onClose={onClose}>
			<p>
				Give this password to <strong>{name}</strong>. It is shown only now. They must choose their own password
				when they log in.
			</p>
			<p className="temp-password">
				<code>{password}</code>
				<CopyButton text={password} />
			</p>
			<button type="button" className="button button--primary" onClick={onClose}>
				Done
			</button>
		</Modal>
	);
}

// Active people who can manage others (U9), for a manager dropdown. The demo stays well under 100 per role.
function useManagerOptions(excludeId?: number) {
	const results = useQueries({
		queries: MANAGER_ROLES.map((role) => ({
			queryKey: ['users', 'managers', role],
			queryFn: () => usersApi.list({ role, isActive: true, pageSize: 100 }),
		})),
	});
	const options = results
		.flatMap((r) => r.data?.items ?? [])
		.filter((u) => u.id !== excludeId)
		.sort((a, b) => a.name.localeCompare(b.name));
	return { options, isPending: results.some((r) => r.isPending) };
}

function ManagerSelect({
	value,
	onChange,
	excludeId,
	allowNone = true,
	label = 'Manager',
}: {
	value: number | null;
	onChange: (id: number | null) => void;
	excludeId?: number;
	allowNone?: boolean;
	label?: string;
}) {
	const { options, isPending } = useManagerOptions(excludeId);
	return (
		<select
			aria-label={label}
			value={value ?? ''}
			disabled={isPending}
			onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
		>
			<option value="">{allowNone ? 'No manager' : 'Choose a manager'}</option>
			{options.map((u) => (
				<option key={u.id} value={u.id}>
					{u.name} ({ROLE_LABELS[u.role]})
				</option>
			))}
		</select>
	);
}

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: (name: string, pw: string) => void }) {
	const [form, setForm] = useState<{
		name: string;
		email: string;
		role: Role;
		departmentId: number | null;
		managerId: number | null;
	}>({ name: '', email: '', role: 'employee', departmentId: null, managerId: null });
	const [errors, setErrors] = useState<Record<string, string>>({});
	const create = useMutation({ mutationFn: (data: NewUser) => usersApi.create(data) });

	async function onSubmit(event: FormEvent) {
		event.preventDefault();
		const e: Record<string, string> = {};
		if (form.name.trim().length < 2) e.name = 'Name must be at least 2 characters.';
		if (!EMAIL_PATTERN.test(form.email.trim())) e.email = 'Enter a valid email address.';
		if (form.departmentId === null) e.departmentId = 'Choose a department.';
		setErrors(e);
		if (Object.keys(e).length || form.departmentId === null) return;
		try {
			const res = await create.mutateAsync({
				name: form.name.trim(),
				email: form.email.trim(),
				role: form.role,
				departmentId: form.departmentId,
				managerId: form.managerId,
			});
			onCreated(res.user.name, res.temporaryPassword);
		} catch (err) {
			setErrors(fieldErrorsOf(err));
		}
	}

	const fieldError = (name: string) => (errors[name] ? <p className="field__error">{errors[name]}</p> : null);

	return (
		<Modal title="Add user" onClose={onClose}>
			<form className="form" onSubmit={onSubmit} noValidate>
				{errors.form ? <p className="state-message state-message--error">{errors.form}</p> : null}
				<label className="field">
					Name
					<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
					{fieldError('name')}
				</label>
				<label className="field">
					Email
					<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
					{fieldError('email')}
				</label>
				<label className="field">
					Role
					<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
						{ROLES.map((r) => (
							<option key={r} value={r}>
								{ROLE_LABELS[r]}
							</option>
						))}
					</select>
				</label>
				<div className="field">
					<span>Department</span>
					<DepartmentSelect
						value={form.departmentId}
						placeholder="Choose a department"
						onChange={(id) => setForm({ ...form, departmentId: id })}
					/>
					{fieldError('departmentId')}
				</div>
				<div className="field">
					<span>Manager</span>
					<ManagerSelect value={form.managerId} onChange={(id) => setForm({ ...form, managerId: id })} />
					{fieldError('managerId')}
				</div>
				<div className="form__actions">
					<button type="button" className="button" onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="button button--primary" disabled={create.isPending}>
						{create.isPending ? 'Adding…' : 'Add user'}
					</button>
				</div>
			</form>
		</Modal>
	);
}

interface EditForm {
	name: string;
	email: string;
	departmentId: number | null;
	role: Role;
	managerId: number | null;
}

function formOf(user: UserDetail): EditForm {
	return {
		name: user.name,
		email: user.email,
		departmentId: user.department?.id ?? null,
		role: user.role,
		managerId: user.manager?.id ?? null,
	};
}

// USR-4 to USR-6 and USR-11. Each part is its own request, so a refused part says which one it was.
function EditUserForm({ user, onClose, onSaved }: { user: UserDetail; onClose: () => void; onSaved: () => void }) {
	const [form, setForm] = useState<EditForm>(() => formOf(user));
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [saving, setSaving] = useState(false);
	const [moveTo, setMoveTo] = useState<number | null>(null);
	const [moveMessage, setMoveMessage] = useState<string | null>(null);
	const queryClient = useQueryClient();
	const moveReports = useMutation({
		mutationFn: (target: number) => usersApi.moveReports(user.id, target),
		onSuccess: async (res) => {
			setMoveMessage(`${res.movedCount} ${res.movedCount === 1 ? 'person was' : 'people were'} moved.`);
			setMoveTo(null);
			// A refusal about these reports no longer applies.
			setErrors({});
			await queryClient.invalidateQueries({ queryKey: ['users'] });
		},
		onError: (err) => setMoveMessage(errorText(err)),
	});

	async function onSubmit(event: FormEvent) {
		event.preventDefault();
		const e: Record<string, string> = {};
		if (form.name.trim().length < 2) e.name = 'Name must be at least 2 characters.';
		if (!EMAIL_PATTERN.test(form.email.trim())) e.email = 'Enter a valid email address.';
		if (form.departmentId === null) e.departmentId = 'Choose a department.';
		setErrors(e);
		if (Object.keys(e).length) return;

		const original = formOf(user);
		const details: UserUpdate = {};
		if (form.name.trim() !== original.name) details.name = form.name.trim();
		if (form.email.trim().toLowerCase() !== original.email) details.email = form.email.trim();
		if (form.departmentId !== original.departmentId && form.departmentId !== null) {
			details.departmentId = form.departmentId;
		}
		const steps: [string, () => Promise<unknown>][] = [];
		if (Object.keys(details).length) steps.push(['details', () => usersApi.update(user.id, details)]);
		if (form.managerId !== original.managerId) {
			steps.push(['managerId', () => usersApi.changeManager(user.id, form.managerId)]);
		}
		if (form.role !== original.role) steps.push(['role', () => usersApi.changeRole(user.id, form.role)]);
		if (!steps.length) {
			onClose();
			return;
		}

		setSaving(true);
		let done = 0;
		try {
			for (const [, run] of steps) {
				await run();
				done += 1;
			}
			onSaved();
		} catch (err) {
			const [part] = steps[done];
			const found = fieldErrorsOf(err);
			const message = found.form ?? Object.values(found)[0];
			setErrors(part === 'details' ? found : { [part]: message });
			// Earlier parts are saved already: show the list as it is now.
			if (done) await queryClient.invalidateQueries({ queryKey: ['users'] });
		} finally {
			setSaving(false);
		}
	}

	const fieldError = (name: string) => (errors[name] ? <p className="field__error">{errors[name]}</p> : null);

	return (
		<>
			<form className="form" onSubmit={onSubmit} noValidate>
				{errors.form ? <p className="state-message state-message--error">{errors.form}</p> : null}
				<label className="field">
					Name
					<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
					{fieldError('name')}
				</label>
				<label className="field">
					Email
					<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
					{fieldError('email')}
				</label>
				<div className="field">
					<span>Department</span>
					<DepartmentSelect
						value={form.departmentId}
						placeholder="Choose a department"
						onChange={(id) => setForm({ ...form, departmentId: id })}
					/>
					{fieldError('departmentId')}
				</div>
				<label className="field">
					Role
					<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
						{ROLES.map((r) => (
							<option key={r} value={r}>
								{ROLE_LABELS[r]}
							</option>
						))}
					</select>
					{fieldError('role')}
				</label>
				{form.role !== user.role ? (
					<p className="muted">A new role applies at once. {user.name} is signed out everywhere.</p>
				) : null}
				<div className="field">
					<span>Manager</span>
					<ManagerSelect
						value={form.managerId}
						excludeId={user.id}
						onChange={(id) => setForm({ ...form, managerId: id })}
					/>
					{fieldError('managerId')}
				</div>
				<div className="form__actions">
					<button type="button" className="button" onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="button button--primary" disabled={saving}>
						{saving ? 'Saving…' : 'Save'}
					</button>
				</div>
			</form>

			{moveMessage ? <p className="state-message">{moveMessage}</p> : null}
			{user.activeReportCount > 0 ? (
				<section className="stack">
					<h3>Direct reports</h3>
					<p className="muted">
						{user.name} manages {user.activeReportCount} active{' '}
						{user.activeReportCount === 1 ? 'person' : 'people'}. Move them to another manager before making{' '}
						{user.name} an employee or deactivating them.
					</p>
					<div className="field">
						<span>Move them to</span>
						<ManagerSelect
							value={moveTo}
							excludeId={user.id}
							allowNone={false}
							label="Move reports to"
							onChange={setMoveTo}
						/>
					</div>
					<div className="form__actions">
						<button
							type="button"
							className="button"
							disabled={moveTo === null || moveReports.isPending}
							onClick={() => moveTo !== null && moveReports.mutate(moveTo)}
						>
							{moveReports.isPending ? 'Moving…' : 'Move reports'}
						</button>
					</div>
				</section>
			) : null}
		</>
	);
}

function EditUserModal({ userId, onClose, onSaved }: { userId: number; onClose: () => void; onSaved: () => void }) {
	const { data, isPending, isError, error } = useQuery({
		queryKey: ['users', 'detail', userId],
		queryFn: () => usersApi.get(userId),
	});
	return (
		<Modal title={data ? `Edit ${data.name}` : 'Edit user'} onClose={onClose}>
			{isPending ? <p className="state-message">Loading…</p> : null}
			{isError ? <p className="state-message state-message--error">{errorText(error)}</p> : null}
			{data ? <EditUserForm key={data.id} user={data} onClose={onClose} onSaved={onSaved} /> : null}
		</Modal>
	);
}

// USR-10. One user per line. A manager can be an existing user or another line of the file.
function ImportUsersModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
	const [text, setText] = useState(`${IMPORT_HEADER}\n`);
	const [problems, setProblems] = useState<ImportProblem[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [created, setCreated] = useState<ImportedUser[] | null>(null);
	const importCsv = useMutation({ mutationFn: (csv: string) => usersApi.importCsv(csv) });

	async function onFile(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (file) setText(await file.text());
	}

	async function onSubmit(event: FormEvent) {
		event.preventDefault();
		setProblems([]);
		setError(null);
		try {
			const res = await importCsv.mutateAsync(text);
			setCreated(res.users);
			onImported();
		} catch (err) {
			if (err instanceof ApiError && err.code === 'IMPORT_INVALID') {
				setError(err.message);
				setProblems(err.fieldErrors as unknown as ImportProblem[]);
			} else {
				setError(errorText(err));
			}
		}
	}

	if (created) {
		const all = created.map((u) => `${u.email}\t${u.temporaryPassword}`).join('\n');
		return (
			<Modal title={`${created.length} ${created.length === 1 ? 'user' : 'users'} added`} onClose={onClose}>
				<p>
					These temporary passwords are shown only now. Each person must choose their own password when they log
					in.
				</p>
				<div className="table-wrap">
					<table className="table">
						<thead>
							<tr>
								<th>Name</th>
								<th>Email</th>
								<th>Temporary password</th>
							</tr>
						</thead>
						<tbody>
							{created.map((u) => (
								<tr key={u.id}>
									<td>{u.name}</td>
									<td>{u.email}</td>
									<td>
										<code>{u.temporaryPassword}</code>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<div className="form__actions">
					<CopyButton text={all} />
					<button type="button" className="button button--primary" onClick={onClose}>
						Done
					</button>
				</div>
			</Modal>
		);
	}

	return (
		<Modal title="Import users" onClose={onClose}>
			<form className="form" onSubmit={onSubmit} noValidate>
				<p className="muted">
					A CSV file with the first line <code>{IMPORT_HEADER}</code>. Roles are employee, manager, admin or
					super_admin. managerEmail can be empty. If any line has a problem, nobody is added.
				</p>
				<label className="field">
					File
					<input type="file" accept=".csv,text/csv" onChange={onFile} />
				</label>
				<label className="field">
					Or paste the lines
					<textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} />
				</label>
				{error ? <p className="state-message state-message--error">{error}</p> : null}
				{problems.length ? (
					<div className="table-wrap">
						<table className="table">
							<thead>
								<tr>
									<th>Line</th>
									<th>Column</th>
									<th>Problem</th>
								</tr>
							</thead>
							<tbody>
								{problems.map((p, i) => (
									<tr key={i}>
										<td>{p.row}</td>
										<td>{p.field}</td>
										<td>{p.message}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				) : null}
				<div className="form__actions">
					<button type="button" className="button" onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="button button--primary" disabled={importCsv.isPending}>
						{importCsv.isPending ? 'Importing…' : 'Import'}
					</button>
				</div>
			</form>
		</Modal>
	);
}

export function UsersPage() {
	const { user: me } = useAuth();
	const canWrite = me?.role === 'super_admin';
	const queryClient = useQueryClient();

	const [search, setSearch] = useState('');
	const [role, setRole] = useState<Role | ''>('');
	const [status, setStatus] = useState<'' | 'active' | 'inactive'>('active');
	const [page, setPage] = useState(1);
	// A new sort starts again from the first page.
	const { sort, toggle: toggleSort } = useSort<UserSortField>(() => setPage(1));
	const [creating, setCreating] = useState(false);
	const [importing, setImporting] = useState(false);
	const [editingId, setEditingId] = useState<number | null>(null);
	const [notice, setNotice] = useState<{ name: string; password: string } | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	const filters = {
		search: search.trim() || undefined,
		role: role || undefined,
		isActive: status === '' ? undefined : status === 'active',
		page,
		pageSize: PAGE_SIZE,
		...sort,
	};
	const { data, isPending, isError, error } = useQuery({
		queryKey: ['users', filters],
		queryFn: () => usersApi.list(filters),
		placeholderData: keepPreviousData,
	});

	const refresh = () => queryClient.invalidateQueries({ queryKey: ['users'] });
	const toggle = useMutation({
		mutationFn: (u: UserListItem) => (u.isActive ? usersApi.deactivate(u.id) : usersApi.reactivate(u.id)),
		onSuccess: refresh,
		onError: (err) => setActionError(errorText(err)),
	});
	const reset = useMutation({
		mutationFn: (u: UserListItem) => usersApi.resetPassword(u.id),
		onSuccess: (res, u) => setNotice({ name: u.name, password: res.temporaryPassword }),
		onError: (err) => setActionError(errorText(err)),
	});

	function onToggle(u: UserListItem) {
		setActionError(null);
		const question = u.isActive
			? `Deactivate ${u.name}? They can no longer log in.`
			: `Reactivate ${u.name}? They can log in again.`;
		if (window.confirm(question)) toggle.mutate(u);
	}

	function onReset(u: UserListItem) {
		setActionError(null);
		if (window.confirm(`Reset the password of ${u.name}? Their sessions end and they get a temporary password.`)) {
			reset.mutate(u);
		}
	}

	const resetPage =
		<T,>(setter: (v: T) => void) =>
		(v: T) => {
			setter(v);
			setPage(1);
		};

	return (
		<>
			<div className="page-header">
				<h1>Users</h1>
				{canWrite ? (
					<div className="page-header__actions">
						<button type="button" className="button" onClick={() => setImporting(true)}>
							Import CSV
						</button>
						<button type="button" className="button button--primary" onClick={() => setCreating(true)}>
							Add user
						</button>
					</div>
				) : null}
			</div>

			<div className="toolbar">
				<input
					className="toolbar__search-input"
					type="search"
					placeholder="Search by name or email"
					aria-label="Search users"
					value={search}
					onChange={(e) => resetPage(setSearch)(e.target.value)}
				/>
				<label className="toolbar__field">
					Role
					<select value={role} onChange={(e) => resetPage(setRole)(e.target.value as Role | '')}>
						<option value="">All</option>
						{ROLES.map((r) => (
							<option key={r} value={r}>
								{ROLE_LABELS[r]}
							</option>
						))}
					</select>
				</label>
				<label className="toolbar__field">
					Status
					<select value={status} onChange={(e) => resetPage(setStatus)(e.target.value as '' | 'active' | 'inactive')}>
						<option value="active">Active</option>
						<option value="inactive">Inactive</option>
						<option value="">All</option>
					</select>
				</label>
			</div>

			{actionError ? <p className="state-message state-message--error">{actionError}</p> : null}
			{isPending ? <p className="state-message">Loading users…</p> : null}
			{isError ? <p className="state-message state-message--error">{errorText(error)}</p> : null}

			{data ? (
				<>
					<p className="toolbar__count">
						{data.total} {data.total === 1 ? 'user' : 'users'}
					</p>
					<div className="table-wrap">
						<table className="table">
							<thead>
								<tr>
									<SortableHeader field="name" sort={sort} onSort={toggleSort}>
										Name
									</SortableHeader>
									<SortableHeader field="email" sort={sort} onSort={toggleSort}>
										Email
									</SortableHeader>
									<SortableHeader field="role" sort={sort} onSort={toggleSort}>
										Role
									</SortableHeader>
									<SortableHeader field="department" sort={sort} onSort={toggleSort}>
										Department
									</SortableHeader>
									<th>Manager</th>
									<SortableHeader field="isActive" sort={sort} onSort={toggleSort}>
										Status
									</SortableHeader>
									{canWrite ? <th>Actions</th> : null}
								</tr>
							</thead>
							<tbody>
								{data.items.length === 0 ? (
									<tr>
										<td colSpan={canWrite ? 7 : 6} className="table__empty">
											No users match these filters.
										</td>
									</tr>
								) : (
									data.items.map((u) => (
										<tr key={u.id}>
											<td>{u.name}</td>
											<td>{u.email}</td>
											<td>{ROLE_LABELS[u.role]}</td>
											<td>{u.department?.name ?? '—'}</td>
											<td>{u.manager?.name ?? '—'}</td>
											<td>
												<span className={`badge ${u.isActive ? 'badge--success' : 'badge--neutral'}`}>
													{u.isActive ? 'Active' : 'Inactive'}
												</span>
											</td>
											{canWrite ? (
												<td>
													<div className="table__actions">
														<button type="button" className="button" onClick={() => setEditingId(u.id)}>
															Edit
														</button>
														{u.isActive ? (
															<button type="button" className="button" onClick={() => onReset(u)}>
																Reset password
															</button>
														) : null}
														{u.id !== me?.id ? (
															<button type="button" className="button" onClick={() => onToggle(u)}>
																{u.isActive ? 'Deactivate' : 'Reactivate'}
															</button>
														) : null}
													</div>
												</td>
											) : null}
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
					<Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
				</>
			) : null}

			{creating ? (
				<CreateUserModal
					onClose={() => setCreating(false)}
					onCreated={(name, password) => {
						setCreating(false);
						refresh();
						setNotice({ name, password });
					}}
				/>
			) : null}
			{editingId !== null ? (
				<EditUserModal
					userId={editingId}
					onClose={() => setEditingId(null)}
					onSaved={() => {
						setEditingId(null);
						refresh();
					}}
				/>
			) : null}
			{importing ? <ImportUsersModal onClose={() => setImporting(false)} onImported={refresh} /> : null}
			{notice ? <TemporaryPasswordNotice {...notice} onClose={() => setNotice(null)} /> : null}
		</>
	);
}
