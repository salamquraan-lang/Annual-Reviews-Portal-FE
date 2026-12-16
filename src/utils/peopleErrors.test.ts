import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { peopleErrorMessage } from './peopleErrors';

const CODES = [
	'OWN_PEERS_NOT_ALLOWED',
	'TEAM_MEMBER_NOT_FOUND',
	'PARTICIPANT_NOT_FOUND',
	'PEER_NOT_FOUND',
	'PEER_NOT_ACTIVE',
	'PEER_IS_REVIEWEE',
	'PEER_IS_MANAGER',
	'PEER_IS_DIRECT_REPORT',
	'PEER_ALREADY_CHOSEN',
	'PEER_NOT_CHOSEN',
	'PEER_REVIEW_SUBMITTED',
	'CYCLE_NOT_OPEN',
	'REFRESH_NOT_ALLOWED',
	'USER_NOT_ACTIVE',
	'USER_WITHOUT_DEPARTMENT',
	'MANAGER_NOT_PARTICIPANT',
	'MANAGER_NOT_ACTIVE',
	'NETWORK_ERROR',
];

describe('peopleErrorMessage', () => {
	it.each(CODES)('has its own sentence for %s', (code) => {
		const text = peopleErrorMessage(new ApiError(409, code, 'SERVER TEXT'));
		expect(text).not.toBe('SERVER TEXT');
		expect(text.length).toBeGreaterThan(10);
		expect(text.endsWith('.')).toBe(true);
	});

	it('keeps the server text for a code it does not know', () => {
		expect(peopleErrorMessage(new ApiError(500, 'SOMETHING_NEW', 'The server had a problem.'))).toBe('The server had a problem.');
	});

	it('uses a fallback for an error that is not an ApiError', () => {
		expect(peopleErrorMessage(new Error('x'))).toBe('Something went wrong. Please try again.');
	});
});
