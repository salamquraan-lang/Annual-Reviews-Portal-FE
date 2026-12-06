import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { CriteriaScores, TypeScoresTable } from '../components/ScoreBreakdown';
import { useMyResult } from '../hooks/useScoring';
import type { ReviewType } from '../types/questionBank';
import type { ResultComment } from '../types/scoring';
import { errorMessage, REVIEW_TYPE_LABELS } from '../utils/questionBank';
import { formatPercent, formatScore, parseIdParam } from '../utils/scoring';

function NotFound() {
	return (
		<div className="card center">
			<h1>Result not found</h1>
			<p className="muted">You have no result in this cycle, or it is not finalized yet.</p>
			<Link to="/my-results">Back to my results</Link>
		</div>
	);
}

function groupComments(comments: ResultComment[]): [ReviewType, ResultComment[]][] {
	const groups = new Map<ReviewType, ResultComment[]>();
	for (const comment of comments) {
		const list = groups.get(comment.reviewType) ?? [];
		list.push(comment);
		groups.set(comment.reviewType, list);
	}
	return [...groups.entries()];
}

/** SCR-7 and RWD-12: my result in one finalized cycle. Comments have no authors. */
export function MyResultPage() {
	const { cycleId: param } = useParams();
	const cycleId = parseIdParam(param);
	const { data, isPending, isError, error } = useMyResult(cycleId ?? NaN);

	if (cycleId === null) return <NotFound />;
	if (isPending) return <p className="state-message">Loading your result…</p>;
	if (isError) {
		if (error instanceof ApiError && (error.code === 'RESULT_NOT_FOUND' || error.code === 'CYCLE_NOT_FOUND')) {
			return <NotFound />;
		}
		if (error instanceof ApiError && error.code === 'RESULTS_NOT_AVAILABLE') return <NotFound />;
		return <p className="state-message state-message--error">{errorMessage(error, 'Could not load your result.')}</p>;
	}

	return (
		<>
			<p className="small">
				<Link to="/my-results">← Back to my results</Link>
			</p>
			<div className="page-header">
				<h1>{data.cycle.name}</h1>
			</div>

			<section className="card result-summary" aria-labelledby="final-score-heading">
				<div>
					<h2 id="final-score-heading">Final score</h2>
					<p className="result-summary__score">
						{formatScore(data.finalScore)} <span className="muted">/ 10.00</span>
					</p>
				</div>
				<div>
					<h2>Reward</h2>
					{data.reward ? (
						<p className="result-summary__reward">
							{formatPercent(data.reward.raisePct)} raise · {formatPercent(data.reward.bonusPct)} bonus
						</p>
					) : (
						<p className="muted">No approved reward for this cycle.</p>
					)}
				</div>
			</section>

			<section className="card" aria-labelledby="types-heading">
				<h2 id="types-heading">Review types</h2>
				<p className="muted small">
					Peer and upward reviews are shown only when at least 3 people answered, so nobody can be identified.
				</p>
				<TypeScoresTable types={data.reviewTypes} />
			</section>

			<section className="card" aria-labelledby="criteria-heading">
				<h2 id="criteria-heading">Criteria</h2>
				<CriteriaScores criteria={data.criteria} />
			</section>

			<section className="card" aria-labelledby="comments-heading">
				<h2 id="comments-heading">Comments</h2>
				{data.comments.length === 0 ? (
					<p className="muted">No comments.</p>
				) : (
					groupComments(data.comments).map(([type, comments]) => (
						<div key={type} className="comment-group">
							<h3>{REVIEW_TYPE_LABELS[type]}</h3>
							<ul className="comment-list">
								{comments.map((comment, index) => (
									<li key={`${comment.question.id}-${index}`} className="comment-list__item">
										<p className="muted small">
											{comment.criterion.name} · {comment.question.text}
										</p>
										<p className="comment-list__text">{comment.comment}</p>
									</li>
								))}
							</ul>
						</div>
					))
				)}
			</section>
		</>
	);
}
