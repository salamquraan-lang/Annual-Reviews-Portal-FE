import { useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from './useDebouncedValue';

/**
 * A text box that reports to the address bar after the typing stops (E21).
 * `value` is what the address bar holds. `commit` writes a new value to it.
 * A change that comes from the address bar (Clear filters, Back) replaces the text.
 */
export function useDebouncedField(value: string, commit: (next: string) => void, delay = 300) {
	const [text, setText] = useState(value);
	const lastCommitted = useRef(value);
	const debounced = useDebouncedValue(text, delay);

	useEffect(() => {
		if (value !== lastCommitted.current) {
			lastCommitted.current = value;
			setText(value);
		}
	}, [value]);

	useEffect(() => {
		if (debounced !== lastCommitted.current) {
			lastCommitted.current = debounced;
			commit(debounced);
		}
		// commit is a new function on every render. Only a new debounced text matters.
	}, [debounced]);

	return [text, setText] as const;
}
