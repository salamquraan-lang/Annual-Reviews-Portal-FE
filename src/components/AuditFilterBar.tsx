import { useDebouncedField } from '../hooks/useDebouncedField';
import { actionLabel, actionsFor, tableLabel } from '../utils/audit';
import type { AuditFilters } from '../utils/audit';

type Changes = Record<string, string | undefined>;

interface AuditFilterBarProps {
	filters: AuditFilters;
	tables: string[];
	active: boolean;
	onChange: (changes: Changes, replace?: boolean) => void;
	onClear: () => void;
}

/**
 * The filters of the log. The action list follows the table. The record needs a table.
 * A wrong record or date shows its error here, and the list waits for it to be fixed.
 */
export function AuditFilterBar({ filters, tables, active, onChange, onClear }: AuditFilterBarProps) {
	const [recordText, setRecordText] = useDebouncedField(filters.recordKey, (next) => onChange({ recordKey: next }, true));
	const actions = actionsFor(filters.table);

	function onTable(value: string) {
		const table = value === '' ? undefined : value;
		const keepAction = filters.action !== undefined && actionsFor(table).includes(filters.action);
		// A record number means different records in different tables, so it goes when the table goes.
		onChange({
			table,
			action: keepAction ? filters.action : undefined,
			recordKey: table === undefined ? undefined : filters.recordKey,
		});
		if (table === undefined) setRecordText('');
	}

	return (
		<div className="audit-filters">
			<div className="toolbar">
				<label className="toolbar__field">
					Table
					<select value={filters.table ?? ''} onChange={(e) => onTable(e.target.value)}>
						<option value="">All tables</option>
						{tables.map((table) => (
							<option key={table} value={table}>
								{tableLabel(table)}
							</option>
						))}
					</select>
				</label>

				<label className="toolbar__field">
					Action
					<select value={filters.action ?? ''} onChange={(e) => onChange({ action: e.target.value || undefined })}>
						<option value="">All actions</option>
						{actions.map((action) => (
							<option key={action} value={action}>
								{actionLabel(action)}
							</option>
						))}
					</select>
				</label>

				<label className="toolbar__field">
					Record
					<input
						type="text"
						inputMode="numeric"
						placeholder={filters.table === undefined ? 'Choose a table first' : 'For example 5 or 5:9'}
						maxLength={64}
						value={recordText}
						disabled={filters.table === undefined && filters.recordKey === ''}
						aria-invalid={filters.recordKeyError !== undefined}
						aria-describedby={filters.recordKeyError ? 'audit-record-error' : undefined}
						onChange={(e) => setRecordText(e.target.value)}
					/>
				</label>

				<label className="toolbar__field">
					From
					<input
						type="date"
						value={filters.from ?? ''}
						max={filters.to}
						onChange={(e) => onChange({ from: e.target.value || undefined })}
					/>
				</label>

				<label className="toolbar__field">
					To
					<input
						type="date"
						value={filters.to ?? ''}
						min={filters.from}
						onChange={(e) => onChange({ to: e.target.value || undefined })}
					/>
				</label>

				{active && (
					<button type="button" className="button" onClick={onClear}>
						Clear filters
					</button>
				)}
			</div>

			{filters.recordKeyError && (
				<p id="audit-record-error" className="form__error" role="alert">
					{filters.recordKeyError}
				</p>
			)}
			{filters.rangeError && (
				<p className="form__error" role="alert">
					{filters.rangeError}
				</p>
			)}
		</div>
	);
}
