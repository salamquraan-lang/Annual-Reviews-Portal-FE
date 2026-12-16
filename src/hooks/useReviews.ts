import { useQuery } from '@tanstack/react-query';
import { reviewsApi } from '../api/reviews';

export const reviewKeys = {
	all: ['reviews'] as const,
	form: (id: number) => [...reviewKeys.all, 'form', id] as const,
};

/**
 * One review form. It is never served from the cache: the cache does not follow the saves, so an old copy
 * would show answers that are already replaced (E9). The editor reads it once, then ignores refetches.
 */
export function useReviewForm(id: number | null) {
	return useQuery({
		queryKey: reviewKeys.form(id ?? 0),
		queryFn: () => reviewsApi.get(id as number),
		enabled: id !== null,
		gcTime: 0,
		staleTime: Infinity,
		refetchOnWindowFocus: false,
	});
}
