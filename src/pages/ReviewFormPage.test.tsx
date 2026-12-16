import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { myWorkApi } from '../api/myWork';
import { reviewsApi } from '../api/reviews';
import { makeForm, makeMyAssignment, makeMyAssignments, makeSubmittedForm } from '../test/reviewFixtures';
import { renderWithProviders } from '../test/render';
import { ReviewFormPage } from './ReviewFormPage';

vi.mock('../api/reviews');
vi.mock('../api/myWork');

const auth = vi.hoisted(() => ({ user: { id: 5, name: 'Me Myself' } }));
vi.mock('../auth/AuthContext', () => ({
	useAuth: () => ({ status: 'authenticated', user: auth.user, login: vi.fn(), logout: vi.fn() }),
}));

const saved = { assignment: { id: 7, status: 'draft' as const, editable: true, overdue: false }, answers: [] };

function setup(route = '/reviews/7') {
	return {
		user: userEvent.setup(),
		...renderWithProviders(
			<Routes>
				<Route path="/reviews/:assignmentId" element={<ReviewFormPage />} />
				<Route path="/my-reviews" element={<p>My reviews list</p>} />
			</Routes>,
			route,
		),
	};
}

async function rate(user: ReturnType<typeof userEvent.setup>, question: number, value: number) {
	const group = screen.getByRole('radiogroup', { name: `Question ${question}` });
	await user.click(within(group).getByLabelText(String(value)));
}

describe('ReviewFormPage', () => {
	beforeEach(() => {
		for (const fn of Object.values(reviewsApi)) vi.mocked(fn).mockReset();
		vi.mocked(myWorkApi.assignments).mockReset();
		vi.mocked(reviewsApi.get).mockResolvedValue(makeForm());
		vi.mocked(reviewsApi.saveAnswers).mockResolvedValue(saved);
		vi.mocked(myWorkApi.assignments).mockResolvedValue(
			makeMyAssignments([makeMyAssignment(7, { status: 'draft' }), makeMyAssignment(8, { reviewee: { id: 30, name: 'Noor Ali' } })]),
		);
	});

	describe('loading and errors', () => {
		it('shows a loading message first', () => {
			vi.mocked(reviewsApi.get).mockReturnValue(new Promise(() => {}));
			setup();
			expect(screen.getByText('Loading the review…')).toBeInTheDocument();
		});

		it.each(['abc', '0', '1.5', '-2'])('shows not found for the id "%s" without calling the server', (id) => {
			setup(`/reviews/${id}`);
			expect(screen.getByRole('heading', { name: 'Review not found' })).toBeInTheDocument();
			expect(reviewsApi.get).not.toHaveBeenCalled();
		});

		it('shows not found for a 404 and never says why', async () => {
			vi.mocked(reviewsApi.get).mockRejectedValue(new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Not found.'));
			setup();
			expect(await screen.findByRole('heading', { name: 'Review not found' })).toBeInTheDocument();
			expect(screen.getByRole('link', { name: 'Back to my reviews' })).toHaveAttribute('href', '/my-reviews');
		});

		it('shows other errors with a way to try again', async () => {
			vi.mocked(reviewsApi.get).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server had a problem.'));
			const { user } = setup();
			expect(await screen.findByText('The server had a problem.')).toBeInTheDocument();
			await user.click(screen.getByRole('button', { name: 'Try again' }));
			expect(await screen.findByRole('heading', { level: 1, name: 'Peer review' })).toBeInTheDocument();
		});
	});

	describe('the form', () => {
		it('shows the header, who it is about and who can read it', async () => {
			setup();
			expect(await screen.findByRole('heading', { level: 1, name: 'Peer review' })).toBeInTheDocument();
			expect(screen.getByText(/About Dana Cohen · Annual 2026 · ends 31 Dec 2026/)).toBeInTheDocument();
			expect(screen.getByText("Dana Cohen's manager and HR can read this review, with your name, after you submit it. Dana Cohen cannot.")).toBeInTheDocument();
			expect(screen.getByText('Not started')).toBeInTheDocument();
		});

		it('says "yourself" for a self review', async () => {
			vi.mocked(reviewsApi.get).mockResolvedValue(
				makeForm({
					assignment: { ...makeForm().assignment, reviewType: 'self' },
					reviewee: { id: 5, name: 'Me Myself' },
				}),
			);
			setup();
			expect(await screen.findByText(/About yourself/)).toBeInTheDocument();
		});

		it('shows the sections and numbers the questions through the whole form', async () => {
			setup();
			expect(await screen.findByRole('heading', { level: 2, name: 'Communication' })).toBeInTheDocument();
			expect(screen.getByRole('heading', { level: 2, name: 'Teamwork' })).toBeInTheDocument();
			expect(screen.getByText('Question 4').closest('.review-question')).toHaveTextContent('4.');
			expect(screen.getAllByText('Required')).toHaveLength(3);
			expect(screen.getAllByText('Optional')).toHaveLength(1);
		});

		it('shows the saved answers', async () => {
			const form = makeForm();
			form.sections[0].questions[0] = { id: 1, text: 'Question 1', kind: 'rating', answer: { rating: 4, comment: 'Clear' } };
			vi.mocked(reviewsApi.get).mockResolvedValue(form);
			setup();
			const group = await screen.findByRole('radiogroup', { name: 'Question 1' });
			expect(within(group).getByLabelText('4')).toBeChecked();
			expect(screen.getAllByLabelText('Comment (optional)')[0]).toHaveValue('Clear');
			expect(screen.getByText('1 of 3 ratings')).toBeInTheDocument();
		});

		it('follows the progress as ratings are chosen', async () => {
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 1, 4);
			expect(screen.getByText('1 of 3 ratings')).toBeInTheDocument();
			expect(screen.getByText('1 of 2 rated')).toBeInTheDocument();
			expect(screen.getByText('Unsaved changes. Saving shortly…')).toBeInTheDocument();
		});

		it('saves a draft on the button and says so', async () => {
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 2, 5);
			await user.click(screen.getByRole('button', { name: 'Save draft' }));
			expect(reviewsApi.saveAnswers).toHaveBeenCalledWith(7, [{ questionId: 2, rating: 5, comment: null }]);
			expect(await screen.findByText(/All changes saved at/)).toBeInTheDocument();
		});

		it('keeps the text and offers a retry when saving fails', async () => {
			vi.mocked(reviewsApi.saveAnswers).mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await user.type(screen.getByRole('textbox', { name: 'Question 3' }), 'My text');
			await user.click(screen.getByRole('button', { name: 'Save draft' }));
			expect(await screen.findByText('Not saved. Check your connection.')).toBeInTheDocument();
			expect(screen.getByRole('textbox', { name: 'Question 3' })).toHaveValue('My text');

			await user.click(screen.getByRole('button', { name: 'Retry' }));
			expect(await screen.findByText(/All changes saved at/)).toBeInTheDocument();
		});

		it('shows a counter near the comment limit and flags a comment that is too long', async () => {
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			const box = screen.getByRole('textbox', { name: 'Question 3' });
			await user.click(box);
			await user.paste('a'.repeat(2005));
			expect(screen.getByText(/2,005 \/ 2,000/)).toBeInTheDocument();
			expect(box).toHaveAttribute('aria-invalid', 'true');
			expect(screen.getByText(/1 comment is over 2,000 characters and will not be saved/)).toBeInTheDocument();
		});
	});

	describe('submitting', () => {
		it('does not ask for confirmation while ratings are missing, and shows where they are', async () => {
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 1, 4);
			await user.click(screen.getByRole('button', { name: 'Submit review' }));

			expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
			expect(screen.getByText('2 ratings still need an answer. They are marked below.')).toBeInTheDocument();
			expect(screen.getAllByText('Choose a rating from 1 to 5.')).toHaveLength(2);
			expect(screen.getByRole('radiogroup', { name: 'Question 2' })).toHaveAttribute('aria-invalid', 'true');
			expect(screen.getByRole('radiogroup', { name: 'Question 1' })).not.toHaveAttribute('aria-invalid');
			expect(within(screen.getByRole('radiogroup', { name: 'Question 2' })).getByLabelText('1')).toHaveFocus();
			expect(reviewsApi.submit).not.toHaveBeenCalled();

			await rate(user, 2, 3);
			expect(screen.getByText('1 rating still needs an answer. It is marked below.')).toBeInTheDocument();
			await user.click(screen.getByRole('button', { name: 'Go to next missing rating (1)' }));
			expect(within(screen.getByRole('radiogroup', { name: 'Question 4' })).getByLabelText('1')).toHaveFocus();
		});

		it('confirms once, saves, submits and then shows the locked review with a next review link', async () => {
			vi.mocked(reviewsApi.submit).mockResolvedValue(makeSubmittedForm());
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 1, 4);
			await rate(user, 2, 5);
			await rate(user, 4, 3);
			await user.type(screen.getByRole('textbox', { name: 'Question 3' }), 'Keep going');
			await user.click(screen.getByRole('button', { name: 'Submit review' }));

			const dialog = screen.getByRole('dialog');
			expect(within(dialog).getByText('You rated 3 of 3 questions and wrote 1 comment.')).toBeInTheDocument();
			expect(within(dialog).getByText('You cannot change this review after you submit it.')).toBeInTheDocument();
			expect(reviewsApi.submit).not.toHaveBeenCalled();

			await user.click(within(dialog).getByRole('button', { name: 'Submit review' }));

			expect(await screen.findByText('Your review was submitted.')).toBeInTheDocument();
			const saveOrder = vi.mocked(reviewsApi.saveAnswers).mock.invocationCallOrder[0];
			const submitOrder = vi.mocked(reviewsApi.submit).mock.invocationCallOrder[0];
			expect(saveOrder).toBeLessThan(submitOrder);
			expect(reviewsApi.saveAnswers).toHaveBeenCalledWith(7, [
				{ questionId: 1, rating: 4, comment: null },
				{ questionId: 2, rating: 5, comment: null },
				{ questionId: 3, rating: null, comment: 'Keep going' },
				{ questionId: 4, rating: 3, comment: null },
			]);
			expect(screen.queryByRole('button', { name: 'Submit review' })).not.toBeInTheDocument();
			expect(screen.getByText('Clear in meetings')).toBeInTheDocument();
			expect(await screen.findByRole('link', { name: 'Next review: Noor Ali' })).toHaveAttribute('href', '/reviews/8');
		});

		it('leaves the review unsent when it cannot be saved first', async () => {
			vi.mocked(reviewsApi.saveAnswers).mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'offline'));
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 1, 4);
			await rate(user, 2, 5);
			await rate(user, 4, 3);
			await user.click(screen.getByRole('button', { name: 'Submit review' }));
			await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit review' }));

			expect(await within(screen.getByRole('dialog')).findByText(/could not be saved, so the review was not submitted/)).toBeInTheDocument();
			expect(reviewsApi.submit).not.toHaveBeenCalled();
		});

		it('sends all answers again once when the server says ratings are missing but none are missing here', async () => {
			vi.mocked(reviewsApi.submit)
				.mockRejectedValueOnce(new ApiError(409, 'REVIEW_INCOMPLETE', 'Missing.'))
				.mockResolvedValueOnce(makeSubmittedForm());
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 1, 4);
			await rate(user, 2, 5);
			await rate(user, 4, 3);
			await user.click(screen.getByRole('button', { name: 'Submit review' }));
			await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit review' }));

			expect(await screen.findByText('Your review was submitted.')).toBeInTheDocument();
			expect(reviewsApi.submit).toHaveBeenCalledTimes(2);
			expect(vi.mocked(reviewsApi.saveAnswers).mock.calls.at(-1)?.[1]).toHaveLength(3);
		});

		it('shows the review locked, with the reason, when the cycle closes while writing', async () => {
			vi.mocked(reviewsApi.saveAnswers).mockRejectedValue(new ApiError(409, 'CYCLE_NOT_OPEN', 'Closed.'));
			const { user } = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(user, 1, 4);
			vi.mocked(reviewsApi.get).mockResolvedValue(
				makeForm({ assignment: { ...makeForm().assignment, editable: false } }),
			);
			await user.click(screen.getByRole('button', { name: 'Save draft' }));

			expect(await screen.findByText(/This review cycle is not open/)).toBeInTheDocument();
			expect(screen.getByText(/Changes you made after the last save were not kept/)).toBeInTheDocument();
			expect(screen.queryByRole('button', { name: 'Submit review' })).not.toBeInTheDocument();
			expect(reviewsApi.get).toHaveBeenCalledTimes(2);
		});
	});

	describe('when the server locks the review while writing', () => {
		async function lockWhileWriting() {
			vi.mocked(reviewsApi.saveAnswers).mockRejectedValue(new ApiError(409, 'CYCLE_NOT_OPEN', 'Closed.'));
			const view = setup();
			await screen.findByText('0 of 3 ratings');
			await rate(view.user, 1, 4);
			return view;
		}

		it('never keeps showing the old form as editable when it cannot be loaded again', async () => {
			const { user } = await lockWhileWriting();
			vi.mocked(reviewsApi.get).mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
			await user.click(screen.getByRole('button', { name: 'Save draft' }));

			expect(await screen.findByText('Check your connection.')).toBeInTheDocument();
			expect(screen.queryByRole('button', { name: 'Submit review' })).not.toBeInTheDocument();

			vi.mocked(reviewsApi.get).mockResolvedValue(makeForm({ assignment: { ...makeForm().assignment, editable: false } }));
			await user.click(screen.getByRole('button', { name: 'Try again' }));
			expect(await screen.findByText(/This review cycle is not open/)).toBeInTheDocument();
		});

		it('starts a fresh editor when the review is editable again', async () => {
			const { user } = await lockWhileWriting();
			await user.click(screen.getByRole('button', { name: 'Save draft' }));

			expect(await screen.findByText(/The review was locked for a moment/)).toBeInTheDocument();
			const group = await screen.findByRole('radiogroup', { name: 'Question 1' });
			expect(within(group).getByLabelText('4')).not.toBeChecked();
			expect(screen.getByRole('button', { name: 'Submit review' })).toBeInTheDocument();
		});
	});

	describe('a locked review', () => {
		it('shows the answers as text with the submit date, and no form controls', async () => {
			vi.mocked(reviewsApi.get).mockResolvedValue(makeSubmittedForm());
			setup();
			expect(await screen.findByText(/You submitted this review on .+ It can no longer be edited\./)).toBeInTheDocument();
			expect(screen.getByText('Submitted')).toBeInTheDocument();
			expect(screen.getByText('Clear in meetings')).toBeInTheDocument();
			expect(screen.getByText('Keep going')).toBeInTheDocument();
			expect(screen.getAllByText(/out of 5/)).toHaveLength(3);
			expect(screen.queryByRole('radio')).not.toBeInTheDocument();
			expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
		});

		it('says "No answer" for an empty answer', async () => {
			const form = makeSubmittedForm();
			form.sections[0].questions[2] = { id: 3, text: 'Question 3', kind: 'text', answer: null };
			vi.mocked(reviewsApi.get).mockResolvedValue(form);
			setup();
			expect(await screen.findByText('No answer')).toBeInTheDocument();
		});

		it('shows the author only when the server sends one', async () => {
			vi.mocked(reviewsApi.get).mockResolvedValue(makeSubmittedForm({ reviewer: { id: 9, name: 'Rita Moore' } }));
			const first = setup();
			expect(await screen.findByText(/Written by Rita Moore/)).toBeInTheDocument();
			first.unmount();

			vi.mocked(reviewsApi.get).mockResolvedValue(makeSubmittedForm());
			setup();
			await screen.findByText('Clear in meetings');
			expect(screen.queryByText(/Written by/)).not.toBeInTheDocument();
		});
	});
});
