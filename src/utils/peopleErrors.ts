import { ApiError } from '../api/client';
import { errorMessage } from './questionBank';

/** One sentence for every code the people routes can answer (E13). Other codes keep the server text. */
export function peopleErrorMessage(err: unknown): string {
	if (err instanceof ApiError) {
		switch (err.code) {
			case 'NETWORK_ERROR':
				return 'Check your connection and try again.';
			case 'OWN_PEERS_NOT_ALLOWED':
				return 'You cannot choose your own peers.';
			case 'TEAM_MEMBER_NOT_FOUND':
				return 'This person is not in your team.';
			case 'PARTICIPANT_NOT_FOUND':
			case 'PEER_NOT_FOUND':
				return 'This person does not take part in the cycle.';
			case 'PEER_NOT_ACTIVE':
			case 'USER_NOT_ACTIVE':
				return 'This person is not active.';
			case 'PEER_IS_REVIEWEE':
				return 'A person cannot be their own peer.';
			case 'PEER_IS_MANAGER':
				return 'The manager cannot be a peer.';
			case 'PEER_IS_DIRECT_REPORT':
				return 'A direct report cannot be a peer.';
			case 'PEER_ALREADY_CHOSEN':
				return 'This person is already a peer.';
			case 'PEER_NOT_CHOSEN':
				return 'This person is not a peer any more. The list was refreshed.';
			case 'PEER_REVIEW_SUBMITTED':
				return 'This peer has already submitted. A submitted review stays.';
			case 'CYCLE_NOT_OPEN':
				return 'Peers and snapshots change only while the cycle is open.';
			case 'REFRESH_NOT_ALLOWED':
				return 'You are part of this change. Another admin must refresh this person.';
			case 'USER_WITHOUT_DEPARTMENT':
				return 'This person has no department. Fix it in the user data first.';
			case 'MANAGER_NOT_PARTICIPANT':
				return 'The manager does not take part in this cycle.';
			case 'MANAGER_NOT_ACTIVE':
				return 'The manager is not active.';
		}
	}
	return errorMessage(err);
}
