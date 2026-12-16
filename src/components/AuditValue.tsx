import { valueLines } from '../utils/audit';

interface AuditValueProps {
	fieldKey: string;
	value: unknown;
}

/** A stored value as text, one line per item. Never HTML: the log holds what people typed (U28). */
export function AuditValue({ fieldKey, value }: AuditValueProps) {
	const lines = valueLines(fieldKey, value);
	return (
		<span className="audit-value">
			{lines.map((line, index) => (
				<span key={index} className="audit-value__line">
					{line}
				</span>
			))}
		</span>
	);
}
