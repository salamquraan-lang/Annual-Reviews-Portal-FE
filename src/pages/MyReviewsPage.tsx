import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { Alert } from '../components/FormControls';
import { ReviewAssignmentGroup } from '../components/ReviewAssignmentGroup';
import { ReviewSummaryTiles } from '../components/ReviewSummaryTiles';
import { useAuth } from '../auth/AuthContext';
import { useMyAssignments } from '../hooks/useMyWork';
import { REVIEW_TYPE_LABELS } from '../utils/questionBank';
import { formatDate } from '../utils/cycles';
import {
	SEARCH_MAX_LENGTH,
	SEARCH_MIN_ITEMS,
	countAssignments,
	filterAssignments,
	groupByType,
	hasActiveFilters,
	nextToDo,
	parseReviewFilters,
	reviewErrorMessage,
	typesPresent,
} from '../utils/reviews';
import type { MyAssignments, ReviewFilters, ReviewStatusFilter } from '../types/reviews';

/** The reviews I owe in the open cycle: where to start, what is left, one click to continue. */
export function MyReviewsPage() {
	const { user } = useAuth();
	const [searchParams, setSearchParams] = useSearchParams();
	const filters = parseReviewFilters(searchParams);
	const { data, isPending, isError, error, refetch } = useMyAssignments();

	function updateParams(changes: Record<string, string | undefined>, replace = false) {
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

	const next = data ? nextToDo(data.items) : null;

	return (
		<>
			<div className="page-header">
				<h1>My reviews</h1>
				{next && (
					<div className="page-header__actions">
						<Link to={`/reviews/${next.id}`} className="button button--primary">
							Continue with next review
						</Link>
					</div>
				)}
			</div>

			{isPending && <p className="state-message">Loading your reviews…</p>}

			{isError && (
				<div className="state-message state-message--error">
					<p>{error instanceof ApiError ? reviewErrorMessage(error) : 'Could not load your reviews.'}</p>
					<button type="button" className="button" onClick={() => void refetch()}>
						Try again
					</button>
				</div>
			)}

			{data === null && (
				<div className="card center">
					<h2>No review cycle is open</h2>
					<p className="muted">When HR opens a cycle, the reviews you need to write appear here.</p>
				</div>
			)}

			{data && <MyReviewsContent data={data} filters={filters} userId={user?.id} updateParams={updateParams} setSearchParams={setSearchParams} />}
		</>
	);
}

interface ContentProps {
	data: MyAssignments;
	filters: ReviewFilters;
	userId: number | undefined;
	updateParams: (changes: Record<string, string | undefined>, replace?: boolean) => void;
	setSearchParams: ReturnType<typeof useSearchParams>[1];
}

function MyReviewsContent({ data, filters, userId, updateParams, setSearchParams }: ContentProps) {
	const { cycle, items } = data;
	const counts = countAssignments(items);
	const visible = filterAssignments(items, filters);
	const groups = groupByType(visible);
	const types = typesPresent(items);
	const active = hasActiveFilters(filters);

	return (
		<>
			<p className="page-intro muted">
				{cycle.name} · ends {formatDate(cycle.endDate)}
			</p>

			{items.length === 0 ? (
				<div className="card center">
					<h2>No reviews to write</h2>
					<p className="muted">You have no reviews to write in this cycle.</p>
				</div>
			) : (
				<>
					{counts.todo === 0 && <Alert kind="success">All your reviews are submitted.</Alert>}

					<ReviewSummaryTiles
						counts={counts}
						active={filters.status}
						onSelect={(status: ReviewStatusFilter | undefined) => updateParams({ status })}
					/>

					<div className="toolbar">
						{types.length >= 2 && (
							<label className="toolbar__field">
								Type
								<select
									value={filters.type ?? ''}
									onChange={(e) => updateParams({ type: e.target.value || undefined })}
								>
									<option value="">All</option>
									{types.map((type) => (
										<option key={type} value={type}>
											{REVIEW_TYPE_LABELS[type]}
										</option>
									))}
								</select>
							</label>
						)}

						{items.length >= SEARCH_MIN_ITEMS && (
							<label className="toolbar__field toolbar__search-input">
								<span className="visually-hidden">Search by name</span>
								<input
									type="search"
									placeholder="Search by name"
									maxLength={SEARCH_MAX_LENGTH}
									value={filters.q}
									onChange={(e) => updateParams({ q: e.target.value }, true)}
								/>
							</label>
						)}

						{active && (
							<button type="button" className="button" onClick={() => setSearchParams({})}>
								Clear filters
							</button>
						)}
					</div>

					<p className="toolbar__count" aria-live="polite">
						{active ? `Showing ${visible.length} of ${items.length} reviews` : `${items.length} ${items.length === 1 ? 'review' : 'reviews'}`}
					</p>

					{groups.length === 0 ? (
						<div className="card center">
							<p>No reviews match your filters.</p>
							<button type="button" className="button" onClick={() => setSearchParams({})}>
								Clear filters
							</button>
						</div>
					) : (
						groups.map((group) => (
							<ReviewAssignmentGroup key={group.type} type={group.type} items={group.items} userId={userId} />
						))
					)}
				</>
			)}
		</>
	);
}
