import { useEffect, useState } from 'react';
import { useFocusOnOpen } from '../hooks/useFocusOnOpen';
import { useRefreshParticipant } from '../hooks/useParticipantMutations';
import type { DiscardItem, RefreshChanges } from '../types/participants';
import type { UserRef } from '../types/reviews';
import { peopleErrorMessage } from '../utils/peopleErrors';
import {
	DISCARD_WORD,
	canTypeDiscard,
	discardIds,
	discardLine,
	isUpToDate,
	parseDiscardDetails,
	refreshSummary,
} from '../utils/participants';
import { Alert, TextField } from './FormControls';
import { Modal } from './Modal';

type Step = 'intro' | 'confirm' | 'done';

interface RefreshParticipantDialogProps {
	cycleId: number;
	person: UserRef;
	onClose: () => void;
}

/**
 * PART-4 in two calls (4.6 of the design). The first sends nothing and the server says what it would discard.
 * The second sends exactly the ids the admin has seen. Nothing is dropped without a typed yes (U24).
 */
export function RefreshParticipantDialog({ cycleId, person, onClose }: RefreshParticipantDialogProps) {
	const refresh = useRefreshParticipant(cycleId, person.id);
	const [step, setStep] = useState<Step>('intro');
	const [discard, setDiscard] = useState<DiscardItem[]>([]);
	const [listChanged, setListChanged] = useState(false);
	const [typed, setTyped] = useState('');
	const [changes, setChanges] = useState<RefreshChanges | null>(null);
	const [error, setError] = useState<string | null>(null);
	const primaryRef = useFocusOnOpen<HTMLButtonElement>();

	// The button that had the focus is gone when the step changes. Put the focus on the new primary button.
	useEffect(() => {
		if (step === 'done') primaryRef.current?.focus();
	}, [step, primaryRef]);

	function run(ids?: number[]) {
		setError(null);
		refresh.mutate(
			{ discardAssignmentIds: ids },
			{
				onSuccess: (response) => {
					setChanges(response.changes);
					setStep('done');
				},
				onError: (err) => {
					const items = parseDiscardDetails(err);
					if (items) {
						// A second 409 means the data moved while the admin was reading (P7).
						setListChanged(ids !== undefined);
						setDiscard(items);
						setTyped('');
						setStep('confirm');
					} else {
						setError(peopleErrorMessage(err));
					}
				},
			},
		);
	}

	const pending = refresh.isPending;

	return (
		<Modal title={`Refresh ${person.name}`} onClose={onClose}>
			{step === 'intro' && (
				<div className="form">
					<p>
						This copies the current department and manager of {person.name} into this cycle. Nothing else changes.
						Their self review is kept.
					</p>
					<p className="muted small">
						If the manager changed, the manager and upward reviews move to the new manager. Peer reviews that no longer
						fit are removed. You see the list before anything started or submitted is discarded.
					</p>
					{error && <Alert>{error}</Alert>}
					<div className="form__actions">
						<button type="button" className="button" onClick={onClose} disabled={pending}>
							Cancel
						</button>
						<button
							ref={primaryRef}
							type="button"
							className="button button--primary"
							onClick={() => run()}
							disabled={pending}
						>
							{pending ? 'Checking…' : 'Refresh now'}
						</button>
					</div>
				</div>
			)}

			{step === 'confirm' && (
				<form
					className="form"
					noValidate
					onSubmit={(e) => {
						e.preventDefault();
						if (canTypeDiscard(typed) && !pending) run(discardIds(discard));
					}}
				>
					{listChanged && <Alert kind="info">The list changed while you were reading. Check it again.</Alert>}
					<p>
						<strong>These reviews will be discarded.</strong> The work in them cannot be recovered.
					</p>
					<ul className="discard-list">
						{discard.map((item) => (
							<li key={item.assignmentId}>{discardLine(item)}</li>
						))}
					</ul>
					<TextField
						label={`Type ${DISCARD_WORD} to continue`}
						value={typed}
						onChange={(e) => setTyped(e.target.value)}
						autoComplete="off"
						spellCheck={false}
						autoFocus
					/>
					{error && <Alert>{error}</Alert>}
					<div className="form__actions">
						<button type="button" className="button" onClick={onClose} disabled={pending}>
							Cancel
						</button>
						<button type="submit" className="button button--danger" disabled={!canTypeDiscard(typed) || pending}>
							{pending ? 'Refreshing…' : 'Discard and refresh'}
						</button>
					</div>
				</form>
			)}

			{step === 'done' && changes && (
				<div className="form">
					{isUpToDate(changes) ? (
						<Alert kind="info">Already up to date. Nothing was changed.</Alert>
					) : (
						<Alert kind="success">
							<strong>Refreshed.</strong>
							<ul className="discard-list">
								{refreshSummary(changes).map((line) => (
									<li key={line}>{line}</li>
								))}
							</ul>
						</Alert>
					)}
					<div className="form__actions">
						<button ref={primaryRef} type="button" className="button button--primary" onClick={onClose}>
							Close
						</button>
					</div>
				</div>
			)}
		</Modal>
	);
}
