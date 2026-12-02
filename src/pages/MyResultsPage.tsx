import { Link } from 'react-router-dom';
import { useMyResults } from '../hooks/useScoring';
import { errorMessage } from '../utils/questionBank';
import { formatPercent, formatScore } from '../utils/scoring';

/** SCR-8 and RWD-12: my results in finalized cycles, newest first, with my approved reward. */
export function MyResultsPage() {
	const { data, isPending, isError, error } = useMyResults();

	return (
		<>
			<div className="page-header">
				<h1>My results</h1>
			</div>
			<p className="page-intro muted">Your results appear here once HR finalizes a review cycle.</p>

			{isPending && <p className="state-message">Loading your results…</p>}
			{isError && <p className="state-message state-message--error">{errorMessage(error, 'Could not load your results.')}</p>}

			{data && (
				<div className="table-wrap">
					<table className="table">
						<thead>
							<tr>
								<th scope="col">Cycle</th>
								<th scope="col">Year</th>
								<th scope="col">Final score</th>
								<th scope="col">Reward</th>
							</tr>
						</thead>
						<tbody>
							{data.items.length === 0 ? (
								<tr>
									<td colSpan={4} className="table__empty">
										<p>You have no results yet.</p>
									</td>
								</tr>
							) : (
								data.items.map((item) => (
									<tr key={item.cycle.id}>
										<td>
											<Link to={`/my-results/${item.cycle.id}`}>{item.cycle.name}</Link>
										</td>
										<td>{item.year}</td>
										<td className="table__strong">{formatScore(item.finalScore)}</td>
										<td>
											{item.reward ? (
												`${formatPercent(item.reward.raisePct)} raise, ${formatPercent(item.reward.bonusPct)} bonus`
											) : (
												<span className="muted">—</span>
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
	);
}
