import { peopleErrorMessage } from '../utils/peopleErrors';

interface QueryErrorProps {
	error: unknown;
	fallback: string;
	onRetry: () => void;
}

/** What went wrong and what to do (U11). */
export function QueryError({ error, fallback, onRetry }: QueryErrorProps) {
	return (
		<div className="state-message state-message--error">
			<p>{peopleErrorMessage(error) || fallback}</p>
			<button type="button" className="button" onClick={onRetry}>
				Try again
			</button>
		</div>
	);
}
