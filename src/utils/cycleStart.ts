import type { Cycle } from '../types/cycles';
import { suggestCopy, toFormValues } from './cycles';
import type { CycleFormField, CycleFormValues } from './cycles';

export type StartMode = 'empty' | 'copy';

/** What the New cycle form shows when it opens. */
export function blankCycleValues(): CycleFormValues {
	return {
		name: '',
		type: 'annual',
		year: String(new Date().getFullYear()),
		startDate: '',
		endDate: '',
	};
}

/** What the form shows for a starting point: the next-year suggestion for a cycle, or the blank form. */
export function startValues(source: Cycle | null): CycleFormValues {
	return source ? toFormValues(suggestCopy(source)) : blankCycleValues();
}

/**
 * Moves the form from one starting point to another.
 * A field that still holds what the old starting point put there takes the new value.
 * A field the admin changed keeps what the admin typed.
 */
export function applyStart(
	current: CycleFormValues,
	from: Cycle | null,
	to: Cycle | null,
): CycleFormValues {
	const before = startValues(from);
	const after = startValues(to);

	function pick<K extends CycleFormField>(field: K): CycleFormValues[K] {
		return current[field] === before[field] ? after[field] : current[field];
	}

	return {
		name: pick('name'),
		type: pick('type'),
		year: pick('year'),
		startDate: pick('startDate'),
		endDate: pick('endDate'),
	};
}
