import { useSearchParams } from 'react-router-dom';
import { CycleStatusBadge } from '../components/CycleStatusBadge';
import { RewardBandsCard } from '../components/RewardBandsCard';
import { RewardProposalsSection } from '../components/RewardProposalsSection';
import { useCycles } from '../hooks/useCycles';
import { CYCLE_STATUS_LABELS } from '../types/cycles';
import { errorMessage } from '../utils/questionBank';
import { parseIdParam } from '../utils/scoring';

// The server's largest page. Newest cycles come first.
const CYCLE_LIMIT = 100;

/**
 * RWD-1 to RWD-11: pick a cycle, then edit its reward bands and decide its reward proposals.
 * The chosen cycle is kept in the address (?cycle=), so a reload or a shared link opens it again.
 */
export function RewardsPage() {
	const { data, isPending, isError, error } = useCycles({ pageSize: CYCLE_LIMIT });
	const [searchParams, setSearchParams] = useSearchParams();
	const wanted = parseIdParam(searchParams.get('cycle'));
	const cycles = data?.items ?? [];
	const cycle = cycles.find((item) => item.id === wanted) ?? cycles[0];

	return (
		<>
			<div className="page-header">
				<h1>Rewards</h1>
			</div>
			<p className="page-intro muted">
				Each cycle has its own reward bands. When a cycle is finalized, everyone with a result gets a reward
				proposal from the band their final score falls in.
			</p>

			{isPending && <p className="state-message">Loading cycles…</p>}
			{isError && <p className="state-message state-message--error">{errorMessage(error, 'Could not load cycles.')}</p>}
			{data && cycles.length === 0 && <p className="state-message">There are no cycles yet.</p>}

			{cycle && (
				<>
					<div className="toolbar">
						<label className="toolbar__field">
							Cycle
							<select
								value={cycle.id}
								onChange={(e) => setSearchParams({ cycle: e.target.value }, { replace: true })}
							>
								{cycles.map((item) => (
									<option key={item.id} value={item.id}>
										{item.name} ({CYCLE_STATUS_LABELS[item.status]})
									</option>
								))}
							</select>
						</label>
						<CycleStatusBadge status={cycle.status} />
					</div>

					<div className="card-stack">
						<RewardBandsCard key={`bands-${cycle.id}`} cycleId={cycle.id} />
						<RewardProposalsSection key={`proposals-${cycle.id}`} cycle={cycle} />
					</div>
				</>
			)}
		</>
	);
}
