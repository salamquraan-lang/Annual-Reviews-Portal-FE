import { Link } from 'react-router-dom';

export type PeopleView = 'participants' | 'assignments' | 'peer-gaps';

const VIEWS: { view: PeopleView; label: string }[] = [
	{ view: 'participants', label: 'Participants' },
	{ view: 'assignments', label: 'Assignments' },
	{ view: 'peer-gaps', label: 'Peer gaps' },
];

interface CyclePeopleNavProps {
	cycleId: number;
	current: PeopleView;
}

/** The three lists of one cycle's people. Each answers a different question (U17). */
export function CyclePeopleNav({ cycleId, current }: CyclePeopleNavProps) {
	return (
		<nav className="people-nav" aria-label="People in this cycle">
			{VIEWS.map(({ view, label }) => (
				<Link
					key={view}
					to={`/cycles/${cycleId}/${view}`}
					className={`people-nav__link${view === current ? ' people-nav__link--active' : ''}`}
					aria-current={view === current ? 'page' : undefined}
				>
					{label}
				</Link>
			))}
		</nav>
	);
}
