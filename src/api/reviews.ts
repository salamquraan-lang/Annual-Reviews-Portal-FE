import { request } from './client';
import type { AnswerInput, ReviewForm, SaveAnswersResponse } from '../types/reviews';

export const reviewsApi = {
	get: (id: number) => request<ReviewForm>('GET', `/assignments/${id}`, undefined, { auth: true }),
	saveAnswers: (id: number, answers: AnswerInput[]) =>
		request<SaveAnswersResponse>('PATCH', `/assignments/${id}/answers`, { answers }, { auth: true }),
	submit: (id: number) => request<ReviewForm>('POST', `/assignments/${id}/submit`, undefined, { auth: true }),
};
