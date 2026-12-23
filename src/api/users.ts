import { request } from './client';
import { toQuery } from './query';
import type { Role } from '../types/auth';
import type { Page } from '../types/common';
import type { SortState } from '../types/sorting';

export interface NamedRef {
	id: number;
	name: string;
}

export interface UserListItem {
	id: number;
	name: string;
	email: string;
	role: Role;
	department: NamedRef | null;
	manager: NamedRef | null;
	isActive: boolean;
}

export interface UserDetail extends UserListItem {
	emailVerified: boolean;
	mustChangePassword: boolean;
	activeReportCount: number;
}

export type UserSortField = 'name' | 'email' | 'role' | 'department' | 'isActive';

export interface UserFilters extends SortState<UserSortField> {
	search?: string;
	role?: Role;
	isActive?: boolean;
	departmentId?: number;
	managerId?: number;
	page?: number;
	pageSize?: number;
}

export interface NewUser {
	name: string;
	email: string;
	role: Role;
	departmentId: number;
	managerId: number | null;
}

// USR-4: only the fields that are sent change.
export interface UserUpdate {
	name?: string;
	email?: string;
	departmentId?: number;
}

export interface ImportedUser {
	id: number;
	name: string;
	email: string;
	temporaryPassword: string;
}

// One problem in an imported file. Row 1 is the header line.
export interface ImportProblem {
	row: number;
	field: string;
	message: string;
}

export const usersApi = {
	list: (filters: UserFilters = {}) =>
		request<Page<UserListItem>>('GET', `/users${toQuery(filters)}`, undefined, { auth: true }),
	get: (id: number) => request<UserDetail>('GET', `/users/${id}`, undefined, { auth: true }),
	// The server makes a temporary password and returns it only in this answer.
	create: (data: NewUser) =>
		request<{ user: UserDetail; temporaryPassword: string }>('POST', '/users', data, { auth: true }),
	update: (id: number, data: UserUpdate) => request<UserDetail>('PATCH', `/users/${id}`, data, { auth: true }),
	changeRole: (id: number, role: Role) => request<UserDetail>('PUT', `/users/${id}/role`, { role }, { auth: true }),
	changeManager: (id: number, managerId: number | null) =>
		request<UserDetail>('PUT', `/users/${id}/manager`, { managerId }, { auth: true }),
	moveReports: (id: number, targetManagerId: number) =>
		request<{ movedCount: number }>('POST', `/users/${id}/move-reports`, { targetManagerId }, { auth: true }),
	deactivate: (id: number) => request<UserDetail>('POST', `/users/${id}/deactivate`, undefined, { auth: true }),
	reactivate: (id: number) => request<UserDetail>('POST', `/users/${id}/reactivate`, undefined, { auth: true }),
	resetPassword: (id: number) =>
		request<{ temporaryPassword: string }>('POST', `/users/${id}/reset-password`, undefined, { auth: true }),
	// All or nothing: a file with any problem creates nobody (USR-10).
	importCsv: (csv: string) =>
		request<{ createdCount: number; users: ImportedUser[] }>('POST', '/users/import', { csv }, { auth: true }),
};
