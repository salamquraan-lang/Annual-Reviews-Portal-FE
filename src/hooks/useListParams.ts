import { useSearchParams } from 'react-router-dom';

type Changes = Record<string, string | undefined>;

/** The address bar as the home of a list's filters (U8). Every change that is not a page goes back to page 1 (U26). */
export function useListParams() {
	const [searchParams, setSearchParams] = useSearchParams();

	function update(changes: Changes, replace = false) {
		setSearchParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				for (const [key, value] of Object.entries(changes)) {
					if (value === undefined || value === '') next.delete(key);
					else next.set(key, value);
				}
				return next;
			},
			{ replace },
		);
	}

	return {
		searchParams,
		/** A filter changed. Typing uses replace, so Back does not step through every letter. */
		change: (changes: Changes, replace = false) => update({ ...changes, page: undefined }, replace),
		goToPage: (page: number) => update({ page: page > 1 ? String(page) : undefined }),
		clear: () => setSearchParams({}),
	};
}
