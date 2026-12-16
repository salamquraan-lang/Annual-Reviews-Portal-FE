import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { participantsApi } from '../api/participants';
import { renderWithProviders } from '../test/render';
import { discardRequired, makeChanges, makeDiscard, makeRefresh } from '../test/peopleFixtures';
import { RefreshParticipantDialog } from './RefreshParticipantDialog';

vi.mock('../api/participants');

function setup() {
	const onClose = vi.fn();
	return {
		onClose,
		user: userEvent.setup(),
		...renderWithProviders(<RefreshParticipantDialog cycleId={5} person={{ id: 9, name: 'Eli Employee' }} onClose={onClose} />),
	};
}

describe('RefreshParticipantDialog', () => {
	beforeEach(() => {
		vi.mocked(participantsApi.refresh).mockReset();
	});

	it('explains what a refresh does before it does anything', () => {
		setup();
		expect(screen.getByText(/copies the current department and manager of Eli Employee/)).toBeInTheDocument();
		expect(participantsApi.refresh).not.toHaveBeenCalled();
	});

	it('says "Already up to date" when nothing changed', async () => {
		vi.mocked(participantsApi.refresh).mockResolvedValue(makeRefresh(makeChanges()));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		expect(await screen.findByText(/Already up to date/)).toBeInTheDocument();
		expect(participantsApi.refresh).toHaveBeenCalledWith(5, 9, undefined);
	});

	it('shows what changed, line by line', async () => {
		vi.mocked(participantsApi.refresh).mockResolvedValue(
			makeRefresh(
				makeChanges({
					department: { from: { id: 1, name: 'Sales' }, to: { id: 2, name: 'Support' } },
					manager: { from: { id: 2, name: 'Ada Admin' }, to: { id: 4, name: 'Noor Ali' } },
					createdAssignmentIds: [11, 12],
					removedAssignmentIds: [7],
				}),
			),
		);
		const { user, onClose } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		expect(await screen.findByText('Department: Sales → Support')).toBeInTheDocument();
		expect(screen.getByText('Manager: Ada Admin → Noor Ali')).toBeInTheDocument();
		expect(screen.getByText('2 reviews created')).toBeInTheDocument();
		expect(screen.getByText('1 review removed')).toBeInTheDocument();
		await user.click(screen.getByText('Close', { selector: 'button.button' }));
		expect(onClose).toHaveBeenCalled();
	});

	it('lists what would be discarded, and sends exactly those ids after a typed yes (U24)', async () => {
		const items = [makeDiscard(5), makeDiscard(6, { reviewType: 'upward', status: 'submitted' })];
		vi.mocked(participantsApi.refresh)
			.mockRejectedValueOnce(discardRequired(items))
			.mockResolvedValueOnce(makeRefresh(makeChanges({ removedAssignmentIds: [5, 6] })));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));

		expect(await screen.findByText('These reviews will be discarded.')).toBeInTheDocument();
		expect(screen.getByText('Peer review by Omar Aziz about Eli Employee (In progress)')).toBeInTheDocument();
		expect(screen.getByText('Upward review by Omar Aziz about Eli Employee (Submitted)')).toBeInTheDocument();

		const confirm = screen.getByRole('button', { name: 'Discard and refresh' });
		expect(confirm).toBeDisabled();
		await user.type(screen.getByLabelText('Type discard to continue'), 'discard');
		expect(confirm).toBeEnabled();
		await user.click(confirm);

		expect(participantsApi.refresh).toHaveBeenLastCalledWith(5, 9, [5, 6]);
		expect(await screen.findByText('2 reviews removed')).toBeInTheDocument();
	});

	it('does not send the second call without the typed word', async () => {
		vi.mocked(participantsApi.refresh).mockRejectedValueOnce(discardRequired([makeDiscard(5)]));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		await screen.findByText('These reviews will be discarded.');
		await user.type(screen.getByLabelText('Type discard to continue'), 'disc{Enter}');
		expect(participantsApi.refresh).toHaveBeenCalledTimes(1);
	});

	it('shows the new list when the data changed between the two calls', async () => {
		vi.mocked(participantsApi.refresh)
			.mockRejectedValueOnce(discardRequired([makeDiscard(5)]))
			.mockRejectedValueOnce(discardRequired([makeDiscard(5), makeDiscard(8)]));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		await user.type(await screen.findByLabelText('Type discard to continue'), 'discard');
		await user.click(screen.getByRole('button', { name: 'Discard and refresh' }));
		expect(await screen.findByText(/The list changed while you were reading/)).toBeInTheDocument();
		expect(screen.getAllByRole('listitem')).toHaveLength(2);
		expect(screen.getByLabelText('Type discard to continue')).toHaveValue('');
	});

	it('tells an involved admin to ask another admin', async () => {
		vi.mocked(participantsApi.refresh).mockRejectedValue(new ApiError(403, 'REFRESH_NOT_ALLOWED', 'x'));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		expect(await screen.findByText('You are part of this change. Another admin must refresh this person.')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Refresh now' })).toBeEnabled();
	});

	it.each([
		['MANAGER_NOT_PARTICIPANT', 'The manager does not take part in this cycle.'],
		['CYCLE_NOT_OPEN', 'Peers and snapshots change only while the cycle is open.'],
		['USER_WITHOUT_DEPARTMENT', 'This person has no department. Fix it in the user data first.'],
	])('shows a sentence for %s', async (code, sentence) => {
		vi.mocked(participantsApi.refresh).mockRejectedValue(new ApiError(409, code, 'x'));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		expect(await screen.findByText(sentence)).toBeInTheDocument();
	});

	it('treats a 409 with details it cannot read as an ordinary error', async () => {
		vi.mocked(participantsApi.refresh).mockRejectedValue(new ApiError(409, 'DISCARD_NOT_CONFIRMED', 'Some reviews will be discarded. Confirm to continue.'));
		const { user } = setup();
		await user.click(screen.getByRole('button', { name: 'Refresh now' }));
		expect(await screen.findByText('Some reviews will be discarded. Confirm to continue.')).toBeInTheDocument();
		expect(within(screen.getByRole('dialog')).queryByLabelText('Type discard to continue')).not.toBeInTheDocument();
	});
});
