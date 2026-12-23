export type AuditValues = Record<string, unknown>;

export interface AuditActor {
	id: number;
	name: string;
}

/** One row of the audit log. `table` and `action` are plain strings: a new server value must still render (U29). */
export interface AuditEntry {
	id: number;
	createdAt: string;
	actor: AuditActor;
	table: string;
	recordKey: string;
	action: string;
	/** Only the fields that changed. Null for a create. */
	oldValues: AuditValues | null;
	/** Only the fields that changed. The reason, when there is one, is inside. Null for a delete. */
	newValues: AuditValues | null;
	/** Shared by the rows of one change. */
	changeId: string;
}

export interface AuditListParams {
	table?: string;
	recordKey?: string;
	action?: string;
	actorId?: number;
	changeId?: string;
	from?: string;
	to?: string;
	page?: number;
	pageSize?: number;
}
