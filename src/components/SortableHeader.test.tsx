import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSort } from '../hooks/useSort';
import { SortableHeader } from './SortableHeader';

function Table({ onChange }: { onChange?: () => void }) {
	const { sort, toggle } = useSort<'name' | 'score'>(onChange);
	return (
		<table>
			<thead>
				<tr>
					<SortableHeader field="name" sort={sort} onSort={toggle}>
						Name
					</SortableHeader>
					<SortableHeader field="score" sort={sort} onSort={toggle}>
						Score
					</SortableHeader>
				</tr>
			</thead>
		</table>
	);
}

function header(name: string) {
	return screen.getByRole('columnheader', { name });
}

describe('SortableHeader', () => {
	it('starts unsorted', () => {
		render(<Table />);
		expect(header('Name')).toHaveAttribute('aria-sort', 'none');
		expect(header('Score')).toHaveAttribute('aria-sort', 'none');
	});

	it('sorts ascending, then descending, then goes back to the usual order', async () => {
		render(<Table />);
		const user = userEvent.setup();
		const button = screen.getByRole('button', { name: 'Name' });

		await user.click(button);
		expect(header('Name')).toHaveAttribute('aria-sort', 'ascending');
		await user.click(button);
		expect(header('Name')).toHaveAttribute('aria-sort', 'descending');
		await user.click(button);
		expect(header('Name')).toHaveAttribute('aria-sort', 'none');
	});

	it('a new column starts ascending and the old one is no longer sorted', async () => {
		render(<Table />);
		const user = userEvent.setup();
		await user.click(screen.getByRole('button', { name: 'Name' }));
		await user.click(screen.getByRole('button', { name: 'Name' }));

		await user.click(screen.getByRole('button', { name: 'Score' }));

		expect(header('Score')).toHaveAttribute('aria-sort', 'ascending');
		expect(header('Name')).toHaveAttribute('aria-sort', 'none');
	});

	it('tells the table about every change, so it can go back to page 1', async () => {
		const onChange = vi.fn();
		render(<Table onChange={onChange} />);
		const user = userEvent.setup();
		await user.click(screen.getByRole('button', { name: 'Name' }));
		await user.click(screen.getByRole('button', { name: 'Score' }));
		expect(onChange).toHaveBeenCalledTimes(2);
	});
});
