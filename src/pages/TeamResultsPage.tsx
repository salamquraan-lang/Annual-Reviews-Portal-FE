import { useState } from 'react';
import { Badge } from '../components/Badge';
import { Alert } from '../components/FormControls';
import { Modal } from '../components/Modal';
import { CriteriaScores, TypeScoresTable } from '../components/ScoreBreakdown';
import { useMyResults, useTeamResult, useTeamResults } from '../hooks/useScoring';
import { errorMessage } from '../utils/questionBank';
import { formatScore } from '../utils/scoring';

function TeamMemberModal({ cycleId, userId, name, onClose }: { cycleId: number; userId: number; name: string; onClose: () => void }) {
	const { data, isPending, isError, error } = useTeamResult(cycleId, userId);
	return (
		<Modal title={name} onClose={onClose}>
			{isPending && <p className="muted">Loading the result…</p>}
			{isError && <Alert>{errorMessage(error, 'Could not load the result.')}</Alert>}
			{data && (
				<div className="result-detail">
					<dl className="details">
						<dt>Final score</dt>
						<dd className="table__strong">{formatScore(data.finalScore)}</dd>
					</dl>
					{data.finalScore === null && <Alert kind="info">This person has no result in this cycle.</Alert>}
					<h3>Review types</h3>
					<TypeScoresTable types={data.reviewTypes} />
					<h3>Criteria</h3>
					<CriteriaScores criteria={data.criteria} />
				</div>
			)}
		</Modal>
	);
}

/**
 * SCR-9 and SCR-10: a manager's direct reports in a finalized cycle. The cycles to choose from are
 * the finalized cycles the manager has a result in.
 */
export function TeamResultsPage() {
	const cycles = useMyResults();
	const [chosen, setChosen] = useState<number | null>(null);
	const cycleId = chosen ?? cycles.data?.items[0]?.cycle.id ?? null;
	const team = useTeamResults(cycleId);
	const [selected, setSelected] = useState<{ id: number; name: string } | null>(null);

	return (
		<>
			<div className="page-header">
				<h1>My team</h1>
			</div>
			<p className="page-intro muted">
				The results of the people who reported to you in a finalized cycle. Comments are not shown here.
			</p>

			{cycles.isPending && <p className="state-message">Loading cycles…</p>}
			{cycles.isError && (
				<p className="state-message state-message--error">{errorMessage(cycles.error, 'Could not load the cycles.')}</p>
			)}
			{cycles.data && cycles.data.items.length === 0 && (
				<p className="state-message">There are no finalized cycles with results yet.</p>
			)}

			{cycles.data && cycles.data.items.length > 0 && cycleId !== null && (
				<>
					<div className="toolbar">
						<label className="toolbar__field">
							Cycle
							<select value={cycleId} onChange={(e) => setChosen(Number(e.target.value))}>
								{cycles.data.items.map((item) => (
									<option key={item.cycle.id} value={item.cycle.id}>
										{item.cycle.name}
									</option>
								))}
							</select>
						</label>
					</div>

					{team.isPending && <p className="state-message">Loading your team…</p>}
					{team.isError && (
						<p className="state-message state-message--error">{errorMessage(team.error, 'Could not load your team.')}</p>
					)}
					{team.data && (
						<div className="table-wrap">
							<table className="table">
								<thead>
									<tr>
										<th scope="col">Name</th>
										<th scope="col">Final score</th>
									</tr>
								</thead>
								<tbody>
									{team.data.items.length === 0 ? (
										<tr>
											<td colSpan={2} className="table__empty">
												<p>Nobody reported to you in this cycle.</p>
											</td>
										</tr>
									) : (
										team.data.items.map((item) => (
											<tr key={item.user.id}>
												<td>
													<button
														type="button"
														className="link-button"
														onClick={() => setSelected({ id: item.user.id, name: item.user.name })}
													>
														{item.user.name}
													</button>
												</td>
												<td>
													{item.finalScore === null ? (
														<Badge tone="warning">No result</Badge>
													) : (
														<span className="table__strong">{formatScore(item.finalScore)}</span>
													)}
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					)}
				</>
			)}

			{selected && cycleId !== null && (
				<TeamMemberModal
					cycleId={cycleId}
					userId={selected.id}
					name={selected.name}
					onClose={() => setSelected(null)}
				/>
			)}
		</>
	);
}
