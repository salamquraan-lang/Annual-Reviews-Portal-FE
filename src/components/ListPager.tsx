import { isPastLastPage } from '../utils/participants';
import { Pagination } from './Pagination';

interface ListPagerProps {
	page: number;
	pageSize: number;
	total: number;
	/** How many rows the page has. */
	count: number;
	onPageChange: (page: number) => void;
}

/** Paging under a list. A page past the end (the list shrank) offers a way out (U26). */
export function ListPager({ page, pageSize, total, count, onPageChange }: ListPagerProps) {
	if (count === 0 && isPastLastPage(page, total, pageSize)) {
		return (
			<div className="card center">
				<p>This page is empty. The list is shorter now.</p>
				<button type="button" className="button" onClick={() => onPageChange(1)}>
					Go to page 1
				</button>
			</div>
		);
	}
	if (total <= pageSize) return null;
	return <Pagination page={page} pageSize={pageSize} total={total} onPageChange={onPageChange} />;
}
