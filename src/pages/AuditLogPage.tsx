import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { AuditDetailModal } from '../components/AuditDetailModal';
import { AuditEntryRow } from '../components/AuditEntryRow';
import { AuditFilterBar } from '../components/AuditFilterBar';
import { FilterChip } from '../components/FilterChip';
import { ListPager } from '../components/ListPager';
import { QueryError } from '../components/QueryError';
import { useAuditEntries } from '../hooks/useAudit';
import { useListParams } from '../hooks/useListParams';
import type { AuditEntry } from '../types/audit';
import {
	AUDIT_PAGE_SIZE,
	hasAuditFilters,
	hasFilterError,
	parseAuditFilters,
	shortChangeId,
	tablesFor,
	toAuditParams,
} from '../utils/audit';

/** What changed, who did it, and when. Newest first. The filters live in the address. */
export function AuditLogPage() {
	const { user } = useAuth();
	const { searchParams, change, goToPage, clear } = useListParams();
	const tables = tablesFor(user?.role);
	const filters = parseAuditFilters(searchParams, tables);
	const blocked = hasFilterError(filters);
	const active = hasAuditFilters(filters);
	const [selected, setSelected] = useState<AuditEntry | null>(null);

	const { data, isPending, isError, error, refetch } = useAuditEntries(toAuditParams(filters), !blocked);

	// The log has no user list. A person filter shows the name once a row of that person is on the page.
	const actorName = data?.items.find((item) => item.actor.id === filters.actorId)?.actor.name;
	const isSuperAdmin = user?.role === 'super_admin';

	return (
		<>
			<header className="page-header">
				<h1>Audit log</h1>
			</header>
			<p className="page-intro">
				Who changed what, and when. Times are shown in your time zone. Hover a time to see UTC.
				{isSuperAdmin && ' You can read the changes to users and departments.'}
			</p>

			<AuditFilterBar filters={filters} tables={tables} active={active} onChange={change} onClear={clear} />

			{(filters.actorId !== undefined || filters.changeId !== undefined) && (
				<div className="filter-chips">
					{filters.actorId !== undefined && (
						<FilterChip
							label={`By ${actorName ?? `person #${filters.actorId}`}`}
							onRemove={() => change({ actorId: undefined })}
						/>
					)}
					{filters.changeId !== undefined && (
						<FilterChip
							label={`Change ${shortChangeId(filters.changeId)}`}
							onRemove={() => change({ changeId: undefined })}
						/>
					)}
				</div>
			)}

			{blocked && <p className="state-message">Fix the filter above to see the changes.</p>}
			{!blocked && isPending && <p className="state-message">Loading the audit log…</p>}
			{!blocked && isError && (
				<QueryError error={error} fallback="Could not load the audit log." onRetry={() => void refetch()} />
			)}

			{!blocked && data && (
				<>
					<p className="toolbar__count" aria-live="polite">
						{active
							? `${data.total} ${data.total === 1 ? 'change matches' : 'changes match'} your filters`
							: `${data.total} ${data.total === 1 ? 'change' : 'changes'}`}
					</p>

					{data.items.length === 0 && data.total === 0 && (
						<div className="card center">
							{active ? (
								<>
									<p>No change matches your filters.</p>
									<button type="button" className="button" onClick={clear}>
										Clear filters
									</button>
								</>
							) : (
								<p>Nothing has been logged yet.</p>
							)}
						</div>
					)}

					{data.items.length > 0 && (
						<ol className="audit-list" aria-label="Changes, newest first">
							{data.items.map((entry) => (
								<AuditEntryRow key={entry.id} entry={entry} onDetails={setSelected} />
							))}
						</ol>
					)}

					<ListPager
						page={filters.page}
						pageSize={AUDIT_PAGE_SIZE}
						total={data.total}
						count={data.items.length}
						onPageChange={goToPage}
					/>
				</>
			)}

			{selected && <AuditDetailModal entry={selected} onClose={() => setSelected(null)} />}
		</>
	);
}
