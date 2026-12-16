import type { Readiness } from '../types/cycles';

const GROUPS = [
	{ code: 'USER_WITHOUT_DEPARTMENT', title: 'No department', hint: undefined },
	{
		code: 'USER_WITHOUT_MANAGER',
		title: 'No manager',
		hint: 'If this is the head of the company, that is expected.',
	},
	{ code: 'MANAGER_NOT_ACTIVE', title: 'Manager is not active', hint: undefined },
];

interface LeftOutPeopleProps {
	readiness: Readiness;
}

/** The people the cycle would leave out if it opened now. It never blocks the opening. */
export function LeftOutPeople({ readiness }: LeftOutPeopleProps) {
	const skipped = readiness.skippedCount ?? 0;
	if (skipped === 0) return null;

	const warnings = readiness.warnings ?? [];
	const tooNew = readiness.tooNewCount ?? 0;

	return (
		<section className="left-out" aria-label="People left out of this cycle">
			<h3 className="left-out__title">
				{skipped} {skipped === 1 ? 'person' : 'people'} will not be in this cycle
			</h3>
			<p className="muted">
				This does not stop you from opening the cycle. After it opens, you can add the people who
				qualify by then.
			</p>

			{GROUPS.map((group) => {
				const items = warnings.filter((warning) => warning.code === group.code);
				if (items.length === 0) return null;
				return (
					<div key={group.code}>
						<h4>{group.title}</h4>
						{group.hint && <p className="muted small">{group.hint}</p>}
						<ul>
							{items.map((item, index) => (
								<li key={index}>{item.message}</li>
							))}
						</ul>
					</div>
				);
			})}

			{tooNew > 0 && (
				<p className="muted">
					{tooNew} {tooNew === 1 ? 'person was' : 'people were'} hired less than 6 months before the
					cycle starts.
				</p>
			)}
		</section>
	);
}
