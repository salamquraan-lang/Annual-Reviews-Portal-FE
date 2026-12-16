import { Link } from 'react-router-dom';
import type { ParticipantAssignment } from '../types/participants';
import type { UserRef } from '../types/reviews';
import { formatDateTime } from '../utils/scoring';
import { canOpenReview, reviewTypeLabel } from '../utils/participants';
import { ReviewStatusBadge } from './ReviewStatusBadge';

export type AssignmentColumns = 'reviewer' | 'reviewee' | 'both';

interface AssignmentTableProps {
	cycleId: number;
	items: ParticipantAssignment[];
	/** Which people to show. On a person's page the other column is that person. */
	columns: AssignmentColumns;
	/** The signed-in admin. Their own reviews can be opened even when not submitted. */
	userId: number | undefined;
	/** Describes the table for screen readers. */
	caption: string;
}

function Person({ cycleId, user }: { cycleId: number; user: UserRef }) {
	return <Link to={`/cycles/${cycleId}/participants/${user.id}`}>{user.name}</Link>;
}

/** Reviews as rows. A row opens only when the server will show it (U3), otherwise it says why not. */
export function AssignmentTable({ cycleId, items, columns, userId, caption }: AssignmentTableProps) {
	return (
		<div className="table-wrap">
			<table className="table people-table">
				<caption className="visually-hidden">{caption}</caption>
				<thead>
					<tr>
						<th scope="col">Review</th>
						{columns !== 'reviewee' && <th scope="col">Written by</th>}
						{columns !== 'reviewer' && <th scope="col">About</th>}
						<th scope="col">Status</th>
						<th scope="col">Submitted</th>
						<th scope="col">
							<span className="visually-hidden">Open</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{items.map((item) => (
						<tr key={item.id}>
							<td>{reviewTypeLabel(item.reviewType)}</td>
							{columns !== 'reviewee' && (
								<td>
									<Person cycleId={cycleId} user={item.reviewer} />
								</td>
							)}
							{columns !== 'reviewer' && (
								<td>
									<Person cycleId={cycleId} user={item.reviewee} />
								</td>
							)}
							<td>
								<ReviewStatusBadge status={item.status} overdue={false} />
							</td>
							<td>{item.submittedAt ? formatDateTime(item.submittedAt) : '—'}</td>
							<td>
								{canOpenReview(item, userId) ? (
									<div className="table__actions">
										<Link
											to={`/reviews/${item.id}`}
											className="button"
											aria-label={`Open ${reviewTypeLabel(item.reviewType).toLowerCase()} by ${item.reviewer.name} about ${item.reviewee.name}`}
										>
											Open
										</Link>
									</div>
								) : (
									<span className="muted small">Not submitted</span>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
