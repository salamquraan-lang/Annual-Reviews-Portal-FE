import { peerWarning } from '../utils/peers';
import { Badge } from './Badge';

/** "Needs 1 more" below three peers, and nothing at three or more (U20). Words, not colour alone (U15). */
export function PeerCountBadge({ chosen }: { chosen: number }) {
	const warning = peerWarning(chosen);
	return warning ? <Badge tone="warning">{warning}</Badge> : null;
}
