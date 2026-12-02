import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAdjustResult, useResult } from '../hooks/useScoring';
import type { CycleStatus } from '../types/cycles';
import { SCORE_GROUP_LABELS } from '../types/scoring';
import { errorMessage } from '../utils/questionBank';
import { formatDateTime, formatScore, parseScore, reasonError, REASON_MAX_LENGTH } from '../utils/scoring';
import { Alert, TextField } from './FormControls';
import { Modal } from './Modal';
import { CriteriaScores, TypeScoresTable } from './ScoreBreakdown';

interface ResultDetailModalProps {
	cycleId: number;
	cycleStatus: CycleStatus;
	userId: number;
	userName: string;
	onClose: () => void;
}

/** SCR-5 and SCR-6: one person's breakdown, and HR's adjustment while the cycle is closed. */
export function ResultDetailModal({ cycleId, cycleStatus, userId, userName, onClose }: ResultDetailModalProps) {
	const { data, isPending, isError, error } = useResult(cycleId, userId);
	const adjust = useAdjustResult(cycleId, userId);
	const [editing, setEditing] = useState(false);
	const [scoreText, setScoreText] = useState('');
	const [reason, setReason] = useState('');
	const [errors, setErrors] = useState<{ score?: string; reason?: string }>({});
	const formRef = useRef<HTMLFormElement>(null);

	useEffect(() => {
		if (editing) formRef.current?.querySelector('input')?.focus();
	}, [editing]);

	function startEditing() {
		setScoreText(data?.finalScore != null ? data.finalScore.toFixed(2) : '');
		setReason(data?.adjustment?.reason ?? '');
		setErrors({});
		adjust.reset();
		setEditing(true);
	}

	function onSubmit(e: FormEvent) {
		e.preventDefault();
		const score = parseScore(scoreText);
		const found = {
			score: score === null ? 'A score from 1.00 to 5.00, with at most 2 decimals.' : undefined,
			reason: reasonError(reason) ?? undefined,
		};
		setErrors(found);
		if (score === null || found.reason) return;
		adjust.mutate({ score, reason: reason.trim() }, { onSuccess: () => setEditing(false) });
	}

	const canAdjust = cycleStatus === 'closed' && data?.finalScore != null;

	return (
		<Modal title={userName} onClose={onClose}>
			{isPending && <p className="muted">Loading the result…</p>}
			{isError && <Alert>{errorMessage(error, 'Could not load the result.')}</Alert>}

			{data && (
				<div className="result-detail">
					<dl className="details">
						<dt>Department</dt>
						<dd>{data.department.name}</dd>
						<dt>Manager</dt>
						<dd>{data.manager?.name ?? '—'}</dd>
						<dt>Group</dt>
						<dd>{SCORE_GROUP_LABELS[data.group]}</dd>
						<dt>Calculated score</dt>
						<dd>{formatScore(data.calculatedScore)}</dd>
						<dt>Final score</dt>
						<dd className="table__strong">{formatScore(data.finalScore)}</dd>
					</dl>

					{data.finalScore === null && (
						<Alert kind="info">
							No review type had enough responses, so this person has no result and gets no reward proposal.
						</Alert>
					)}

					{data.adjustment && (
						<Alert kind="info">
							Adjusted from {formatScore(data.calculatedScore)} to {formatScore(data.adjustment.score)} by{' '}
							{data.adjustment.adjustedBy.name} on {formatDateTime(data.adjustment.adjustedAt)}.
							<br />
							Reason: {data.adjustment.reason}
						</Alert>
					)}

					<h3>Review types</h3>
					<TypeScoresTable types={data.reviewTypes} detailed />

					<h3>Criteria</h3>
					<CriteriaScores criteria={data.criteria} />

					{canAdjust && !editing && (
						<div className="form__actions">
							<button type="button" className="button button--primary" onClick={startEditing}>
								{data.adjustment ? 'Change adjustment' : 'Adjust score'}
							</button>
						</div>
					)}

					{canAdjust && editing && (
						<form ref={formRef} className="form adjust-form" onSubmit={onSubmit} noValidate>
							<h3>Adjust the final score</h3>
							<TextField
								label="New final score"
								inputMode="decimal"
								placeholder="1.00 to 5.00"
								value={scoreText}
								error={errors.score}
								onChange={(e) => setScoreText(e.target.value)}
							/>
							<div className={`field${errors.reason ? ' field--error' : ''}`}>
								<label htmlFor="adjust-reason">Reason</label>
								<textarea
									id="adjust-reason"
									rows={3}
									maxLength={REASON_MAX_LENGTH}
									value={reason}
									aria-invalid={Boolean(errors.reason)}
									onChange={(e) => setReason(e.target.value)}
								/>
								{errors.reason ? (
									<p className="field__error" role="alert">
										{errors.reason}
									</p>
								) : (
									<p className="field__hint">Kept with the result and shown to other admins.</p>
								)}
							</div>
							{adjust.isError && <Alert>{errorMessage(adjust.error, 'Could not save the adjustment.')}</Alert>}
							<div className="form__actions">
								<button type="button" className="button" onClick={() => setEditing(false)} disabled={adjust.isPending}>
									Cancel
								</button>
								<button type="submit" className="button button--primary" disabled={adjust.isPending}>
									{adjust.isPending ? 'Saving…' : 'Save adjustment'}
								</button>
							</div>
						</form>
					)}
				</div>
			)}
		</Modal>
	);
}
