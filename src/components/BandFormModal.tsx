import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useCreateBand, useUpdateBand } from '../hooks/useRewards';
import type { Band } from '../types/rewards';
import { errorMessage } from '../utils/questionBank';
import { bandChanges, toBandValues, validateBand } from '../utils/scoring';
import type { BandFormErrors, BandFormValues } from '../utils/scoring';
import { Alert, TextField } from './FormControls';
import { Modal } from './Modal';

const AMOUNT_ROWS = [
	['Manager', 'managerRaiseAmount', 'managerBonusAmount'],
	['Employee', 'employeeRaiseAmount', 'employeeBonusAmount'],
] as const;

interface BandFormModalProps {
	cycleId: number;
	/** The band to edit. Without it, the form adds a new one. */
	band?: Band;
	onClose: () => void;
}

/** RWD-2 and RWD-3. */
export function BandFormModal({ cycleId, band, onClose }: BandFormModalProps) {
	const create = useCreateBand(cycleId);
	const update = useUpdateBand(cycleId);
	const [values, setValues] = useState<BandFormValues>(toBandValues(band));
	const [errors, setErrors] = useState<BandFormErrors>({});
	const [formError, setFormError] = useState<string | null>(null);
	const busy = create.isPending || update.isPending;
	const formRef = useRef<HTMLFormElement>(null);

	// Inside a <dialog>, focus the first field once the dialog is open (autoFocus does not work there).
	useEffect(() => {
		const frame = window.requestAnimationFrame(() => formRef.current?.querySelector('input')?.focus());
		return () => window.cancelAnimationFrame(frame);
	}, []);

	function set(field: keyof BandFormValues, value: string) {
		setValues((current) => ({ ...current, [field]: value }));
	}

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setFormError(null);
		const { input, errors: found } = validateBand(values);
		setErrors(found);
		if (!input) return;
		try {
			if (!band) {
				await create.mutateAsync(input);
			} else {
				const changes = bandChanges(band, input);
				if (Object.keys(changes).length > 0) await update.mutateAsync({ id: band.id, changes });
			}
			onClose();
		} catch (err) {
			setFormError(errorMessage(err, 'Could not save the band.'));
		}
	}

	return (
		<Modal title={band ? 'Edit reward band' : 'Add reward band'} onClose={onClose}>
			<form ref={formRef} className="form" onSubmit={handleSubmit} noValidate>
				<p className="muted small">
					A band holds the final scores from its minimum up to, but not including, its maximum. A band that
					ends at 10.00 also holds 10.00. Scores are out of 10.
				</p>
				<p className="muted small">
					Amounts are whole shekels. A raise is added to the monthly salary (at most ₪3,000) and a bonus is paid
					once (at most ₪20,000). People with the manager role get the manager amounts; everyone else gets the
					employee amounts.
				</p>
				<div className="form__row">
					<TextField
						label="Minimum score"
						inputMode="decimal"
						placeholder="2.00"
						value={values.minScore}
						error={errors.minScore}
						onChange={(e) => set('minScore', e.target.value)}
					/>
					<TextField
						label="Maximum score"
						inputMode="decimal"
						placeholder="10.00"
						value={values.maxScore}
						error={errors.maxScore}
						onChange={(e) => set('maxScore', e.target.value)}
					/>
				</div>
				{AMOUNT_ROWS.map(([who, raiseField, bonusField]) => (
					<div className="form__row" key={who}>
						<TextField
							label={`${who} raise (₪ / month)`}
							inputMode="numeric"
							placeholder="0"
							value={values[raiseField]}
							error={errors[raiseField]}
							onChange={(e) => set(raiseField, e.target.value)}
						/>
						<TextField
							label={`${who} bonus (₪)`}
							inputMode="numeric"
							placeholder="0"
							value={values[bonusField]}
							error={errors[bonusField]}
							onChange={(e) => set(bonusField, e.target.value)}
						/>
					</div>
				))}
				{formError && <Alert>{formError}</Alert>}
				<div className="form__actions">
					<button type="button" className="button" onClick={onClose} disabled={busy}>
						Cancel
					</button>
					<button type="submit" className="button button--primary" disabled={busy}>
						{busy ? 'Saving…' : band ? 'Save band' : 'Add band'}
					</button>
				</div>
			</form>
		</Modal>
	);
}
