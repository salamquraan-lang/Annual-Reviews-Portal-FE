import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AuditDetailModal } from '../components/AuditDetailModal';
import { AuditEntryRow } from '../components/AuditEntryRow';
import { ListPager } from '../components/ListPager';
import { QueryError } from '../components/QueryError';
import { useRecordHistory } from '../hooks/useAudit';
import { useListParams } from '../hooks/useListParams';
import type { AuditEntry } from '../types/audit';
import { AUDIT_PAGE_SIZE, isRecordKey, recordLabel, recordPath, tableLabel, tablesFor } from '../utils/audit';
import { parsePage } from '../utils/participants';

/** Everything that happened to one record, oldest first. */
export function RecordHistoryPage() {
	const { user } = useAuth();
	const { table = '', recordKey = '' } = useParams();
	const readable = tablesFor(user?.role).includes(table) && isRecordKey(recordKey);

	return (
		<>
			<p>
				<Link to="/audit-log">← Audit log</Link>
			</p>
			{readable ? (
				<HistoryContent table={table} recordKey={recordKey} />
			) : (
				<div className="card center">
					<h1>History not available</h1>
					<p className="muted">There is no history to show for this address.</p>
					<Link className="button" to="/audit-log">
						Back to the audit log
					</Link>
				</div>
			)}
		</>
	);
}

function HistoryContent({ table, recordKey }: { table: string; recordKey: string }) {
	const { searchParams, goToPage } = useListParams();
	const page = parsePage(searchParams);
	const { data, isPending, isError, error, refetch } = useRecordHistory(table, recordKey, page, AUDIT_PAGE_SIZE);
	const [selected, setSelected] = useState<AuditEntry | null>(null);

	const label = recordLabel(table, recordKey);
	const deleted = data?.items.some((item) => item.action === 'delete') ?? false;
	const objectPath = deleted ? null : recordPath(table, recordKey, '');

	return (
		<>
			<header className="page-header">
				<h1>History of {label}</h1>
			</header>
			<p className="page-intro">
				{tableLabel(table)}. Oldest change first. Times are shown in your time zone. Hover a time to see UTC.
				{objectPath && (
					<>
						{' '}
						<Link to={objectPath}>Open the record</Link>
					</>
				)}
			</p>

			{isPending && <p className="state-message">Loading the history…</p>}
			{isError && <QueryError error={error} fallback="Could not load the history." onRetry={() => void refetch()} />}

			{data && (
				<>
					<p className="toolbar__count" aria-live="polite">
						{data.total} {data.total === 1 ? 'change' : 'changes'}
					</p>
					{data.items.length === 0 && data.total === 0 && (
						<div className="card center">
							<p>Nothing has been logged for this record.</p>
						</div>
					)}
					{data.items.length > 0 && (
						<ol className="audit-list" aria-label="Changes, oldest first">
							{data.items.map((entry) => (
								<AuditEntryRow key={entry.id} entry={entry} onDetails={setSelected} showRecord={false} />
							))}
						</ol>
					)}
					<ListPager
						page={page}
						pageSize={AUDIT_PAGE_SIZE}
						total={data.total}
						count={data.items.length}
						onPageChange={goToPage}
					/>
				</>
			)}

			{selected && <AuditDetailModal entry={selected} onClose={() => setSelected(null)} showRecordLinks={false} />}
		</>
	);
}
