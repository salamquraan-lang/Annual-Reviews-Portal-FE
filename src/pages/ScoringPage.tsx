import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CycleStatusBadge } from '../components/CycleStatusBadge';
import { Pagination } from '../components/Pagination';
import { useCycles } from '../hooks/useCycles';
import { CYCLE_STATUSES, CYCLE_STATUS_LABELS, CYCLE_TYPE_LABELS } from '../types/cycles';
import type { CycleStatus } from '../types/cycles';
import { errorMessage } from '../utils/questionBank';

const PAGE_SIZE = 20;

/** Admins: every cycle, with links to its score weights and results. */
export function ScoringPage() {
	const [status, setStatus] = useState<CycleStatus | undefined>(undefined);
	const [page, setPage] = useState(1);
	const { data, isPending, isError, error, isPlaceholderData } = useCycles({ status, page, pageSize: PAGE_SIZE });

	return (
		<>
			<div className="page-header">
				<h1>Scoring</h1>
			</div>
			<p className="page-intro muted">
				Set each cycle's score weights. Once a cycle closes, its results appear here. Reward bands and proposals
				are on the Rewards page.
			</p>

			<div className="toolbar">
				<label className="toolbar__field">
					Status
					<select
						value={status ?? ''}
						onChange={(e) => {
							setStatus((e.target.value || undefined) as CycleStatus | undefined);
							setPage(1);
						}}
					>
						<option value="">All</option>
						{CYCLE_STATUSES.map((value) => (
							<option key={value} value={value}>
								{CYCLE_STATUS_LABELS[value]}
							</option>
						))}
					</select>
				</label>
			</div>

			{isPending && <p className="state-message">Loading cycles…</p>}
			{isError && <p className="state-message state-message--error">{errorMessage(error, 'Could not load cycles.')}</p>}

			{data && !isError && (
				<>
					<div className="table-wrap" aria-busy={isPlaceholderData}>
						<table className="table">
							<thead>
								<tr>
									<th scope="col">Cycle</th>
									<th scope="col">Type</th>
									<th scope="col">Year</th>
									<th scope="col">Status</th>
									<th scope="col">Results</th>
								</tr>
							</thead>
							<tbody>
								{data.items.length === 0 ? (
									<tr>
										<td colSpan={5} className="table__empty">
											<p>{status ? 'No cycles have this status.' : 'No cycles yet.'}</p>
										</td>
									</tr>
								) : (
									data.items.map((cycle) => {
										const hasResults = cycle.status === 'closed' || cycle.status === 'finalized';
										return (
											<tr key={cycle.id}>
												<td>
													<Link to={`/scoring/${cycle.id}`}>{cycle.name}</Link>
												</td>
												<td>{CYCLE_TYPE_LABELS[cycle.type]}</td>
												<td>{cycle.year}</td>
												<td>
													<CycleStatusBadge status={cycle.status} />
												</td>
												<td>
													{hasResults ? (
														<Link to={`/scoring/${cycle.id}/results`}>View results</Link>
													) : (
														<span className="muted">After closing</span>
													)}
												</td>
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>
					{data.total > PAGE_SIZE && (
						<Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
					)}
				</>
			)}
		</>
	);
}
