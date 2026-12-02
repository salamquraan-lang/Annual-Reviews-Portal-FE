import { PROPOSAL_STATUS_LABELS } from '../types/rewards';
import type { ProposalStatus } from '../types/rewards';
import { Badge } from './Badge';
import type { BadgeTone } from './Badge';

const TONES: Record<ProposalStatus, BadgeTone> = {
	proposed: 'neutral',
	approved: 'success',
	rejected: 'danger',
};

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
	return <Badge tone={TONES[status]}>{PROPOSAL_STATUS_LABELS[status]}</Badge>;
}
