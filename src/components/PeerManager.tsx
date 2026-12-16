import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRemovePeer } from '../hooks/usePeers';
import type { PeerItem } from '../types/participants';
import type { UserRef } from '../types/reviews';
import { PEER_HELP, canRemovePeer, peerSummary, peerWarning, removeNeedsConfirm, submittedCount } from '../utils/peers';
import { peopleErrorMessage } from '../utils/peopleErrors';
import { AddPeerModal } from './AddPeerModal';
import { Alert } from './FormControls';
import { ConfirmDialog } from './ConfirmDialog';
import { PeerCountBadge } from './PeerCountBadge';
import { ReviewStatusBadge } from './ReviewStatusBadge';

interface PeerManagerProps {
	cycleId: number;
	reviewee: UserRef;
	peers: PeerItem[];
	/** The page decides (E14): the cycle is open, and the person is not the signed-in admin. */
	canChange: boolean;
	/** Said instead of the buttons when canChange is false (U25). */
	readOnlyReason: string;
	showDepartmentFilter: boolean;
}

/** The peers of one person, with Add and Remove. The server judges every change (E13). */
export function PeerManager({ cycleId, reviewee, peers, canChange, readOnlyReason, showDepartmentFilter }: PeerManagerProps) {
	const [adding, setAdding] = useState(false);
	const [confirming, setConfirming] = useState<PeerItem | null>(null);
	const [message, setMessage] = useState<string | null>(null);
	const remove = useRemovePeer(cycleId, reviewee.id);
	const removingId = remove.isPending ? remove.variables : undefined;

	function doRemove(item: PeerItem) {
		setMessage(null);
		remove.mutate(item.peer.id, {
			onSuccess: () => {
				setMessage(`Removed ${item.peer.name}.`);
				setConfirming(null);
			},
		});
	}

	function startRemove(item: PeerItem) {
		if (removeNeedsConfirm(item.status)) {
			remove.reset();
			setConfirming(item);
		} else {
			doRemove(item);
		}
	}

	const warning = peerWarning(peers.length);
	// An error from a removal that had no dialog shows here. The dialog shows its own.
	const listError = remove.isError && confirming === null ? peopleErrorMessage(remove.error) : null;

	return (
		<section className="card people-card" aria-labelledby="peers-heading">
			<div className="peer-header">
				<h2 id="peers-heading">Peers</h2>
				<span className="muted small">{peerSummary(peers.length, submittedCount(peers))}</span>
				<PeerCountBadge chosen={peers.length} />
			</div>

			{warning && <p className="muted small">{PEER_HELP}</p>}

			<div aria-live="polite">{message && <Alert kind="success">{message}</Alert>}</div>
			{listError && <Alert>{listError}</Alert>}

			{peers.length === 0 ? (
				<p className="muted">No peers chosen yet.</p>
			) : (
				<ul className="peer-list">
					{peers.map((item) => (
						<li key={item.assignmentId} className="peer-row">
							<div className="peer-row__main">
								<span className="peer-row__name">{item.peer.name}</span>
								<ReviewStatusBadge status={item.status} overdue={false} />
							</div>
							<div className="peer-row__actions">
								{item.status === 'submitted' && (
									<Link
										to={`/reviews/${item.assignmentId}`}
										className="button"
										aria-label={`Read the review by ${item.peer.name}`}
									>
										Read
									</Link>
								)}
								{canChange &&
									(canRemovePeer(item.status) ? (
										<button
											type="button"
											className="button"
											aria-label={`Remove ${item.peer.name} as a peer`}
											disabled={removingId !== undefined}
											onClick={() => startRemove(item)}
										>
											{removingId === item.peer.id ? 'Removing…' : 'Remove'}
										</button>
									) : (
										<span className="muted small">Submitted. Cannot be removed.</span>
									))}
							</div>
						</li>
					))}
				</ul>
			)}

			{canChange ? (
				<button type="button" className="button button--primary" onClick={() => setAdding(true)}>
					Add peer
				</button>
			) : (
				<p className="muted small">{readOnlyReason}</p>
			)}

			{adding && (
				<AddPeerModal
					cycleId={cycleId}
					reviewee={reviewee}
					showDepartmentFilter={showDepartmentFilter}
					onAdded={(name) => setMessage(`Added ${name}.`)}
					onClose={() => setAdding(false)}
				/>
			)}

			{confirming && (
				<ConfirmDialog
					title="Remove this peer?"
					confirmLabel="Remove peer"
					busyLabel="Removing…"
					isPending={remove.isPending}
					error={remove.isError ? peopleErrorMessage(remove.error) : undefined}
					danger
					onConfirm={() => doRemove(confirming)}
					onClose={() => {
						remove.reset();
						setConfirming(null);
					}}
				>
					<p>
						{confirming.peer.name} has started this review. Their draft will be deleted. This cannot be undone.
					</p>
				</ConfirmDialog>
			)}
		</section>
	);
}
