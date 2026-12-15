import type { ReviewType } from '../types/questionBank';
import type { CriterionScore } from '../types/scoring';
import { REVIEW_TYPE_LABELS } from '../utils/questionBank';
import { formatScore, MIN_RESPONSES } from '../utils/scoring';

interface TypeRow {
	reviewType: ReviewType;
	weight: number;
	score: number | null;
	/** Only in the admin's view. */
	responses?: number;
	included?: boolean;
}

interface TypeScoresTableProps {
	types: TypeRow[];
	/** Show the response counts and whether each type counted (admins only). */
	detailed?: boolean;
}

function note(row: TypeRow): string {
	if (row.score === null) {
		const needed = MIN_RESPONSES[row.reviewType];
		return row.responses === 0 || needed === 1
			? 'No responses, so it is not counted.'
			: `Fewer than ${needed} responses, so it is not counted.`;
	}
	if (row.included === false) return 'Weight 0, so it is not counted.';
	return '';
}

/** The score of each review type and how much it counts. */
export function TypeScoresTable({ types, detailed = false }: TypeScoresTableProps) {
	return (
		<div className="table-wrap">
			<table className="table">
				<thead>
					<tr>
						<th scope="col">Review type</th>
						<th scope="col">Weight</th>
						{detailed && <th scope="col">Responses</th>}
						<th scope="col">Score</th>
						{detailed && <th scope="col">Note</th>}
					</tr>
				</thead>
				<tbody>
					{types.length === 0 ? (
						<tr>
							<td colSpan={detailed ? 5 : 3} className="table__empty">
								<p>No review type has a score.</p>
							</td>
						</tr>
					) : (
						types.map((row) => (
							<tr key={row.reviewType} className={detailed && !row.included ? 'table__row--muted' : undefined}>
								<th scope="row">{REVIEW_TYPE_LABELS[row.reviewType]}</th>
								<td>{row.weight}%</td>
								{detailed && <td>{row.responses}</td>}
								<td className="table__strong">{formatScore(row.score)}</td>
								{detailed && <td className="muted small">{note(row)}</td>}
							</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	);
}

/** The score of each criterion, from the review types that counted. */
export function CriteriaScores({ criteria }: { criteria: CriterionScore[] }) {
	if (criteria.length === 0) return <p className="muted">No criterion has a score.</p>;
	return (
		<ul className="score-list">
			{criteria.map((item) => (
				<li key={item.criterion.id} className="score-list__item">
					<span>{item.criterion.name}</span>
					<span className="score-list__bar" aria-hidden="true">
						<span style={{ width: `${((item.score - 1) / 4) * 100}%` }} />
					</span>
					<span className="table__strong">{formatScore(item.score)}</span>
				</li>
			))}
		</ul>
	);
}
