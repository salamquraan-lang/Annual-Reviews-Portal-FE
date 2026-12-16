import { Link } from 'react-router-dom';
import type { AuditEntry } from '../types/audit';
import { fieldLine, historyPath, recordPath, summarizeEntry, tableLabel } from '../utils/audit';
import { AuditTime } from './AuditTime';
import { Badge } from './Badge';

/** After this many fields the row says how many more the details hold. */
const FIELDS_SHOWN = 3;

interface AuditEntryRowProps {
	entry: AuditEntry;
	onDetails: (entry: AuditEntry) => void;
	/** The history page is about one record, so the record and its history link are not repeated. */
	showRecord?: boolean;
}

/** One change: who, when, what, with the next step on the row (U19). */
export function AuditEntryRow({ entry, onDetails, showRecord = true }: AuditEntryRowProps) {
	const summary = summarizeEntry(entry);
	const shown = summary.fields.slice(0, FIELDS_SHOWN);
	const hidden = summary.fields.length - shown.length;
	const objectPath = showRecord ? recordPath(entry.table, entry.recordKey, entry.action) : null;

	return (
		<li className="audit-entry">
			<div className="audit-entry__when">
				<AuditTime value={entry.createdAt} />
			</div>

			<div className="audit-entry__main">
				<p className="audit-entry__title">
					<strong>{summary.title}</strong> <Badge tone="neutral">{tableLabel(entry.table)}</Badge>
				</p>
				<p className="muted small">
					By{' '}
					<Link to={`/audit-log?actorId=${entry.actor.id}`} aria-label={`Show the changes made by ${entry.actor.name}`}>
						{entry.actor.name}
					</Link>
					{showRecord && (
						<>
							{' · '}
							{objectPath ? <Link to={objectPath}>{summary.record}</Link> : <span>{summary.record}</span>}
						</>
					)}
				</p>
				{shown.length > 0 && (
					<ul className="audit-entry__fields">
						{shown.map((field) => (
							<li key={field.key}>{fieldLine(field)}</li>
						))}
						{hidden > 0 && <li className="muted">and {hidden} more in the details</li>}
					</ul>
				)}
				{summary.reason && <blockquote className="audit-entry__reason">{summary.reason}</blockquote>}
			</div>

			<div className="audit-entry__actions">
				<button
					type="button"
					className="button"
					aria-label={`Details of ${summary.title.toLowerCase()}, ${summary.record}`}
					onClick={() => onDetails(entry)}
				>
					Details
				</button>
				{showRecord && (
					<Link
						className="button"
						to={historyPath(entry.table, entry.recordKey)}
						aria-label={`History of ${summary.record}`}
					>
						History
					</Link>
				)}
			</div>
		</li>
	);
}
