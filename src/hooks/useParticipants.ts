import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { assignmentsApi, participantsApi } from '../api/participants';
import type { AssignmentListParams, NotInCycleParams, ParticipantListParams } from '../types/participants';
import { cycleKeys } from './useCycles';

// Every key shares the root of the cycles, so opening, closing or reopening a cycle refreshes them.
export const participantKeys = {
	root: (cycleId: number) => [...cycleKeys.all, 'participants', cycleId] as const,
	list: (cycleId: number, params: ParticipantListParams) => [...participantKeys.root(cycleId), 'list', params] as const,
	detail: (cycleId: number, userId: number) => [...participantKeys.root(cycleId), 'detail', userId] as const,
	notInCycle: (cycleId: number, params: NotInCycleParams) =>
		[...participantKeys.root(cycleId), 'not-in-cycle', params] as const,
};

export const assignmentKeys = {
	root: (cycleId: number) => [...cycleKeys.all, 'assignments', cycleId] as const,
	list: (cycleId: number, params: AssignmentListParams) => [...assignmentKeys.root(cycleId), 'list', params] as const,
};

export function useParticipants(cycleId: number, params: ParticipantListParams) {
	return useQuery({
		queryKey: participantKeys.list(cycleId, params),
		queryFn: () => participantsApi.list(cycleId, params),
		placeholderData: keepPreviousData,
	});
}

export function useParticipant(cycleId: number, userId: number | null) {
	return useQuery({
		queryKey: participantKeys.detail(cycleId, userId ?? 0),
		queryFn: () => participantsApi.get(cycleId, userId as number),
		enabled: userId !== null,
	});
}

export function useAssignments(cycleId: number, params: AssignmentListParams) {
	return useQuery({
		queryKey: assignmentKeys.list(cycleId, params),
		queryFn: () => assignmentsApi.list(cycleId, params),
		placeholderData: keepPreviousData,
	});
}

export function useNotInCycle(cycleId: number, params: NotInCycleParams) {
	return useQuery({
		queryKey: participantKeys.notInCycle(cycleId, params),
		queryFn: () => participantsApi.listNotInCycle(cycleId, params),
		placeholderData: keepPreviousData,
	});
}
