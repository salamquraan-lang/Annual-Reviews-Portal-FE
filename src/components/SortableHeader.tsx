import type { ReactNode } from 'react';
import type { SortState } from '../types/sorting';

interface SortableHeaderProps<F extends string> {
	field: F;
	sort: SortState<F>;
	onSort: (field: F) => void;
	children: ReactNode;
}

/** A column header that sorts the table when clicked. The arrow and aria-sort show the current sort. */
export function SortableHeader<F extends string>({ field, sort, onSort, children }: SortableHeaderProps<F>) {
	const active = sort.sortBy === field;
	const direction = active ? sort.sortDir : undefined;
	const ariaSort = direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none';

	return (
		<th scope="col" aria-sort={ariaSort}>
			<button
				type="button"
				className={`sort-button${active ? ' sort-button--active' : ''}`}
				onClick={() => onSort(field)}
			>
				{children}
				<span className="sort-button__arrow" aria-hidden="true">
					{direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : '↕'}
				</span>
			</button>
		</th>
	);
}
