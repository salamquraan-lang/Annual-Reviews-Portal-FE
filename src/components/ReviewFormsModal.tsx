import { Link } from 'react-router-dom';
import { useCycles } from '../hooks/useCycles';
import { errorMessage } from '../utils/questionBank';
import { CycleStatusBadge } from './CycleStatusBadge';
import { Alert } from './FormControls';
import { Modal } from './Modal';

interface ReviewFormsModalProps {
	onClose: () => void;
}

/** Each cycle has its own review forms (templates), so pick the cycle first. */
export function ReviewFormsModal({ onClose }: ReviewFormsModalProps) {
	const cycles = useCycles({ pageSize: 100 });
	const items = cycles.data?.items ?? [];

	return (
		<Modal title="Review forms" onClose={onClose}>
			<p className="muted">Each cycle has its own forms. Choose the cycle whose forms you want to see.</p>
			{cycles.isPending ? (
				<p className="muted">Loading cycles…</p>
			) : cycles.isError ? (
				<Alert>{errorMessage(cycles.error)}</Alert>
			) : items.length === 0 ? (
				<p className="muted">
					There are no cycles yet. <Link to="/cycles">Create a cycle</Link> to get its forms.
				</p>
			) : (
				<ul className="cycle-picker" aria-label="Cycles">
					{items.map((cycle) => (
						<li key={cycle.id} className="cycle-picker__item">
							<span className="cycle-picker__name">{cycle.name}</span>
							<CycleStatusBadge status={cycle.status} />
							<Link className="button" to={`/cycles/${cycle.id}/templates`}>
								{cycle.status === 'draft' ? 'Edit forms' : 'View forms'}
							</Link>
						</li>
					))}
				</ul>
			)}
			<div className="form__actions">
				<button type="button" className="button" onClick={onClose}>
					Close
				</button>
			</div>
		</Modal>
	);
}
