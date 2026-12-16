import { useDepartmentRows } from '../hooks/useDepartmentRows';
import { sortDepartments } from '../utils/departments';

interface DepartmentFilterProps {
	value: number | undefined;
	onChange: (value: number | undefined) => void;
}

/**
 * A short department list for a toolbar. The tree is for admins, so a manager never sees this (decision 7).
 * It shows nothing when the tree cannot be loaded, because a filter that cannot work should not be offered.
 */
export function DepartmentFilter({ value, onChange }: DepartmentFilterProps) {
	const { rows, isPending, isError } = useDepartmentRows();
	if (isError) return null;

	const options = sortDepartments(
		rows.filter((row) => row.isActive || row.id === value),
		'name-asc',
	);

	return (
		<label className="toolbar__field">
			Department
			<select
				value={value ?? ''}
				disabled={isPending}
				onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
			>
				<option value="">All departments</option>
				{options.map((row) => (
					<option key={row.id} value={row.id}>
						{row.ancestors.length === 0 ? row.name : `${row.name} — ${row.ancestors.join(' › ')}`}
					</option>
				))}
			</select>
		</label>
	);
}
