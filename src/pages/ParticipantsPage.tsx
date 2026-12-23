import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { CycleGate } from '../components/CycleGate';
import { CyclePeopleNav } from '../components/CyclePeopleNav';
import { DepartmentFilter } from '../components/DepartmentFilter';
import { FilterChip } from '../components/FilterChip';
import { ListPager } from '../components/ListPager';
import { QueryError } from '../components/QueryError';
import { useDebouncedField } from '../hooks/useDebouncedField';
import { useListParams } from '../hooks/useListParams';
import { useParticipants } from '../hooks/useParticipants';
import type { Cycle } from '../types/cycles';
import {
	LIST_PAGE_SIZE,
	formatDay,
	hasParticipantFilters,
	parseParticipantFilters,
	personLabel,
	toParticipantParams,
} from '../utils/participants';
import { SEARCH_MAX_LENGTH } from '../utils/reviews';

/** Who takes part in this cycle. The department and manager are the snapshot from the day it opened. */
export function ParticipantsPage() {
	return (
		<CycleGate title="Participants" back={(cycle) => ({ to: `/cycles/${cycle.id}`, label: 'Back to cycle' })}>
			{(cycle) => <ParticipantsContent cycle={cycle} />}
		</CycleGate>
	);
}

function ParticipantsContent({ cycle }: { cycle: Cycle }) {
	const { searchParams, change, goToPage, clear } = useListParams();
	const filters = parseParticipantFilters(searchParams);
	const [text, setText] = useDebouncedField(filters.q, (next) => change({ q: next }, true));
	const { data, isPending, isError, error, refetch } = useParticipants(cycle.id, toParticipantParams(filters));
	const active = hasParticipantFilters(filters);

	const managerName = data?.items.find((item) => item.manager?.id === filters.managerId)?.manager?.name;

	return (
		<>
			<CyclePeopleNav cycleId={cycle.id} current="participants" />

			<div className="toolbar">
				<label className="toolbar__field toolbar__search-input">
					<span className="visually-hidden">Search by name</span>
					<input
						type="search"
						placeholder="Search by name"
						maxLength={SEARCH_MAX_LENGTH}
						value={text}
						onChange={(e) => setText(e.target.value)}
					/>
				</label>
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

			{isPending && <p className="state-message">Loading participants…</p>}
			{isError && <QueryError error={error} fallback="Could not load participants." onRetry={() => void refetch()} />}

			{data && (
				<>
					<p className="toolbar__count" aria-live="polite">
						{active
							? `${data.total} ${data.total === 1 ? 'person matches' : 'people match'} your filters`
							: `${data.total} ${data.total === 1 ? 'person' : 'people'}`}
					</p>

					{data.items.length === 0 && data.total === 0 && (
						<div className="card center">
							{active ? (
								<>
									<p>No one matches your filters.</p>
									<button type="button" className="button" onClick={clear}>
										Clear filters
									</button>
								</>
							) : cycle.status === 'draft' ? (
								<>
									<h2>No one takes part yet</h2>
									<p className="muted">People join when the cycle opens.</p>
								</>
							) : (
								<p>No one takes part in this cycle.</p>
							)}
						</div>
					)}

					{data.items.length > 0 && (
						<div className="table-wrap">
							<table className="table">
								<caption className="visually-hidden">People who take part in {cycle.name}</caption>
								<thead>
									<tr>
										<th scope="col">Person</th>
										<th scope="col">Department</th>
										<th scope="col">Manager</th>
										<th scope="col">Joined</th>
									</tr>
								</thead>
								<tbody>
									{data.items.map((item) => (
										<tr key={item.user.id}>
											<td>
												<Link to={`/cycles/${cycle.id}/participants/${item.user.id}`}>{item.user.name}</Link>{' '}
												{!item.user.isActive && <Badge tone="neutral">Inactive</Badge>}
											</td>
											<td>{item.department.name}</td>
											<td>
												{item.manager ? (
													<Link
														to={`/cycles/${cycle.id}/participants?managerId=${item.manager.id}`}
														aria-label={`Show the team of ${item.manager.name}`}
													>
														{item.manager.name}
													</Link>
												) : (
													<span className="muted">No manager</span>
												)}
											</td>
											<td>{formatDay(item.createdAt)}</td>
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
