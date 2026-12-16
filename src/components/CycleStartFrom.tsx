import { useId } from 'react';
import { ApiError } from '../api/client';
import { useCycles } from '../hooks/useCycles';
import { CYCLE_STATUS_LABELS } from '../types/cycles';
import type { Cycle } from '../types/cycles';
import type { StartMode } from '../utils/cycleStart';
import { Alert } from './FormControls';
import { SelectField } from './SelectField';

interface CycleStartFromProps {
	startMode: StartMode;
	source: Cycle | null;
	error?: string;
	onModeChange: (mode: StartMode) => void;
	onSourceChange: (source: Cycle | null) => void;
}

interface SourcePickerProps {
	source: Cycle | null;
	error?: string;
	onChange: (source: Cycle | null) => void;
}

/** Only mounted once the admin chooses to copy, so the list is not fetched before that. */
function SourcePicker({ source, error, onChange }: SourcePickerProps) {
	const cycles = useCycles({ pageSize: 100 });
	const items = cycles.data?.items ?? [];
	const errorLine = error ? (
		<p className="field__error" role="alert">
			{error}
		</p>
	) : null;

	if (cycles.isPending) return <p className="field__hint">Loading cycles…</p>;
	if (cycles.isError) {
		return (
			<>
				<Alert>
					{cycles.error instanceof ApiError ? cycles.error.message : 'Could not load the cycles.'}
				</Alert>
				{errorLine}
			</>
		);
	}
	if (items.length === 0) {
		return (
			<>
				<p className="field__hint">There is no earlier cycle to copy yet. Choose empty forms.</p>
				{errorLine}
			</>
		);
	}

	return (
		<>
			<SelectField
				label="Copy from"
				value={source ? String(source.id) : ''}
				onChange={(e) => {
					const id = Number(e.target.value);
					onChange(items.find((cycle) => cycle.id === id) ?? null);
				}}
				error={error}
			>
				<option value="">Choose a cycle</option>
				{items.map((cycle) => (
					<option key={cycle.id} value={cycle.id}>
						{cycle.name} ({CYCLE_STATUS_LABELS[cycle.status]})
					</option>
				))}
			</SelectField>
			<p className="field__hint">
				Copies the four review forms with their questions, order and weights, and the reward rules.
				Participants are not copied.
			</p>
		</>
	);
}

/** The first choice in the New cycle form: empty forms, or the forms of an earlier cycle. */
export function CycleStartFrom({
	startMode,
	source,
	error,
	onModeChange,
	onSourceChange,
}: CycleStartFromProps) {
	const group = useId();

	return (
		<fieldset className="start-from">
			<legend>Review forms</legend>

			<div className="choice">
				<input
					id={`${group}-empty`}
					type="radio"
					name={group}
					checked={startMode === 'empty'}
					aria-describedby={`${group}-empty-hint`}
					onChange={() => onModeChange('empty')}
				/>
				<label htmlFor={`${group}-empty`}>Empty forms</label>
				<p className="field__hint choice__hint" id={`${group}-empty-hint`}>
					You add the questions yourself on the Review forms page.
				</p>
			</div>

			<div className="choice">
				<input
					id={`${group}-copy`}
					type="radio"
					name={group}
					checked={startMode === 'copy'}
					aria-describedby={`${group}-copy-hint`}
					onChange={() => onModeChange('copy')}
				/>
				<label htmlFor={`${group}-copy`}>Copy from an earlier cycle</label>
				<p className="field__hint choice__hint" id={`${group}-copy-hint`}>
					Starts with the forms of a cycle you choose.
				</p>
			</div>

			{startMode === 'copy' && (
				<div className="start-from__source">
					<SourcePicker source={source} error={error} onChange={onSourceChange} />
				</div>
			)}
		</fieldset>
	);
}
