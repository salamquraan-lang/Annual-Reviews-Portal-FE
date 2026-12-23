import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { myWorkApi } from '../api/myWork';
import { reviewsApi } from '../api/reviews';
import { makeForm, makeMyAssignments, makeSubmittedForm } from '../test/reviewFixtures';
import { useMyAssignments } from './useMyWork';
import { useSaveAnswers, useSubmitReview } from './useReviewMutations';
import { reviewKeys, useReviewForm } from './useReviews';

vi.mock('../api/reviews');
vi.mock('../api/myWork');

function setup() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	return { queryClient, wrapper };
}

describe('review hooks', () => {
	beforeEach(() => {
		for (const fn of Object.values(reviewsApi)) vi.mocked(fn).mockReset();
		vi.mocked(myWorkApi.assignments).mockReset();
	});

	describe('useReviewForm', () => {
		it('does not ask the server for an id that is not valid', () => {
			const { wrapper } = setup();
			renderHook(() => useReviewForm(null), { wrapper });
			expect(reviewsApi.get).not.toHaveBeenCalled();
		});

		it('loads the form again on every visit, never from an old copy (E9)', async () => {
			vi.mocked(reviewsApi.get).mockResolvedValue(makeForm());
			const { queryClient, wrapper } = setup();

			const first = renderHook(() => useReviewForm(7), { wrapper });
			await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
			first.unmount();
			await waitFor(() => expect(queryClient.getQueryData(reviewKeys.form(7))).toBeUndefined());

			const second = renderHook(() => useReviewForm(7), { wrapper });
			await waitFor(() => expect(second.result.current.isSuccess).toBe(true));
			expect(reviewsApi.get).toHaveBeenCalledTimes(2);
		});
	});

	describe('useMyAssignments', () => {
		it('returns null, not an error, when no cycle is open', async () => {
			vi.mocked(myWorkApi.assignments).mockRejectedValue(new ApiError(404, 'NO_OPEN_CYCLE', 'No open cycle.'));
			const { wrapper } = setup();
			const { result } = renderHook(() => useMyAssignments(), { wrapper });
			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(result.current.data).toBeNull();
		});

		it('still reports other errors', async () => {
			vi.mocked(myWorkApi.assignments).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Oops.'));
			const { wrapper } = setup();
			const { result } = renderHook(() => useMyAssignments(), { wrapper });
			await waitFor(() => expect(result.current.isError).toBe(true));
		});

		it('waits until it is enabled', () => {
			const { wrapper } = setup();
			renderHook(() => useMyAssignments(false), { wrapper });
			expect(myWorkApi.assignments).not.toHaveBeenCalled();
		});
	});

	describe('writes', () => {
		it('updates only the flags of the cached form after a save, never the answers', async () => {
			vi.mocked(reviewsApi.saveAnswers).mockResolvedValue({
				assignment: { id: 7, status: 'draft', editable: true, overdue: true },
				answers: [{ questionId: 1, rating: 4, comment: null }],
			});
			const { queryClient, wrapper } = setup();
			queryClient.setQueryData(reviewKeys.form(7), makeForm());
			const { result } = renderHook(() => useSaveAnswers(7), { wrapper });

			await act(async () => {
				await result.current.mutateAsync([{ questionId: 1, rating: 4, comment: null }]);
			});

			const cached = queryClient.getQueryData<ReturnType<typeof makeForm>>(reviewKeys.form(7));
			expect(cached?.assignment).toMatchObject({ status: 'draft', overdue: true, reviewType: 'peer' });
			expect(cached?.sections[0].questions[0].answer).toBeNull();
		});

		it('replaces the cached form with the locked one after a submit', async () => {
			vi.mocked(reviewsApi.submit).mockResolvedValue(makeSubmittedForm());
			const { queryClient, wrapper } = setup();
			queryClient.setQueryData(reviewKeys.form(7), makeForm());
			const { result } = renderHook(() => useSubmitReview(7), { wrapper });

			await act(async () => {
				await result.current.mutateAsync();
			});

			const cached = queryClient.getQueryData<ReturnType<typeof makeForm>>(reviewKeys.form(7));
			expect(cached?.assignment.status).toBe('submitted');
			expect(cached?.assignment.editable).toBe(false);
		});

		it('marks my reviews stale after a save', async () => {
			vi.mocked(reviewsApi.saveAnswers).mockResolvedValue({
				assignment: { id: 7, status: 'draft', editable: true, overdue: false },
				answers: [],
			});
			vi.mocked(myWorkApi.assignments).mockResolvedValue(makeMyAssignments([]));
			const { queryClient, wrapper } = setup();
			const list = renderHook(() => useMyAssignments(), { wrapper });
			await waitFor(() => expect(list.result.current.isSuccess).toBe(true));
			const save = renderHook(() => useSaveAnswers(7), { wrapper });

			await act(async () => {
				await save.result.current.mutateAsync([{ questionId: 1, rating: 4, comment: null }]);
			});

			await waitFor(() => expect(myWorkApi.assignments).toHaveBeenCalledTimes(2));
			expect(queryClient.isFetching()).toBe(0);
		});
	});
});
