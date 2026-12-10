import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useProposal, useProposalAction } from '../hooks/useRewards';
import type { ProposalAction } from '../hooks/useRewards';
import { PROPOSAL_STATUS_LABELS } from '../types/rewards';
import type { ProposalAdjustInput, ProposalDetail } from '../types/rewards';
import { errorMessage } from '../utils/questionBank';
import {
	BONUS_ERROR,
	formatAmount,
	formatDateTime,
	formatReward,
	formatScore,
	MAX_BONUS,
	MAX_RAISE,
	parseAmount,
	RAISE_ERROR,
	reasonError,
	REASON_MAX_LENGTH,
} from '../utils/scoring';
import { Alert, TextField } from './FormControls';
import { Modal } from './Modal';
import { ProposalStatusBadge } from './ProposalStatusBadge';

type Mode = 'view' | 'adjust' | 'reverse';

interface ProposalModalProps {
	cycleId: number;
	proposalId: number;
	userName: string;
	onClose: () => void;
}

function bandText(proposal: ProposalDetail): string {
	const { band } = proposal;
	return `${formatScore(band.minScore)} to ${formatScore(band.maxScore)}: ${formatReward(band.raiseAmount, band.bonusAmount)}`;
}

/** RWD-7 to RWD-11: one proposal, and adjusting, approving, rejecting or reversing it. */
export function ProposalModal({ cycleId, proposalId, userName, onClose }: ProposalModalProps) {
	const { data, isPending, isError, error } = useProposal(cycleId, proposalId);
	const action = useProposalAction(cycleId, proposalId);
	const [mode, setMode] = useState<Mode>('view');
	const [raiseText, setRaiseText] = useState('');
	const [bonusText, setBonusText] = useState('');
	const [reason, setReason] = useState('');
	const [errors, setErrors] = useState<{ raise?: string; bonus?: string; reason?: string; form?: string }>({});
	const formRef = useRef<HTMLFormElement>(null);

	useEffect(() => {
		if (mode !== 'view') formRef.current?.querySelector<HTMLElement>('input, textarea')?.focus();
	}, [mode]);

	function start(next: Mode) {
		if (!data) return;
		setRaiseText(String(data.raiseAmount));
		setBonusText(String(data.bonusAmount));
		setReason('');
		setErrors({});
		action.reset();
		setMode(next);
	}

	function perform(next: ProposalAction) {
		action.mutate(next, { onSuccess: () => setMode('view') });
	}

	function onSubmit(e: FormEvent) {
		e.preventDefault();
		if (!data) return;
		const found: typeof errors = { reason: reasonError(reason) ?? undefined };
		if (mode === 'reverse') {
			setErrors(found);
			if (!found.reason) perform({ kind: 'reverse', reason: reason.trim() });
			return;
		}
		const raiseAmount = parseAmount(raiseText, MAX_RAISE);
		const bonusAmount = parseAmount(bonusText, MAX_BONUS);
		if (raiseAmount === null) found.raise = RAISE_ERROR;
		if (bonusAmount === null) found.bonus = BONUS_ERROR;
		const input: ProposalAdjustInput = { reason: reason.trim() };
		if (raiseAmount !== null && raiseAmount !== data.raiseAmount) input.raiseAmount = raiseAmount;
		if (bonusAmount !== null && bonusAmount !== data.bonusAmount) input.bonusAmount = bonusAmount;
		if (!found.raise && !found.bonus && input.raiseAmount === undefined && input.bonusAmount === undefined) {
			found.form = 'Change the raise, the bonus or both.';
		}
		setErrors(found);
		if (Object.values(found).some(Boolean)) return;
		perform({ kind: 'adjust', input });
	}

	return (
		<Modal title={`Reward proposal: ${userName}`} onClose={onClose}>
			{isPending && <p className="muted">Loading the proposal…</p>}
			{isError && <Alert>{errorMessage(error, 'Could not load the proposal.')}</Alert>}

			{data && (
				<div className="result-detail">
					<dl className="details">
						<dt>Status</dt>
						<dd>
							<ProposalStatusBadge status={data.status} />
						</dd>
						<dt>Department</dt>
						<dd>{data.department.name}</dd>
						<dt>Final score</dt>
						<dd className="table__strong">{formatScore(data.finalScore)}</dd>
						<dt>Band</dt>
						<dd>{bandText(data)}</dd>
						<dt>Raise / month</dt>
						<dd>
							{formatAmount(data.raiseAmount)}
							{data.raiseAmount !== data.band.raiseAmount && <span className="muted"> (band: {formatAmount(data.band.raiseAmount)})</span>}
						</dd>
						<dt>Bonus</dt>
						<dd>
							{formatAmount(data.bonusAmount)}
							{data.bonusAmount !== data.band.bonusAmount && <span className="muted"> (band: {formatAmount(data.band.bonusAmount)})</span>}
						</dd>
						{data.reason && (
							<>
								<dt>Last reason</dt>
								<dd>{data.reason}</dd>
							</>
						)}
						{data.adjustedBy && data.adjustedAt && (
							<>
								<dt>Adjusted</dt>
								<dd>
									by {data.adjustedBy.name} on {formatDateTime(data.adjustedAt)}
								</dd>
							</>
						)}
						{data.decidedBy && data.decidedAt && (
							<>
								<dt>{PROPOSAL_STATUS_LABELS[data.status]}</dt>
								<dd>
									by {data.decidedBy.name} on {formatDateTime(data.decidedAt)}
								</dd>
							</>
						)}
					</dl>

					{mode === 'view' && action.isError && (
						<Alert>{errorMessage(action.error, 'Could not save the change.')}</Alert>
					)}

					{mode === 'view' && (
						<div className="form__actions">
							{data.status === 'proposed' ? (
								<>
									<button type="button" className="button" onClick={() => start('adjust')} disabled={action.isPending}>
										Adjust
									</button>
									<button
										type="button"
										className="button button--danger"
										onClick={() => perform({ kind: 'reject' })}
										disabled={action.isPending}
									>
										Reject
									</button>
									<button
										type="button"
										className="button button--primary"
										onClick={() => perform({ kind: 'approve' })}
										disabled={action.isPending}
									>
										{action.isPending ? 'Saving…' : 'Approve'}
									</button>
								</>
							) : (
								<button type="button" className="button" onClick={() => start('reverse')}>
									Reverse decision
								</button>
							)}
						</div>
					)}

					{mode !== 'view' && (
						<form ref={formRef} className="form adjust-form" onSubmit={onSubmit} noValidate>
							<h3>{mode === 'adjust' ? 'Adjust the reward' : 'Reverse the decision'}</h3>
							{mode === 'reverse' && (
								<p className="muted small">The proposal goes back to proposed, so it can be decided again.</p>
							)}
							{mode === 'adjust' && (
								<div className="form__row">
									<TextField
										label="Raise (₪ / month)"
										inputMode="numeric"
										value={raiseText}
										error={errors.raise}
										onChange={(e) => setRaiseText(e.target.value)}
									/>
									<TextField
										label="Bonus (₪)"
										inputMode="numeric"
										value={bonusText}
										error={errors.bonus}
										onChange={(e) => setBonusText(e.target.value)}
									/>
								</div>
							)}
							<div className={`field${errors.reason ? ' field--error' : ''}`}>
								<label htmlFor="proposal-reason">Reason</label>
								<textarea
									id="proposal-reason"
									rows={3}
									maxLength={REASON_MAX_LENGTH}
									value={reason}
									aria-invalid={Boolean(errors.reason)}
									onChange={(e) => setReason(e.target.value)}
								/>
								{errors.reason && (
									<p className="field__error" role="alert">
										{errors.reason}
									</p>
								)}
							</div>
							{errors.form && <Alert>{errors.form}</Alert>}
							{action.isError && <Alert>{errorMessage(action.error, 'Could not save the change.')}</Alert>}
							<div className="form__actions">
								<button type="button" className="button" onClick={() => setMode('view')} disabled={action.isPending}>
									Cancel
								</button>
								<button type="submit" className="button button--primary" disabled={action.isPending}>
									{action.isPending ? 'Saving…' : mode === 'adjust' ? 'Save adjustment' : 'Reverse decision'}
								</button>
							</div>
						</form>
					)}
				</div>
			)}
		</Modal>
	);
}
