import { Link } from 'react-router-dom';
import { useRewardBands } from '../hooks/useRewards';
import { Alert } from './FormControls';

interface FinalizeBandsNoticeProps {
	cycleId: number;
}

/**
 * Shown in the finalize dialog before the admin confirms. The server refuses to finalize a cycle
 * whose reward bands have a gap or an overlap (RW2), so the admin learns it here and can fix the
 * bands first. It shows nothing when the bands are fine, or when they cannot be read: the server
 * checks again on confirm.
 */
export function FinalizeBandsNotice({ cycleId }: FinalizeBandsNoticeProps) {
	const { data, isPending } = useRewardBands(cycleId);

	if (isPending) return <p className="muted">Checking the reward bands…</p>;
	if (!data || data.problems.length === 0) return null;

	return (
		<Alert>
			<p>The reward bands have gaps or overlaps. Finalizing will be refused until they are fixed.</p>
			<ul>
				{data.problems.map((problem, index) => (
					<li key={`${problem.code}-${index}`}>{problem.message}</li>
				))}
			</ul>
			<p>
				<Link to={`/rewards?cycle=${cycleId}`}>Fix the reward bands</Link>
			</p>
		</Alert>
	);
}
