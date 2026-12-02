import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useProposal, useProposalAction } from '../hooks/useRewards';
import type { ProposalAction } from '../hooks/useRewards';
import { PROPOSAL_STATUS_LABELS } from '../types/rewards';
import type { ProposalAdjustInput, ProposalDetail } from '../types/rewards';
import { errorMessage } from '../utils/questionBank';
import { formatDateTime, formatPercent, formatScore, parsePercent, reasonError, REASON_MAX_LENGTH } from '../utils/scoring';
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
	return `${formatScore(band.minScore)} to ${formatScore(band.maxScore)}: ${formatPercent(band.raisePct)} raise, ${formatPercent(band.bonusPct)} bonus`;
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
		setRaiseText(String(data.raisePct));
		setBonusText(String(data.bonusPct));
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
		const raisePct = parsePercent(raiseText);
		const bonusPct = parsePercent(bonusText);
		const percentError = 'A percentage from 0 to 999.99, with at most 2 decimals.';
		if (raisePct === null) found.raise = percentError;
		if (bonusPct === null) found.bonus = percentError;
		const input: ProposalAdjustInput = { reason: reason.trim() };
		if (raisePct !== null && raisePct !== data.raisePct) input.raisePct = raisePct;
		if (bonusPct !== null && bonusPct !== data.bonusPct) input.bonusPct = bonusPct;
		if (!found.raise && !found.bonus && input.raisePct === undefined && input.bonusPct === undefined) {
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
						<dt>Raise</dt>
						<dd>
							{formatPercent(data.raisePct)}
							{data.raisePct !== data.band.raisePct && <span className="muted"> (band: {formatPercent(data.band.raisePct)})</span>}
						</dd>
						<dt>Bonus</dt>
						<dd>
							{formatPercent(data.bonusPct)}
							{data.bonusPct !== data.band.bonusPct && <span className="muted"> (band: {formatPercent(data.band.bonusPct)})</span>}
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
										label="Raise (%)"
										inputMode="decimal"
										value={raiseText}
										error={errors.raise}
										onChange={(e) => setRaiseText(e.target.value)}
									/>
									<TextField
										label="Bonus (%)"
										inputMode="decimal"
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
