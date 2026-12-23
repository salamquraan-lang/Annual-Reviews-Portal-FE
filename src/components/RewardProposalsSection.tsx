import { useState } from 'react';
import { Pagination } from './Pagination';
import { ProposalModal } from './ProposalModal';
import { ProposalStatusBadge } from './ProposalStatusBadge';
import { SortableHeader } from './SortableHeader';
import { useDepartmentRows } from '../hooks/useDepartmentRows';
import { useProposals } from '../hooks/useRewards';
import { useSort } from '../hooks/useSort';
import type { Cycle } from '../types/cycles';
import { PROPOSAL_STATUSES, PROPOSAL_STATUS_LABELS } from '../types/rewards';
import type { ProposalSortField, ProposalStatus } from '../types/rewards';
import { errorMessage } from '../utils/questionBank';
import { formatAmount, formatScore } from '../utils/scoring';

const PAGE_SIZE = 20;

/** RWD-6: the reward proposals of a finalized cycle, with their filters. */
export function RewardProposalsSection({ cycle }: { cycle: Cycle }) {
	const departments = useDepartmentRows();
	const [status, setStatus] = useState<ProposalStatus | undefined>(undefined);
	const [departmentId, setDepartmentId] = useState<number | undefined>(undefined);
	const [page, setPage] = useState(1);
	// A new sort starts again from the first page.
	const { sort, toggle: toggleSort } = useSort<ProposalSortField>(() => setPage(1));
	const [selected, setSelected] = useState<{ id: number; name: string } | null>(null);

	const finalized = cycle.status === 'finalized';
	const { data, isPending, isError, error, isPlaceholderData } = useProposals(
		cycle.id,
		{ status, departmentId, page, pageSize: PAGE_SIZE, ...sort },
		finalized,
	);
	const hasFilters = status !== undefined || departmentId !== undefined;

	return (
		<section className="card" aria-labelledby="reward-proposals-heading">
			<h2 id="reward-proposals-heading">Reward proposals</h2>
			{!finalized ? (
				<p className="muted">Reward proposals are made when the cycle is finalized.</p>
			) : (
				<>
					<p className="muted small">
						Each person with a result gets the raise and bonus of the band their final score falls in. Adjust,
						approve or reject each one. Employees see their reward once it is approved.
					</p>

					<div className="toolbar">
						<label className="toolbar__field">
							Status
							<select
								value={status ?? ''}
								onChange={(e) => {
									setStatus((e.target.value || undefined) as ProposalStatus | undefined);
									setPage(1);
								}}
							>
								<option value="">All</option>
								{PROPOSAL_STATUSES.map((value) => (
									<option key={value} value={value}>
										{PROPOSAL_STATUS_LABELS[value]}
									</option>
								))}
							</select>
						</label>
						<label className="toolbar__field">
							Department
							<select
								value={departmentId ?? ''}
								onChange={(e) => {
									setDepartmentId(e.target.value ? Number(e.target.value) : undefined);
									setPage(1);
								}}
							>
								<option value="">All</option>
								{departments.rows.map((row) => (
									<option key={row.id} value={row.id}>
										{row.name}
									</option>
								))}
							</select>
						</label>
					</div>

					{isPending && <p className="state-message">Loading reward proposals…</p>}
					{isError && (
						<p className="state-message state-message--error">
							{errorMessage(error, 'Could not load the reward proposals.')}
						</p>
					)}

					{data && !isError && (
						<>
							<p className="toolbar__count">
								{data.total} {data.total === 1 ? 'proposal' : 'proposals'}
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
											<SortableHeader field="score" sort={sort} onSort={toggleSort}>
												Final score
											</SortableHeader>
											<SortableHeader field="raise" sort={sort} onSort={toggleSort}>
												Raise / month
											</SortableHeader>
											<SortableHeader field="bonus" sort={sort} onSort={toggleSort}>
												Bonus
											</SortableHeader>
											<SortableHeader field="status" sort={sort} onSort={toggleSort}>
												Status
											</SortableHeader>
										</tr>
									</thead>
									<tbody>
										{data.items.length === 0 ? (
											<tr>
												<td colSpan={6} className="table__empty">
													<p>{hasFilters ? 'No proposals match your filters.' : 'This cycle has no reward proposals.'}</p>
												</td>
											</tr>
										) : (
											data.items.map((proposal) => (
												<tr key={proposal.id}>
													<td>
														<button
															type="button"
															className="link-button"
															onClick={() => setSelected({ id: proposal.id, name: proposal.user.name })}
														>
															{proposal.user.name}
														</button>
													</td>
													<td>{proposal.department.name}</td>
													<td className="table__strong">{formatScore(proposal.finalScore)}</td>
													<td>{formatAmount(proposal.raiseAmount)}</td>
													<td>{formatAmount(proposal.bonusAmount)}</td>
													<td>
														<ProposalStatusBadge status={proposal.status} />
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
						<ProposalModal
							cycleId={cycle.id}
							proposalId={selected.id}
							userName={selected.name}
							onClose={() => setSelected(null)}
						/>
					)}
				</>
			)}
		</section>
	);
}
