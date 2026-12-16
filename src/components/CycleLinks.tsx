import { Link } from 'react-router-dom';
import type { Cycle } from '../types/cycles';

interface CycleLinksProps {
	cycle: Cycle;
}

/** The pages that belong to one cycle, on the cycle page. The people pages need people, so a draft has none. */
export function CycleLinks({ cycle }: CycleLinksProps) {
	const base = `/cycles/${cycle.id}`;
	return (
		<section className="card people-card" aria-labelledby="cycle-links-heading">
			<h2 id="cycle-links-heading">People and reviews</h2>
			<ul className="link-row">
				<li>
					<Link to={`${base}/templates`}>Review forms</Link>
				</li>
				{cycle.status !== 'draft' && (
					<>
						<li>
							<Link to={`${base}/participants`}>Participants</Link>
						</li>
						<li>
							<Link to={`${base}/assignments`}>Assignments</Link>
						</li>
						<li>
							<Link to={`${base}/peer-gaps`}>Peer gaps</Link>
						</li>
					</>
				)}
				<li>
					<Link to={`/audit-log/cycles/${cycle.id}`}>History</Link>
				</li>
			</ul>
			{cycle.status === 'draft' && (
				<p className="muted small">People, assignments and peers appear when the cycle opens.</p>
			)}
		</section>
	);
}
