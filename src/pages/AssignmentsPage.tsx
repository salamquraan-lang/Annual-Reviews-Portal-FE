import { AssignmentTable } from '../components/AssignmentTable';
import { CycleGate } from '../components/CycleGate';
import { CyclePeopleNav } from '../components/CyclePeopleNav';
import { DepartmentFilter } from '../components/DepartmentFilter';
import { FilterChip } from '../components/FilterChip';
import { ListPager } from '../components/ListPager';
import { QueryError } from '../components/QueryError';
import { useAuth } from '../auth/AuthContext';
import { useAssignments } from '../hooks/useParticipants';
import { useListParams } from '../hooks/useListParams';
import type { Cycle } from '../types/cycles';
import type { ParticipantAssignment } from '../types/participants';
import { REVIEW_TYPES } from '../types/templates';
import {
	ASSIGNMENT_STATUSES,
	LIST_PAGE_SIZE,
	hasAssignmentFilters,
	parseAssignmentFilters,
	personLabel,
	toAssignmentParams,
} from '../utils/participants';
import { REVIEW_TYPE_LABELS } from '../utils/questionBank';
import { STATUS_LABELS } from '../utils/reviews';
import type { AssignmentFilters } from '../utils/participants';

/** Every review of the cycle. The people filters come from links, because there is no user picker (decision 6). */
export function AssignmentsPage() {
	return (
		<CycleGate title="Assignments" back={(cycle) => ({ to: `/cycles/${cycle.id}`, label: 'Back to cycle' })}>
			{(cycle) => <AssignmentsContent cycle={cycle} />}
		</CycleGate>
	);
}

/** The name behind an id in a chip, when a row on this page shows it. */
function nameOf(items: ParticipantAssignment[] | undefined, id: number, side: 'reviewer' | 'reviewee' | 'either') {
	for (const item of items ?? []) {
		if (side !== 'reviewee' && item.reviewer.id === id) return item.reviewer.name;
		if (side !== 'reviewer' && item.reviewee.id === id) return item.reviewee.name;
	}
	return undefined;
}

function personChips(filters: AssignmentFilters, items: ParticipantAssignment[] | undefined) {
	const chips: { key: 'reviewerId' | 'revieweeId' | 'userId'; label: string }[] = [];
	if (filters.reviewerId !== undefined) {
		chips.push({ key: 'reviewerId', label: `Written by ${personLabel(filters.reviewerId, nameOf(items, filters.reviewerId, 'reviewer'))}` });
	}
	if (filters.revieweeId !== undefined) {
		chips.push({ key: 'revieweeId', label: `About ${personLabel(filters.revieweeId, nameOf(items, filters.revieweeId, 'reviewee'))}` });
	}
	if (filters.userId !== undefined) {
		chips.push({ key: 'userId', label: `Involving ${personLabel(filters.userId, nameOf(items, filters.userId, 'either'))}` });
	}
	return chips;
}

function AssignmentsContent({ cycle }: { cycle: Cycle }) {
	const { user: me } = useAuth();
	const { searchParams, change, goToPage, clear } = useListParams();
	const filters = parseAssignmentFilters(searchParams);
	const { data, isPending, isError, error, refetch } = useAssignments(cycle.id, toAssignmentParams(filters));
	const active = hasAssignmentFilters(filters);
	const chips = personChips(filters, data?.items);

	return (
		<>
			<CyclePeopleNav cycleId={cycle.id} current="assignments" />

			<div className="toolbar">
				<label className="toolbar__field">
					Review
					<select value={filters.type ?? ''} onChange={(e) => change({ type: e.target.value || undefined })}>
						<option value="">All types</option>
						{REVIEW_TYPES.map((type) => (
							<option key={type} value={type}>
								{REVIEW_TYPE_LABELS[type]}
							</option>
						))}
					</select>
				</label>
				<label className="toolbar__field">
					Status
					<select value={filters.status ?? ''} onChange={(e) => change({ status: e.target.value || undefined })}>
						<option value="">All statuses</option>
						{ASSIGNMENT_STATUSES.map((status) => (
							<option key={status} value={status}>
								{STATUS_LABELS[status]}
							</option>
						))}
					</select>
				</label>
				<DepartmentFilter value={filters.departmentId} onChange={(id) => change({ departmentId: id?.toString() })} />
				{active && (
					<button type="button" className="button" onClick={clear}>
						Clear filters
					</button>
				)}
			</div>

			{chips.length > 0 && (
				<div className="filter-chips">
					{chips.map((chip) => (
						<FilterChip key={chip.key} label={chip.label} onRemove={() => change({ [chip.key]: undefined })} />
					))}
				</div>
			)}

			<p className="muted small">
				The department is the one of the person who writes. Peer and upward reviews written about you are never listed.
			</p>

			{isPending && <p className="state-message">Loading assignments…</p>}
			{isError && <QueryError error={error} fallback="Could not load the assignments." onRetry={() => void refetch()} />}

			{data && (
				<>
					<p className="toolbar__count" aria-live="polite">
						{active
							? `${data.total} ${data.total === 1 ? 'review matches' : 'reviews match'} your filters`
							: `${data.total} ${data.total === 1 ? 'review' : 'reviews'}`}
					</p>

					{data.total === 0 && (
						<div className="card center">
							{active ? (
								<>
									<p>No review matches your filters.</p>
									<button type="button" className="button" onClick={clear}>
										Clear filters
									</button>
								</>
							) : (
								<p>This cycle has no reviews yet. They are created when it opens.</p>
							)}
						</div>
					)}

					{data.items.length > 0 && (
						<AssignmentTable
							cycleId={cycle.id}
							items={data.items}
							columns="both"
							userId={me?.id}
							caption={`Reviews of ${cycle.name}`}
						/>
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
