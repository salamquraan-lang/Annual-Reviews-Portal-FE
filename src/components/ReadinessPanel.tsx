import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useCycleReadiness } from '../hooks/useCycles';
import { Alert } from './FormControls';
import { LeftOutPeople } from './LeftOutPeople';

interface ReadinessPanelProps {
	cycleId: number;
}

export function ReadinessPanel({ cycleId }: ReadinessPanelProps) {
	const { data, isPending, isError, error, isFetching, refetch } = useCycleReadiness(
		cycleId,
		true,
	);

	if (isError && error instanceof ApiError && error.code === 'CYCLE_INVALID_STATUS') return null;

	return (
		<section className="card readiness-card" aria-labelledby="readiness-heading">
			<h2 id="readiness-heading">Readiness</h2>

			{isPending && <p className="muted">Checking readiness…</p>}

			{isError && (
				<Alert>{error instanceof ApiError ? error.message : 'Could not check readiness.'}</Alert>
			)}

			{data &&
				!isError &&
				(data.ready ? (
					<Alert kind="success">No problems found. This cycle can be opened.</Alert>
				) : (
					<Alert>
						This cycle is not ready to open.
						{data.problems.length > 0 && (
							<ul>
								{data.problems.map((problem, index) => (
									<li key={index}>{problem.message}</li>
								))}
							</ul>
						)}
					</Alert>
				))}

			{data && !isError && <LeftOutPeople readiness={data} />}

			<div className="readiness-card__actions">
				<Link className="button" to={`/cycles/${cycleId}/templates`}>
					Review forms
				</Link>
				<button type="button" className="button" onClick={() => refetch()} disabled={isFetching}>
					{isFetching ? 'Checking…' : 'Check again'}
				</button>
			</div>
		</section>
	);
}
