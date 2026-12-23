import { request } from './client';
import { toQuery } from './query';
import type { Page } from '../types/common';
import type { AuditEntry, AuditListParams } from '../types/audit';

export const auditApi = {
	/** Newest first. */
	list: (params: AuditListParams = {}) =>
		request<Page<AuditEntry>>('GET', `/audit-log${toQuery(params)}`, undefined, { auth: true }),
	/** One record, oldest first. */
	history: (table: string, recordKey: string, params: { page?: number; pageSize?: number } = {}) =>
		request<Page<AuditEntry>>(
			'GET',
			`/audit-log/${encodeURIComponent(table)}/${encodeURIComponent(recordKey)}${toQuery(params)}`,
			undefined,
			{ auth: true },
		),
};
