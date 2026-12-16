import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { RATING_VALUES } from '../utils/reviews';

interface RatingInputProps {
	/** Shared by the five radios. Unique per question. */
	name: string;
	/** The id of the element that holds the question text. */
	labelledBy: string;
	describedBy?: string;
	value: number | null;
	invalid?: boolean;
	onChange: (value: number | null) => void;
}

/**
 * A rating from 1 to 5 as native radios (U14, U15): arrow keys, screen readers and focus come from the browser.
 * The keys 1 to 5 choose a rating directly.
 */
export function RatingInput({ name, labelledBy, describedBy, value, invalid, onChange }: RatingInputProps) {
	const groupRef = useRef<HTMLDivElement>(null);

	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const number = RATING_VALUES.find((v) => String(v) === event.key);
		if (number === undefined) return;
		event.preventDefault();
		onChange(number);
		groupRef.current?.querySelector<HTMLInputElement>(`input[value="${number}"]`)?.focus();
	}

	return (
		<div
			ref={groupRef}
			className="review-rating"
			role="radiogroup"
			aria-labelledby={labelledBy}
			aria-describedby={describedBy}
			aria-invalid={invalid ? true : undefined}
			aria-required="true"
			onKeyDown={handleKeyDown}
		>
			<span className="review-rating__end" aria-hidden="true">
				Lowest
			</span>
			{RATING_VALUES.map((number) => {
				const id = `${name}-${number}`;
				return (
					<span key={number} className="review-rating__option">
						<input
							id={id}
							type="radio"
							className="visually-hidden"
							name={name}
							value={number}
							checked={value === number}
							onChange={() => onChange(number)}
						/>
						<label htmlFor={id} className="review-rating__pill">
							{number}
						</label>
					</span>
				);
			})}
			<span className="review-rating__end" aria-hidden="true">
				Highest
			</span>
			{value !== null && (
				<button type="button" className="link-button small" onClick={() => onChange(null)}>
					Clear
				</button>
			)}
		</div>
	);
}
