import { useState } from 'react';
import { useDeleteBand, useRewardBands } from '../hooks/useRewards';
import type { Band } from '../types/rewards';
import { errorMessage } from '../utils/questionBank';
import { formatAmount, formatScore, MAX_SCORE } from '../utils/scoring';
import { BandFormModal } from './BandFormModal';
import { ConfirmDialog } from './ConfirmDialog';
import { Alert } from './FormControls';

type Dialog = { kind: 'add' } | { kind: 'edit'; band: Band } | { kind: 'delete'; band: Band } | null;

function rangeText(band: Band): string {
	const end = band.maxScore === MAX_SCORE ? `${formatScore(MAX_SCORE)} (included)` : formatScore(band.maxScore);
	return `${formatScore(band.minScore)} to ${end}`;
}

interface RewardBandsCardProps {
	cycleId: number;
}

/** RWD-1 to RWD-4: the raise and bonus for each range of final scores. */
export function RewardBandsCard({ cycleId }: RewardBandsCardProps) {
	const { data, isPending, isError, error } = useRewardBands(cycleId);
	const remove = useDeleteBand(cycleId);
	const [dialog, setDialog] = useState<Dialog>(null);

	const editable = data?.editable ?? false;

	return (
		<section className="card" aria-labelledby="reward-bands-heading">
			<div className="card__header">
				<h2 id="reward-bands-heading">Reward bands</h2>
				{editable && (
					<button type="button" className="button" onClick={() => setDialog({ kind: 'add' })}>
						Add band
					</button>
				)}
			</div>
			<p className="muted small">
				The raise and bonus each final score earns, in shekels. People with the manager role get the manager
				amounts; everyone else gets the employee amounts. A raise is added to the monthly salary; a bonus is paid
				once. Scores are out of 10. The bands must cover 2.00 to 10.00 with no gaps or
				overlaps before the cycle can be finalized.
				{!editable && data && ' The cycle is finalized, so the bands cannot change any more.'}
			</p>

			{isPending && <p className="muted">Loading bands…</p>}
			{isError && <Alert>{errorMessage(error, 'Could not load the reward bands.')}</Alert>}

			{data && (
				<>
					{data.problems.length > 0 && (
						<Alert kind="info">
							{editable ? 'Fix these before finalizing:' : 'Problems:'}
							<ul>
								{data.problems.map((problem) => (
									<li key={`${problem.code}-${problem.message}`}>{problem.message}</li>
								))}
							</ul>
						</Alert>
					)}

					<div className="table-wrap">
						<table className="table">
							<thead>
								<tr>
									<th scope="col">Final score</th>
									<th scope="col">Manager raise / month</th>
									<th scope="col">Manager bonus</th>
									<th scope="col">Employee raise / month</th>
									<th scope="col">Employee bonus</th>
									{editable && (
										<th scope="col">
											<span className="visually-hidden">Actions</span>
										</th>
									)}
								</tr>
							</thead>
							<tbody>
								{data.items.length === 0 ? (
									<tr>
										<td colSpan={editable ? 6 : 5} className="table__empty">
											<p>No bands yet.</p>
										</td>
									</tr>
								) : (
									data.items.map((band) => (
										<tr key={band.id}>
											<td>{rangeText(band)}</td>
											<td>{formatAmount(band.managerRaiseAmount)}</td>
											<td>{formatAmount(band.managerBonusAmount)}</td>
											<td>{formatAmount(band.employeeRaiseAmount)}</td>
											<td>{formatAmount(band.employeeBonusAmount)}</td>
											{editable && (
												<td className="table__actions">
													<button
														type="button"
														className="button"
														aria-label={`Edit band ${rangeText(band)}`}
														onClick={() => setDialog({ kind: 'edit', band })}
													>
														Edit
													</button>
													<button
														type="button"
														className="button button--danger"
														aria-label={`Delete band ${rangeText(band)}`}
														onClick={() => {
															remove.reset();
															setDialog({ kind: 'delete', band });
														}}
													>
														Delete
													</button>
												</td>
											)}
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				</>
			)}

			{dialog?.kind === 'add' && <BandFormModal cycleId={cycleId} onClose={() => setDialog(null)} />}
			{dialog?.kind === 'edit' && (
				<BandFormModal cycleId={cycleId} band={dialog.band} onClose={() => setDialog(null)} />
			)}
			{dialog?.kind === 'delete' && (
				<ConfirmDialog
					title="Delete reward band"
					confirmLabel="Delete band"
					busyLabel="Deleting…"
					danger
					isPending={remove.isPending}
					error={remove.isError ? errorMessage(remove.error, 'Could not delete the band.') : undefined}
					onConfirm={() => remove.mutate(dialog.band.id, { onSuccess: () => setDialog(null) })}
					onClose={() => setDialog(null)}
				>
					<p>
						Delete the band for final scores {rangeText(dialog.band)}? The scores it covered will have no band
						until another band covers them.
					</p>
				</ConfirmDialog>
			)}
		</section>
	);
}
