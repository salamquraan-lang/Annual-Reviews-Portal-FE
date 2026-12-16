import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { CycleGate } from '../components/CycleGate';
import { CyclePeopleNav } from '../components/CyclePeopleNav';
import { DepartmentFilter } from '../components/DepartmentFilter';
import { FilterChip } from '../components/FilterChip';
import { ListPager } from '../components/ListPager';
import { QueryError } from '../components/QueryError';
import { useListParams } from '../hooks/useListParams';
import { usePeerGaps } from '../hooks/usePeers';
import type { Cycle } from '../types/cycles';
import { MIN_PEERS } from '../utils/peers';
import { LIST_PAGE_SIZE, hasGapFilters, parseGapFilters, personLabel, toGapParams } from '../utils/participants';

/** Who has fewer than 3 peers. Nothing here blocks anything (U20). */
export function PeerGapsPage() {
	return (
		<CycleGate title="Peer gaps" back={(cycle) => ({ to: `/cycles/${cycle.id}`, label: 'Back to cycle' })}>
			{(cycle) => <PeerGapsContent cycle={cycle} />}
		</CycleGate>
	);
}

function PeerGapsContent({ cycle }: { cycle: Cycle }) {
	const { searchParams, change, goToPage, clear } = useListParams();
	const filters = parseGapFilters(searchParams);
	const { data, isPending, isError, error, refetch } = usePeerGaps(cycle.id, toGapParams(filters));
	const active = hasGapFilters(filters);
	const managerName = data?.items.find((item) => item.manager.id === filters.managerId)?.manager.name;

	return (
		<>
			<CyclePeopleNav cycleId={cycle.id} current="peer-gaps" />

			<p className="page-intro muted">
				People with a manager who have fewer than {MIN_PEERS} peers. Fewest peers first. Your own row is never listed.
			</p>

			<div className="toolbar">
				<DepartmentFilter value={filters.departmentId} onChange={(id) => change({ departmentId: id?.toString() })} />
				{active && (
					<button type="button" className="button" onClick={clear}>
						Clear filters
					</button>
				)}
			</div>

			{filters.managerId !== undefined && (
				<div className="filter-chips">
					<FilterChip
						label={`Manager: ${personLabel(filters.managerId, managerName)}`}
						onRemove={() => change({ managerId: undefined })}
					/>
				</div>
			)}

			{isPending && <p className="state-message">Loading…</p>}
			{isError && <QueryError error={error} fallback="Could not load the peer gaps." onRetry={() => void refetch()} />}

			{data && (
				<>
					<p className="toolbar__count" aria-live="polite">
						{data.total} {data.total === 1 ? 'person needs' : 'people need'} more peers
					</p>

					{data.total === 0 && (
						<div className="card center">
							{active ? (
								<>
									<p>No one matches your filters.</p>
									<button type="button" className="button" onClick={clear}>
										Clear filters
									</button>
								</>
							) : (
								<>
									<h2>No gaps</h2>
									<p className="muted">Everyone with a manager has at least {MIN_PEERS} peers.</p>
								</>
							)}
						</div>
					)}

					{data.items.length > 0 && (
						<div className="table-wrap">
							<table className="table people-table">
								<caption className="visually-hidden">People with fewer than {MIN_PEERS} peers</caption>
								<thead>
									<tr>
										<th scope="col">Person</th>
										<th scope="col">Department</th>
										<th scope="col">Manager</th>
										<th scope="col">Peers</th>
										<th scope="col">
											<span className="visually-hidden">Actions</span>
										</th>
									</tr>
								</thead>
								<tbody>
									{data.items.map((item) => (
										<tr key={item.user.id}>
											<td>
												<Link to={`/cycles/${cycle.id}/participants/${item.user.id}`}>{item.user.name}</Link>
											</td>
											<td>{item.department.name}</td>
											<td>
												<Link
													to={`/cycles/${cycle.id}/peer-gaps?managerId=${item.manager.id}`}
													aria-label={`Show the gaps in the team of ${item.manager.name}`}
												>
													{item.manager.name}
												</Link>
											</td>
											<td>
												<div className="cell-row">
													<span>
														{item.peerCount} of {MIN_PEERS}
													</span>
													<Badge tone="warning">Needs {item.missing} more</Badge>
												</div>
											</td>
											<td>
												<div className="table__actions">
													<Link
														to={`/cycles/${cycle.id}/participants/${item.user.id}`}
														className={`button${cycle.status === 'open' ? ' button--primary' : ''}`}
														aria-label={`${cycle.status === 'open' ? 'Choose peers for' : 'View'} ${item.user.name}`}
													>
														{cycle.status === 'open' ? 'Choose peers' : 'View'}
													</Link>
												</div>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}

					<ListPager
						page={filters.page}
						pageSize={LIST_PAGE_SIZE}
						total={data.total}
						count={data.items.length}
						onPageChange={goToPage}
					/>
				</>
			)}
		</>
	);
}
