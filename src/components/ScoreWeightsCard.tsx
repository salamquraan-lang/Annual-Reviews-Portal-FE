import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useScoreWeights, useSetScoreWeights } from '../hooks/useScoring';
import type { ReviewType } from '../types/questionBank';
import type { GroupWeights, ScoreWeightsInput } from '../types/scoring';
import { errorMessage, REVIEW_TYPE_LABELS } from '../utils/questionBank';
import { GROUP_TYPES, parseWeightPercent, weightProblems } from '../utils/scoring';
import { Alert } from './FormControls';

type Group = keyof ScoreWeightsInput;
type Texts = Record<Group, Record<ReviewType, string>>;

const GROUPS: { key: Group; label: string }[] = [
	{ key: 'withoutReports', label: 'People without reports' },
	{ key: 'managers', label: 'Managers' },
];
const TYPES: ReviewType[] = ['self', 'manager', 'peer', 'upward'];

function toTexts(weights: ScoreWeightsInput): Texts {
	const group = (values: GroupWeights) => ({
		self: String(values.self),
		manager: String(values.manager),
		peer: String(values.peer),
		upward: String(values.upward),
	});
	return { withoutReports: group(weights.withoutReports), managers: group(weights.managers) };
}

/** The typed weights, or null when one of them is not a whole number from 0 to 100. */
function parseTexts(texts: Texts): ScoreWeightsInput | null {
	const result = {} as ScoreWeightsInput;
	for (const { key } of GROUPS) {
		const values = {} as GroupWeights;
		for (const type of TYPES) {
			const weight = type === 'upward' && key === 'withoutReports' ? 0 : parseWeightPercent(texts[key][type]);
			if (weight === null) return null;
			values[type] = weight;
		}
		result[key] = values;
	}
	return result;
}

function sum(texts: Record<ReviewType, string>, types: ReviewType[]): number | null {
	let total = 0;
	for (const type of types) {
		const weight = parseWeightPercent(texts[type]);
		if (weight === null) return null;
		total += weight;
	}
	return total;
}

interface ScoreWeightsCardProps {
	cycleId: number;
}

/** SCR-1 and SCR-2: how much each review type counts in the final score. */
export function ScoreWeightsCard({ cycleId }: ScoreWeightsCardProps) {
	const { data, isPending, isError, error } = useScoreWeights(cycleId);
	const save = useSetScoreWeights(cycleId);
	const [texts, setTexts] = useState<Texts | null>(null);
	const [problems, setProblems] = useState<string[]>([]);
	const [saved, setSaved] = useState(false);

	// Follow the stored weights, for example after saving or after the cycle closed.
	useEffect(() => {
		if (data) setTexts(toTexts(data));
	}, [data]);

	function change(group: Group, type: ReviewType, value: string) {
		setTexts((current) => (current ? { ...current, [group]: { ...current[group], [type]: value } } : current));
		setSaved(false);
		setProblems([]);
	}

	function onSubmit(e: FormEvent) {
		e.preventDefault();
		if (!texts) return;
		const weights = parseTexts(texts);
		if (weights === null) {
			setProblems(['Each weight is a whole number from 0 to 100.']);
			return;
		}
		const found = weightProblems(weights);
		setProblems(found);
		if (found.length > 0) return;
		save.mutate(weights, { onSuccess: () => setSaved(true) });
	}

	const editable = data?.editable ?? false;
	const dirty = Boolean(data && texts && JSON.stringify(texts) !== JSON.stringify(toTexts(data)));

	return (
		<section className="card" aria-labelledby="score-weights-heading">
			<h2 id="score-weights-heading">Score weights</h2>
			<p className="muted small">
				How much each review type counts in the final score, in percent. Each column adds up to 100.
				{editable ? ' They can change while the cycle is a draft or open.' : ' They are locked once the cycle closes.'}
			</p>

			{isPending && <p className="muted">Loading weights…</p>}
			{isError && <Alert>{errorMessage(error, 'Could not load the score weights.')}</Alert>}

			{data && texts && (
				<form className="form" onSubmit={onSubmit} noValidate>
					<div className="table-wrap">
						<table className="table weights-table">
							<thead>
								<tr>
									<th scope="col">Review type</th>
									{GROUPS.map((group) => (
										<th scope="col" key={group.key}>
											{group.label}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{TYPES.map((type) => (
									<tr key={type}>
										<th scope="row">{REVIEW_TYPE_LABELS[type]}</th>
										{GROUPS.map((group) => (
											<td key={group.key}>
												{GROUP_TYPES[group.key].includes(type) ? (
													editable ? (
														<span className="weight-input weight-input--percent">
															<input
																type="number"
																inputMode="numeric"
																min={0}
																max={100}
																step={1}
																value={texts[group.key][type]}
																aria-label={`${REVIEW_TYPE_LABELS[type]} weight for ${group.label.toLowerCase()}`}
																disabled={save.isPending}
																onChange={(e) => change(group.key, type, e.target.value)}
															/>
															%
														</span>
													) : (
														`${texts[group.key][type]}%`
													)
												) : (
													<span className="muted" title="People without reports have no upward reviews.">
														—
													</span>
												)}
											</td>
										))}
									</tr>
								))}
							</tbody>
							<tfoot>
								<tr>
									<th scope="row">Total</th>
									{GROUPS.map((group) => {
										const total = sum(texts[group.key], GROUP_TYPES[group.key]);
										return (
											<td key={group.key} className={total === 100 ? undefined : 'weights-table__bad'}>
												{total === null ? '?' : `${total}%`}
											</td>
										);
									})}
								</tr>
							</tfoot>
						</table>
					</div>

					{problems.length > 0 && (
						<Alert>
							<ul>
								{problems.map((problem) => (
									<li key={problem}>{problem}</li>
								))}
							</ul>
						</Alert>
					)}
					{save.isError && <Alert>{errorMessage(save.error, 'Could not save the score weights.')}</Alert>}
					{saved && !dirty && <Alert kind="success">The score weights were saved.</Alert>}

					{editable && (
						<div className="form__actions">
							<button
								type="button"
								className="button"
								disabled={!dirty || save.isPending}
								onClick={() => {
									setTexts(toTexts(data));
									setProblems([]);
								}}
							>
								Undo changes
							</button>
							<button type="submit" className="button button--primary" disabled={!dirty || save.isPending}>
								{save.isPending ? 'Saving…' : 'Save weights'}
							</button>
						</div>
					)}
				</form>
			)}
		</section>
	);
}
