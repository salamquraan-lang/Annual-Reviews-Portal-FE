import { useQuery } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { myWorkApi } from '../api/myWork';

export const myWorkKeys = {
	all: ['my-work'] as const,
	assignments: (cycleId?: number) => [...myWorkKeys.all, 'assignments', cycleId ?? 'open'] as const,
};

/** My reviews in the open cycle. Null data means no cycle is open, which is a normal state. */
export function useMyAssignments(enabled = true) {
	return useQuery({
		queryKey: myWorkKeys.assignments(),
		queryFn: async () => {
			try {
				return await myWorkApi.assignments();
			} catch (err) {
				if (err instanceof ApiError && err.code === 'NO_OPEN_CYCLE') return null;
				throw err;
			}
		},
		enabled,
	});
}
