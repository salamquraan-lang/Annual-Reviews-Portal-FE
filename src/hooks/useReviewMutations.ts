import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reviewsApi } from '../api/reviews';
import type { AnswerInput, ReviewForm } from '../types/reviews';
import { myWorkKeys } from './useMyWork';
import { reviewKeys } from './useReviews';

/** The saved answers are not copied into the form: the editor keeps its own text (E8). Only the flags follow. */
export function useSaveAnswers(assignmentId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (answers: AnswerInput[]) => reviewsApi.saveAnswers(assignmentId, answers),
		onSuccess: (saved) => {
			queryClient.setQueryData<ReviewForm>(reviewKeys.form(assignmentId), (old) =>
				old ? { ...old, assignment: { ...old.assignment, ...saved.assignment } } : old,
			);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: myWorkKeys.all }),
	});
}

export function useSubmitReview(assignmentId: number) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => reviewsApi.submit(assignmentId),
		onSuccess: (form) => {
			queryClient.setQueryData<ReviewForm>(reviewKeys.form(assignmentId), form);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: myWorkKeys.all }),
	});
}
