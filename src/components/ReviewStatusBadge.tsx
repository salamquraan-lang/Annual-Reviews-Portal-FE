import type { AssignmentStatus } from '../types/reviews';
import { STATUS_LABELS } from '../utils/reviews';
import { Badge } from './Badge';
import type { BadgeTone } from './Badge';

const TONES: Record<AssignmentStatus, BadgeTone> = {
	pending: 'neutral',
	draft: 'info',
	submitted: 'success',
};

interface ReviewStatusBadgeProps {
	status: AssignmentStatus;
	overdue: boolean;
}

/** The state of a review in words. Overdue is a second badge, so it is not colour alone (U15). */
export function ReviewStatusBadge({ status, overdue }: ReviewStatusBadgeProps) {
	return (
		<>
			<Badge tone={TONES[status]}>{STATUS_LABELS[status]}</Badge>
			{overdue && status !== 'submitted' && <Badge tone="danger">Overdue</Badge>}
		</>
	);
}
