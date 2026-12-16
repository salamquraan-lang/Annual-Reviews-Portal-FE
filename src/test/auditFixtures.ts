import type { AuditEntry } from '../types/audit';

export const CHANGE_ID = '3f0c9a1b2d4e4f60a7b8c9d0e1f29087';

/** A row of the log. By default: Ada Admin reopened cycle 5 with a reason. */
export function makeEntry(id: number, overrides: Partial<AuditEntry> = {}): AuditEntry {
	return {
		id,
		createdAt: '2026-12-03T08:30:00Z',
		actor: { id: 2, name: 'Ada Admin' },
		table: 'cycles',
		recordKey: '5',
		action: 'reopen',
		oldValues: { status: 'closed' },
		newValues: { status: 'open', reason: 'Late peer reviews.' },
		changeId: CHANGE_ID,
		...overrides,
	};
}
