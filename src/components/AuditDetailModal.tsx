import { Link } from 'react-router-dom';
import type { AuditEntry } from '../types/audit';
import { historyPath, recordPath, summarizeEntry, tableLabel } from '../utils/audit';
import { AuditTime } from './AuditTime';
import { AuditValue } from './AuditValue';
import { Modal } from './Modal';

interface AuditDetailModalProps {
	entry: AuditEntry;
	onClose: () => void;
	/** False on the history page, which already is that record's history. */
	showRecordLinks?: boolean;
}

/** Every field of one change, before and after, and where to go from here. */
export function AuditDetailModal({ entry, onClose, showRecordLinks = true }: AuditDetailModalProps) {
	const summary = summarizeEntry(entry);
	const objectPath = recordPath(entry.table, entry.recordKey, entry.action);

	return (
		<Modal title={summary.title} onClose={onClose}>
			<div className="audit-detail">
				<dl className="details">
					<dt>Who</dt>
					<dd>
						<Link to={`/audit-log?actorId=${entry.actor.id}`} onClick={onClose}>
							{entry.actor.name}
						</Link>
					</dd>
					<dt>When</dt>
					<dd>
						<AuditTime value={entry.createdAt} />
					</dd>
					<dt>Record</dt>
					<dd>
						{tableLabel(entry.table)}: {objectPath ? <Link to={objectPath} onClick={onClose}>{summary.record}</Link> : summary.record}
					</dd>
					<dt>Change</dt>
					<dd>
						<code className="audit-detail__id">{entry.changeId}</code>
					</dd>
				</dl>

				{summary.fields.length === 0 ? (
					<p className="muted">This change stored no field values.</p>
				) : (
					<div className="table-wrap">
						<table className="table">
							<caption className="visually-hidden">Fields of this change</caption>
							<thead>
								<tr>
									<th scope="col">Field</th>
									<th scope="col">Before</th>
									<th scope="col">After</th>
								</tr>
							</thead>
							<tbody>
								{summary.fields.map((field) => (
									<tr key={field.key}>
										<th scope="row">{field.label}</th>
										<td>{field.hasBefore ? <AuditValue fieldKey={field.key} value={field.before} /> : <span className="muted">—</span>}</td>
										<td>{field.hasAfter ? <AuditValue fieldKey={field.key} value={field.after} /> : <span className="muted">—</span>}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}

				{summary.reason && (
					<>
						<h3 className="audit-detail__heading">Reason</h3>
						<blockquote className="audit-entry__reason">{summary.reason}</blockquote>
					</>
				)}

				<ul className="link-row audit-detail__links">
					<li>
						<Link to={`/audit-log?changeId=${entry.changeId}`} onClick={onClose}>
							Everything from this change
						</Link>
					</li>
					{showRecordLinks && (
						<li>
							<Link to={historyPath(entry.table, entry.recordKey)} onClick={onClose}>
								History of this record
							</Link>
						</li>
					)}
				</ul>
			</div>
		</Modal>
	);
}
