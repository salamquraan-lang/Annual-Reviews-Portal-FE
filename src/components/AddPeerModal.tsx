import { useState } from 'react';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useFocusOnOpen } from '../hooks/useFocusOnOpen';
import { useAddPeer, usePeerCandidates } from '../hooks/usePeers';
import type { UserRef } from '../types/reviews';
import { NOT_LISTED_NOTE } from '../utils/peers';
import { peopleErrorMessage } from '../utils/peopleErrors';
import { PICKER_PAGE_SIZE, isPastLastPage, toCandidateParams } from '../utils/participants';
import { SEARCH_MAX_LENGTH } from '../utils/reviews';
import { DepartmentFilter } from './DepartmentFilter';
import { Alert } from './FormControls';
import { Modal } from './Modal';
import { Pagination } from './Pagination';

interface AddPeerModalProps {
	cycleId: number;
	reviewee: UserRef;
	/** Only admins can load the department list (decision 7). */
	showDepartmentFilter: boolean;
	onAdded: (peerName: string) => void;
	onClose: () => void;
}

/** Search, filter, and choose. It stays open so several peers can be chosen in a row (U6). */
export function AddPeerModal({ cycleId, reviewee, showDepartmentFilter, onAdded, onClose }: AddPeerModalProps) {
	const [text, setText] = useState('');
	const [departmentId, setDepartmentId] = useState<number | undefined>(undefined);
	const [page, setPage] = useState(1);
	const [added, setAdded] = useState<string | null>(null);
	const search = useDebouncedValue(text, 300);
	const searchRef = useFocusOnOpen<HTMLInputElement>();

	const candidates = usePeerCandidates(cycleId, reviewee.id, toCandidateParams(search, departmentId, page));
	const add = useAddPeer(cycleId, reviewee.id);
	const choosingId = add.isPending ? add.variables : undefined;

	function choose(peer: UserRef) {
		setAdded(null);
		add.mutate(peer.id, {
			onSuccess: () => {
				setAdded(peer.name);
				onAdded(peer.name);
			},
		});
	}

	function changeSearch(value: string) {
		setText(value);
		setPage(1);
	}

	function changeDepartment(value: number | undefined) {
		setDepartmentId(value);
		setPage(1);
	}

	const data = candidates.data;
	const filtered = search.trim() !== '' || departmentId !== undefined;

	return (
		<Modal title={`Add a peer for ${reviewee.name}`} onClose={onClose}>
			<div className="peer-picker">
				<div className="toolbar toolbar--compact">
					<label className="toolbar__field toolbar__search-input">
						<span className="visually-hidden">Search by name</span>
						<input
							ref={searchRef}
							type="search"
							placeholder="Search by name"
							maxLength={SEARCH_MAX_LENGTH}
							value={text}
							onChange={(e) => changeSearch(e.target.value)}
						/>
					</label>
					{showDepartmentFilter && <DepartmentFilter value={departmentId} onChange={changeDepartment} />}
				</div>

				<div aria-live="polite">{added && <Alert kind="success">Added {added}.</Alert>}</div>
				{add.isError && <Alert>{peopleErrorMessage(add.error)}</Alert>}

				{candidates.isPending && <p className="state-message">Loading people…</p>}
				{candidates.isError && (
					<div className="state-message state-message--error">
						<p>{peopleErrorMessage(candidates.error)}</p>
						<button type="button" className="button" onClick={() => void candidates.refetch()}>
							Try again
						</button>
					</div>
				)}

				{data && data.items.length > 0 && (
					<ul className="peer-picker__list">
						{data.items.map((item) => (
							<li key={item.user.id} className="peer-picker__row">
								<span className="peer-picker__name">
									{item.user.name}
									<span className="muted small"> · {item.department.name}</span>
								</span>
								<button
									type="button"
									className="button button--primary"
									aria-label={`Choose ${item.user.name} as a peer`}
									disabled={choosingId !== undefined}
									onClick={() => choose(item.user)}
								>
									{choosingId === item.user.id ? 'Adding…' : 'Choose'}
								</button>
							</li>
						))}
					</ul>
				)}

				{data && data.items.length === 0 && isPastLastPage(page, data.total, PICKER_PAGE_SIZE) && (
					<div className="card center">
						<p>This page is empty.</p>
						<button type="button" className="button" onClick={() => setPage(1)}>
							Go to page 1
						</button>
					</div>
				)}

				{data && data.items.length === 0 && !isPastLastPage(page, data.total, PICKER_PAGE_SIZE) && (
					<p className="state-message">
						{filtered ? 'No one matches. Change the search or the department.' : 'No one is left to choose.'}
					</p>
				)}

				{data && data.total > PICKER_PAGE_SIZE && (
					<Pagination page={page} pageSize={PICKER_PAGE_SIZE} total={data.total} onPageChange={setPage} />
				)}

				<p className="muted small">{NOT_LISTED_NOTE}</p>

				<div className="form__actions">
					<button type="button" className="button" onClick={onClose}>
						Done
					</button>
				</div>
			</div>
		</Modal>
	);
}
