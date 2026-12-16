import { formatDateTime } from '../utils/scoring';
import { formatUtc } from '../utils/audit';

/** The time in the reader's zone. UTC is one hover away (U27). */
export function AuditTime({ value }: { value: string }) {
	return (
		<time dateTime={value} title={formatUtc(value)}>
			{formatDateTime(value)}
		</time>
	);
}
