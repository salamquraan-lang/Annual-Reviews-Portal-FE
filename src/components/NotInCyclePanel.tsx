import { useState } from 'react';
import { ApiError } from '../api/client';
import { useAddParticipant } from '../hooks/useParticipantMutations';
import { useNotInCycle } from '../hooks/useParticipants';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
	NOT_IN_CYCLE_FILTERS,
	NOT_IN_CYCLE_FILTER_LABELS,
	NOT_IN_CYCLE_NEXT_STEP,
} from '../types/participants';
import type { NotInCycleFilter, NotInCyclePerson } from '../types/participants';
import { formatDate } from '../utils/cycles';
import { Alert } from './FormControls';
import { Pagination } from './Pagination';

const PAGE_SIZE = 20;
const COLUMN_COUNT = 5;

interface Notice {
	kind: 'success' | 'error';
	text: string;
}

function StatusCell({ person }: { person: NotInCyclePerson }) {
	if (person.reason === null) return <span className="badge badge--success">Ready to add</span>;
	const label = NOT_IN_CYCLE_FILTER_LABELS[person.reason];
	const badge = person.reason === 'USER_TOO_NEW' ? 'badge--neutral' : 'badge--warning';
	return (
		<>
			<span className={`badge ${badge}`}>{label}</span>
			<span className="cell-hint">
				{NOT_IN_CYCLE_NEXT_STEP[person.reason]}
				{person.reason === 'USER_TOO_NEW' && person.eligibleFrom
					? ` Eligible from ${formatDate(person.eligibleFrom)}.`
					: ''}
			</span>
		</>
	);
}

interface NotInCyclePanelProps {
	cycleId: number;
}

/** PART-6 and PART-5: the people who are not in the open cycle, and a way to add the ones who qualify. */
export function NotInCyclePanel({ cycleId }: NotInCyclePanelProps) {
	const [filter, setFilter] = useState<NotInCycleFilter | ''>('');
	const [searchText, setSearchText] = useState('');
	const [page, setPage] = useState(1);
	const [notice, setNotice] = useState<Notice | null>(null);

	const search = useDebouncedValue(searchText.trim());
	const params = {
		reason: filter || undefined,
		search: search || undefined,
		page,
		pageSize: PAGE_SIZE,
	};
	const { data, isPending, isError, error } = useNotInCycle(cycleId, params);
	const add = useAddParticipant(cycleId);

	const hasFilters = filter !== '' || searchText.trim() !== '';
	const total = data?.total ?? 0;

	function changeFilter(value: NotInCycleFilter | '') {
		setFilter(value);
		setPage(1);
	}

	function changeSearch(value: string) {
		setSearchText(value);
		setPage(1);
	}

	function clearFilters() {
		setFilter('');
		setSearchText('');
		setPage(1);
	}

	async function handleAdd(person: NotInCyclePerson) {
		setNotice(null);
		try {
			await add.mutateAsync(person.user.id);
			setNotice({ kind: 'success', text: `${person.user.name} was added to the cycle.` });
		} catch (err) {
			setNotice({
				kind: 'error',
				text:
					err instanceof ApiError
						? err.message
						: `Could not add ${person.user.name}. Please try again.`,
			});
		}
	}

	return (
		<section className="card not-in-cycle" aria-labelledby="not-in-cycle-heading">
			<h2 id="not-in-cycle-heading">People not in this cycle</h2>
			<p className="muted">
				These active people were left out when the cycle opened, or joined after it. Add the ones who
				now qualify.
			</p>

			<div className="toolbar">
				<label className="toolbar__field toolbar__search-input">
					Search
					<input
						type="search"
						placeholder="Name"
						value={searchText}
						onChange={(e) => changeSearch(e.target.value)}
					/>
				</label>
				<label className="toolbar__field">
					Status
					<select
						value={filter}
						onChange={(e) => changeFilter(e.target.value as NotInCycleFilter | '')}
					>
						<option value="">All</option>
						{NOT_IN_CYCLE_FILTERS.map((value) => (
							<option key={value} value={value}>
								{NOT_IN_CYCLE_FILTER_LABELS[value]}
							</option>
						))}
					</select>
				</label>
				{hasFilters && (
					<button type="button" className="button" onClick={clearFilters}>
						Clear filters
					</button>
				)}
			</div>

			{notice && <Alert kind={notice.kind}>{notice.text}</Alert>}

			{isPending && <p className="state-message">Loading people…</p>}

			{isError && (
				<p className="state-message state-message--error">
					{error instanceof ApiError ? error.message : 'Could not load the people.'}
				</p>
			)}

			{data && (
				<>
					<div className="table-wrap">
						<table className="table">
							<thead>
								<tr>
									<th>Name</th>
									<th>Department</th>
									<th>Manager</th>
									<th>Status</th>
									<th>
										<span className="visually-hidden">Action</span>
									</th>
								</tr>
							</thead>
							<tbody>
								{data.items.length === 0 && (
									<tr>
										<td className="table__empty" colSpan={COLUMN_COUNT}>
											{hasFilters
												? 'No one matches your filters.'
												: 'Everyone who qualifies is in this cycle.'}
										</td>
									</tr>
								)}
								{data.items.map((person) => (
									<tr key={person.user.id}>
										<td className="table__strong">{person.user.name}</td>
										<td>{person.department?.name ?? '—'}</td>
										<td>
											{person.manager ? (
												<>
													{person.manager.name}
													{!person.manager.isActive && <span className="cell-hint">Not active</span>}
												</>
											) : (
												'—'
											)}
										</td>
										<td>
											<StatusCell person={person} />
										</td>
										<td>
											<div className="table__actions">
												{person.reason === null && (
													<button
														type="button"
														className="button button--primary"
														aria-label={`Add ${person.user.name} to the cycle`}
														disabled={add.isPending}
														onClick={() => handleAdd(person)}
													>
														{add.isPending && add.variables === person.user.id ? 'Adding…' : 'Add to cycle'}
													</button>
												)}
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					{total > PAGE_SIZE && (
						<Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
					)}
				</>
			)}
		</section>
	);
}
