import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { reviewsApi } from '../api/reviews';
import { makeForm, makeQuestion } from '../test/reviewFixtures';
import { flattenQuestions, toDraft } from '../utils/reviews';
import { useReviewDraft } from './useReviewDraft';

vi.mock('../api/reviews');

const form = makeForm();
const questions = flattenQuestions(form.sections);

function setup(initial = toDraft(form.sections)) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	const onClosed = vi.fn();
	const hook = renderHook(() => useReviewDraft({ assignmentId: 7, questions, initial, onClosed }), { wrapper });
	return { ...hook, onClosed };
}

const saved = { assignment: { id: 7, status: 'draft' as const, editable: true, overdue: false }, answers: [] };

async function advance(ms: number) {
	await act(async () => {
		await vi.advanceTimersByTimeAsync(ms);
	});
}

describe('useReviewDraft', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.mocked(reviewsApi.saveAnswers).mockReset();
		vi.mocked(reviewsApi.saveAnswers).mockResolvedValue(saved);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('starts clean', () => {
		const { result } = setup();
		expect(result.current.state.kind).toBe('idle');
		expect(result.current.pendingCount).toBe(0);
	});

	it('saves once, 5 seconds after the last change', async () => {
		const { result } = setup();
		act(() => result.current.setRating(1, 4));
		expect(result.current.state.kind).toBe('dirty');

		await advance(4999);
		expect(reviewsApi.saveAnswers).not.toHaveBeenCalled();
		await advance(1);

		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledWith(7, [{ questionId: 1, rating: 4, comment: null }]);
		expect(result.current.state.kind).toBe('saved');
	});

	it('starts the wait again after each change', async () => {
		const { result } = setup();
		act(() => result.current.setComment(3, 'a'));
		await advance(3000);
		act(() => result.current.setComment(3, 'ab'));
		await advance(4999);
		expect(reviewsApi.saveAnswers).not.toHaveBeenCalled();
		await advance(1);

		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledWith(7, [{ questionId: 3, rating: null, comment: 'ab' }]);
	});

	it('sends only what changed since the last save', async () => {
		const { result } = setup();
		act(() => result.current.setRating(1, 4));
		await advance(5000);
		act(() => result.current.setRating(2, 3));
		await advance(5000);

		expect(reviewsApi.saveAnswers).toHaveBeenNthCalledWith(2, 7, [{ questionId: 2, rating: 3, comment: null }]);
	});

	it('does not call the server when nothing changed', async () => {
		const { result } = setup();
		let ok = false;
		await act(async () => {
			ok = await result.current.flush();
		});
		expect(ok).toBe(true);
		expect(reviewsApi.saveAnswers).not.toHaveBeenCalled();
	});

	it('flush saves now', async () => {
		const { result } = setup();
		act(() => result.current.setRating(1, 5));
		let ok = false;
		await act(async () => {
			ok = await result.current.flush();
		});
		expect(ok).toBe(true);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
		await advance(10_000);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
	});

	it('sends a change made during a save in the next request, one at a time', async () => {
		let release: (value: typeof saved) => void = () => {};
		vi.mocked(reviewsApi.saveAnswers).mockImplementationOnce(
			() => new Promise((resolve) => (release = resolve)),
		);
		const { result } = setup();
		act(() => result.current.setRating(1, 4));
		await advance(5000);
		expect(result.current.state.kind).toBe('saving');

		act(() => result.current.setRating(2, 2));
		await advance(5000);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);

		await act(async () => {
			release(saved);
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(2);
		expect(reviewsApi.saveAnswers).toHaveBeenLastCalledWith(7, [{ questionId: 2, rating: 2, comment: null }]);
	});

	it('keeps the text when a save fails, and a retry sends it', async () => {
		vi.mocked(reviewsApi.saveAnswers).mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
		const { result } = setup();
		act(() => result.current.setComment(3, 'My long text'));
		await advance(5000);

		expect(result.current.state).toEqual({ kind: 'error', message: 'Check your connection.' });
		expect(result.current.draft[3].comment).toBe('My long text');

		await act(async () => {
			await result.current.flush();
		});
		expect(result.current.state.kind).toBe('saved');
		expect(reviewsApi.saveAnswers).toHaveBeenLastCalledWith(7, [{ questionId: 3, rating: null, comment: 'My long text' }]);
	});

	it('retries once when the server asks to try again', async () => {
		vi.mocked(reviewsApi.saveAnswers).mockRejectedValueOnce(new ApiError(409, 'TRY_AGAIN', 'busy'));
		const { result } = setup();
		act(() => result.current.setRating(1, 3));
		await advance(5000);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(2);
		expect(result.current.state.kind).toBe('saved');
	});

	it('pauses autosave for a minute after a 429, then saves', async () => {
		vi.mocked(reviewsApi.saveAnswers).mockRejectedValueOnce(new ApiError(429, 'TOO_MANY_REQUESTS', 'slow down'));
		const { result } = setup();
		act(() => result.current.setRating(1, 3));
		await advance(5000);
		expect(result.current.state.kind).toBe('paused');

		act(() => result.current.setRating(2, 3));
		await advance(30_000);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);

		await advance(30_000);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(2);
		expect(result.current.state.kind).toBe('saved');
	});

	it('reports a closed review once, and stops autosaving', async () => {
		vi.mocked(reviewsApi.saveAnswers).mockRejectedValueOnce(new ApiError(409, 'CYCLE_NOT_OPEN', 'closed'));
		const { result, onClosed } = setup();
		act(() => result.current.setRating(1, 3));
		await advance(5000);

		expect(onClosed).toHaveBeenCalledWith('CYCLE_NOT_OPEN', true);
		act(() => result.current.setRating(2, 3));
		await advance(10_000);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
	});

	it('does not send a comment that is too long, and says so', async () => {
		const { result } = setup();
		act(() => result.current.setComment(3, 'a'.repeat(2001)));
		await advance(5000);
		expect(reviewsApi.saveAnswers).not.toHaveBeenCalled();
		expect(result.current.tooLongIds).toEqual([3]);
		expect(result.current.state.kind).toBe('dirty');
	});

	it('asks before the tab closes while something is unsaved', () => {
		const { result } = setup();
		const clean = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(clean);
		expect(clean.defaultPrevented).toBe(false);

		act(() => result.current.setRating(1, 3));
		const dirty = new Event('beforeunload', { cancelable: true });
		window.dispatchEvent(dirty);
		expect(dirty.defaultPrevented).toBe(true);
	});

	it('saves when the page is left', async () => {
		const { result, unmount } = setup();
		act(() => result.current.setRating(1, 3));
		unmount();
		await advance(0);
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
	});

	it('saves when the tab is hidden', async () => {
		const { result } = setup();
		act(() => result.current.setRating(1, 3));
		const spy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
		await act(async () => {
			document.dispatchEvent(new Event('visibilitychange'));
			await vi.advanceTimersByTimeAsync(0);
		});
		spy.mockRestore();
		expect(reviewsApi.saveAnswers).toHaveBeenCalledTimes(1);
	});

	it('sends every filled answer again on resendAll', async () => {
		const filled = toDraft([
			{
				criterion: { id: 1, name: 'A' },
				questions: [
					makeQuestion(1, 'rating', { rating: 3, comment: null }),
					makeQuestion(2, 'rating', { rating: 4, comment: 'ok' }),
					makeQuestion(3, 'text'),
					makeQuestion(4),
				],
			},
		]);
		const { result } = setup(filled);
		await act(async () => {
			await result.current.resendAll();
		});
		expect(reviewsApi.saveAnswers).toHaveBeenCalledWith(7, [
			{ questionId: 1, rating: 3, comment: null },
			{ questionId: 2, rating: 4, comment: 'ok' },
		]);
	});
});
