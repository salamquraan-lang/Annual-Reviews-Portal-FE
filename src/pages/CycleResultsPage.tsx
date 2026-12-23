import { useState } from 'react';
import { Badge } from '../components/Badge';
import { CycleGate } from '../components/CycleGate';
import { Pagination } from '../components/Pagination';
import { ResultDetailModal } from '../components/ResultDetailModal';
import { SortableHeader } from '../components/SortableHeader';
import { useDepartmentRows } from '../hooks/useDepartmentRows';
import { useResults } from '../hooks/useScoring';
import { useSort } from '../hooks/useSort';
import type { Cycle } from '../types/cycles';
import { SCORE_GROUP_LABELS } from '../types/scoring';
import type { ResultListParams, ResultSortField } from '../types/scoring';
import { errorMessage } from '../utils/questionBank';
import { formatScore } from '../utils/scoring';

const PAGE_SIZE = 20;

type YesNo = '' | 'yes' | 'no';

function toBool(value: YesNo): boolean | undefined {
	return value === '' ? undefined : value === 'yes';
}

function ResultsTable({ cycle }: { cycle: Cycle }) {
	const departments = useDepartmentRows();
	const [departmentId, setDepartmentId] = useState<number | undefined>(undefined);
	const [hasResult, setHasResult] = useState<YesNo>('');
	const [adjusted, setAdjusted] = useState<YesNo>('');
	const [page, setPage] = useState(1);
	// A new sort starts again from the first page.
	const { sort, toggle: toggleSort } = useSort<ResultSortField>(() => setPage(1));
	const [selected, setSelected] = useState<{ id: number; name: string } | null>(null);

	const readable = cycle.status === 'closed' || cycle.status === 'finalized';
	const params: ResultListParams = {
		departmentId,
		hasResult: toBool(hasResult),
		adjusted: toBool(adjusted),
		page,
		pageSize: PAGE_SIZE,
		...sort,
	};
	const { data, isPending, isError, error, isPlaceholderData } = useResults(cycle.id, params, readable);
	const hasFilters = departmentId !== undefined || hasResult !== '' || adjusted !== '';

	function filter(apply: () => void) {
		apply();
		setPage(1);
	}

	if (!readable) {
		return <p className="state-message">Results appear once the cycle is closed.</p>;
	}

	return (
		<>
			<p className="page-intro muted">
				{cycle.status === 'closed'
					? 'Open a person to see how their score was made, and to adjust it. Employees see their results once the cycle is finalized.'
					: 'The cycle is finalized, so the results can no longer change.'}
			</p>

			<div className="toolbar">
				<label className="toolbar__field">
					Department
					<select
						value={departmentId ?? ''}
						onChange={(e) => filter(() => setDepartmentId(e.target.value ? Number(e.target.value) : undefined))}
					>
						<option value="">All</option>
						{departments.rows.map((row) => (
							<option key={row.id} value={row.id}>
								{row.name}
							</option>
						))}
					</select>
				</label>
				<label className="toolbar__field">
					Result
					<select value={hasResult} onChange={(e) => filter(() => setHasResult(e.target.value as YesNo))}>
						<option value="">All</option>
						<option value="yes">Has a result</option>
						<option value="no">No result</option>
					</select>
				</label>
				<label className="toolbar__field">
					Adjusted
					<select value={adjusted} onChange={(e) => filter(() => setAdjusted(e.target.value as YesNo))}>
						<option value="">All</option>
						<option value="yes">Adjusted</option>
						<option value="no">Not adjusted</option>
					</select>
				</label>
				{hasFilters && (
					<button
						type="button"
						className="button"
						onClick={() =>
							filter(() => {
								setDepartmentId(undefined);
								setHasResult('');
								setAdjusted('');
							})
						}
					>
						Clear filters
					</button>
				)}
			</div>

			{isPending && <p className="state-message">Loading results…</p>}
			{isError && (
				<p className="state-message state-message--error">{errorMessage(error, 'Could not load the results.')}</p>
			)}

			{data && !isError && (
				<>
					<p className="toolbar__count">
						{data.total} {data.total === 1 ? 'person' : 'people'}
					</p>
					<div className="table-wrap" aria-busy={isPlaceholderData}>
						<table className="table">
							<thead>
								<tr>
									<SortableHeader field="name" sort={sort} onSort={toggleSort}>
										Name
									</SortableHeader>
									<SortableHeader field="department" sort={sort} onSort={toggleSort}>
										Department
									</SortableHeader>
									<SortableHeader field="manager" sort={sort} onSort={toggleSort}>
										Manager
									</SortableHeader>
									<th scope="col">Group</th>
									<th scope="col">Review types counted</th>
									<SortableHeader field="finalScore" sort={sort} onSort={toggleSort}>
										Final score
									</SortableHeader>
								</tr>
							</thead>
							<tbody>
								{data.items.length === 0 ? (
									<tr>
										<td colSpan={6} className="table__empty">
											<p>{hasFilters ? 'Nobody matches your filters.' : 'This cycle has no participants.'}</p>
										</td>
									</tr>
								) : (
									data.items.map((row) => (
										<tr key={row.user.id}>
											<td>
												<button
													type="button"
													className="link-button"
													onClick={() => setSelected({ id: row.user.id, name: row.user.name })}
												>
													{row.user.name}
												</button>
											</td>
											<td>{row.department.name}</td>
											<td>{row.manager?.name ?? '—'}</td>
											<td>{row.group ? SCORE_GROUP_LABELS[row.group] : '—'}</td>
											<td>{row.group ? row.reviewTypesIncluded : '—'}</td>
											<td>
												{row.finalScore === null ? (
													<Badge tone="warning">No result</Badge>
												) : (
													<span className="score-cell">
														<span className="table__strong">{formatScore(row.finalScore)}</span>
														{row.adjusted && (
															<Badge tone="info">Adjusted from {formatScore(row.calculatedScore)}</Badge>
														)}
													</span>
												)}
											</td>
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
					{data.total > PAGE_SIZE && (
						<Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
					)}
				</>
			)}

			{selected && (
				<ResultDetailModal
					cycleId={cycle.id}
					cycleStatus={cycle.status}
					userId={selected.id}
					userName={selected.name}
					onClose={() => setSelected(null)}
				/>
			)}
		</>
	);
}

/** SCR-4: every participant of a closed or finalized cycle, with or without a result. Admins only. */
export function CycleResultsPage() {
	return (
		<CycleGate
			title="Results"
			back={(cycle) => ({ to: `/scoring/${cycle.id}`, label: 'Back to scoring' })}
		>
			{(cycle) => <ResultsTable cycle={cycle} />}
		</CycleGate>
	);
}
