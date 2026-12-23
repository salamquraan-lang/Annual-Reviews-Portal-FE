import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { auditApi } from '../api/audit';
import type { AuditListParams } from '../types/audit';

export const auditKeys = {
	all: ['audit-log'] as const,
	list: (params: AuditListParams) => [...auditKeys.all, 'list', params] as const,
	history: (table: string, recordKey: string, page: number) => [...auditKeys.all, 'history', table, recordKey, page] as const,
};

// The log describes HR decisions. Nothing stays in the browser memory after the page is left (U28).
const NO_KEEP = { staleTime: 0, gcTime: 0 } as const;

export function useAuditEntries(params: AuditListParams, enabled = true) {
	return useQuery({
		queryKey: auditKeys.list(params),
		queryFn: () => auditApi.list(params),
		placeholderData: keepPreviousData,
		enabled,
		...NO_KEEP,
	});
}

export function useRecordHistory(table: string, recordKey: string, page: number, pageSize: number) {
	return useQuery({
		queryKey: auditKeys.history(table, recordKey, page),
		queryFn: () => auditApi.history(table, recordKey, { page, pageSize }),
		placeholderData: keepPreviousData,
		...NO_KEEP,
	});
}
