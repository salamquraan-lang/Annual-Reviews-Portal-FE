import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useCycle } from '../hooks/useCycles';
import type { Cycle } from '../types/cycles';
import { errorMessage } from '../utils/questionBank';
import { parseIdParam } from '../utils/scoring';
import { CycleStatusBadge } from './CycleStatusBadge';

interface CycleGateProps {
	title: string;
	back: { to: string; label: string } | ((cycle: Cycle) => { to: string; label: string });
	children: (cycle: Cycle) => ReactNode;
}

function NotFound() {
	return (
		<div className="card center">
			<h1>Cycle not found</h1>
			<p className="muted">This cycle does not exist, or it was deleted.</p>
			<Link to="/scoring">Back to scoring</Link>
		</div>
	);
}

/** Loads the cycle named in the address (:id) and shows the page header, or "not found". */
export function CycleGate({ title, back, children }: CycleGateProps) {
	const { id: idParam } = useParams();
	const id = parseIdParam(idParam);
	const cycle = useCycle(id ?? NaN);

	if (id === null) return <NotFound />;
	if (cycle.isPending) return <p className="state-message">Loading cycle…</p>;
	if (cycle.isError) {
		if (cycle.error instanceof ApiError && cycle.error.code === 'CYCLE_NOT_FOUND') return <NotFound />;
		return (
			<p className="state-message state-message--error">{errorMessage(cycle.error, 'Could not load the cycle.')}</p>
		);
	}

	const link = typeof back === 'function' ? back(cycle.data) : back;
	return (
		<>
			<p className="small">
				<Link to={link.to}>← {link.label}</Link>
			</p>
			<div className="page-header">
				<h1>{title}</h1>
				<div className="page-header__actions">
					<span className="muted">{cycle.data.name}</span>
					<CycleStatusBadge status={cycle.data.status} />
				</div>
			</div>
			{children(cycle.data)}
		</>
	);
}
