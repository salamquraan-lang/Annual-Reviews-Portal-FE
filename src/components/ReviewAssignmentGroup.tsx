import { Link } from 'react-router-dom';
import type { MyAssignment } from '../types/reviews';
import type { ReviewType } from '../types/questionBank';
import { formatDateTime } from '../utils/scoring';
import { GROUP_LABELS, actionLabel, revieweeLabel } from '../utils/reviews';
import { ReviewStatusBadge } from './ReviewStatusBadge';

interface ReviewAssignmentGroupProps {
	type: ReviewType;
	items: MyAssignment[];
	userId: number | undefined;
}

/** The reviews of one type, in the order the server sent them (U9). */
export function ReviewAssignmentGroup({ type, items, userId }: ReviewAssignmentGroupProps) {
	const headingId = `group-${type}`;
	const submitted = items.filter((item) => item.status === 'submitted').length;

	return (
		<section className="review-group" aria-labelledby={headingId}>
			<div className="review-group__header">
				<h2 id={headingId}>{GROUP_LABELS[type]}</h2>
				<span className="muted small">
					{submitted} of {items.length} submitted
				</span>
			</div>
			<ul className="review-list">
				{items.map((item) => {
					const name = revieweeLabel(item, userId);
					const who = name === 'Yourself' ? 'yourself' : name;
					const action = actionLabel(item.status);
					return (
						<li key={item.id} className="review-row">
							<div className="review-row__main">
								<span className="review-row__name">{name}</span>
								<ReviewStatusBadge status={item.status} overdue={item.overdue} />
								{item.submittedAt && (
									<span className="muted small">{formatDateTime(item.submittedAt)}</span>
								)}
							</div>
							<Link
								to={`/reviews/${item.id}`}
								className={`button${item.status === 'submitted' ? '' : ' button--primary'}`}
								aria-label={`${action} review of ${who}`}
							>
								{action}
							</Link>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
