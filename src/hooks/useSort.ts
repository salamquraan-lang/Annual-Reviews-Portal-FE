import { useState } from 'react';
import type { SortState } from '../types/sorting';

/**
 * The sort of one table. Clicking a column sorts it ascending, clicking it again sorts it descending,
 * and a third click goes back to the list's usual order. onChange runs on every change, so the
 * table can go back to the first page.
 */
export function useSort<F extends string>(onChange?: () => void) {
	const [sort, setSort] = useState<SortState<F>>({});

	function toggle(field: F) {
		setSort((current) => {
			if (current.sortBy !== field) return { sortBy: field, sortDir: 'asc' };
			if (current.sortDir === 'asc') return { sortBy: field, sortDir: 'desc' };
			return {};
		});
		onChange?.();
	}

	return { sort, toggle };
}
