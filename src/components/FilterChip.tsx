interface FilterChipProps {
	label: string;
	onRemove: () => void;
}

/** A filter that comes from a link and has no picker. One click removes it (U23). */
export function FilterChip({ label, onRemove }: FilterChipProps) {
	return (
		<span className="chip">
			{label}
			<button type="button" className="chip__remove" aria-label={`Remove filter: ${label}`} onClick={onRemove}>
				×
			</button>
		</span>
	);
}
