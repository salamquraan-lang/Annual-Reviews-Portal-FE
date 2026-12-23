/** Sorting for list endpoints: ?sortBy=<field>&sortDir=asc|desc. Without sortBy a list keeps its usual order. */
export type SortDir = 'asc' | 'desc';

export interface SortState<F extends string> {
	sortBy?: F;
	sortDir?: SortDir;
}
