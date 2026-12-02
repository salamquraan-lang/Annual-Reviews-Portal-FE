import { Link } from 'react-router-dom';
import { CycleGate } from '../components/CycleGate';
import { ScoreWeightsCard } from '../components/ScoreWeightsCard';

const STATUS_TEXT = {
	draft: 'Results are calculated when the cycle closes.',
	open: 'Results are calculated when the cycle closes.',
	closed:
		'Scores were calculated when the cycle closed. You can adjust them until the cycle is finalized. Employees see them after that.',
	finalized: 'The results are final. Employees can see them.',
} as const;

/** One cycle's score weights, with a link to its results. Rewards have their own page. */
export function CycleScoringPage() {
	return (
		<CycleGate title="Scoring" back={{ to: '/scoring', label: 'Back to scoring' }}>
			{(cycle) => (
				<div className="card-stack">
					<section className="card" aria-labelledby="cycle-results-heading">
						<h2 id="cycle-results-heading">Results</h2>
						<p className="muted small">{STATUS_TEXT[cycle.status]}</p>
						{(cycle.status === 'closed' || cycle.status === 'finalized') && (
							<div className="form__actions form__actions--start">
								<Link className="button button--primary" to={`/scoring/${cycle.id}/results`}>
									View results
								</Link>
							</div>
						)}
					</section>
					<ScoreWeightsCard cycleId={cycle.id} />
				</div>
			)}
		</CycleGate>
	);
}
