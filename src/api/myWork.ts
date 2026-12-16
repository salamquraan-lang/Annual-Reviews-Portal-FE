import { request } from './client';
import { toQuery } from './query';
import type { MyAssignments } from '../types/reviews';

export const myWorkApi = {
	/** Without a cycle id the server uses the open cycle and answers 404 NO_OPEN_CYCLE when there is none. */
	assignments: (cycleId?: number) =>
		request<MyAssignments>('GET', `/users/me/assignments${toQuery({ cycleId })}`, undefined, { auth: true }),
};
