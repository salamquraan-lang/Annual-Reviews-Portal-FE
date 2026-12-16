import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './client';
import { participantsApi } from './participants';

vi.mock('./client');

describe('participantsApi', () => {
	beforeEach(() => {
		vi.mocked(request).mockResolvedValue({});
	});

	it('asks for the people who are not in the cycle, with the filters in the query', async () => {
		await participantsApi.listNotInCycle(4, { reason: 'READY_TO_ADD', search: 'nia', page: 2, pageSize: 20 });

		expect(request).toHaveBeenCalledWith(
			'GET',
			'/cycles/4/participants/not-in-cycle?reason=READY_TO_ADD&search=nia&page=2&pageSize=20',
			undefined,
			{ auth: true },
		);
	});

	it('sends no query when there are no filters', async () => {
		await participantsApi.listNotInCycle(4);

		expect(request).toHaveBeenCalledWith('GET', '/cycles/4/participants/not-in-cycle', undefined, {
			auth: true,
		});
	});

	it('adds a person with their id in the body', async () => {
		await participantsApi.add(4, 9);

		expect(request).toHaveBeenCalledWith('POST', '/cycles/4/participants', { userId: 9 }, { auth: true });
	});
});
