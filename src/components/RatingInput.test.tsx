import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RatingInput } from './RatingInput';

function setup(value: number | null = null, invalid = false) {
	const onChange = vi.fn();
	render(
		<>
			<p id="label">Explains decisions clearly</p>
			<RatingInput name="r" labelledBy="label" value={value} invalid={invalid} onChange={onChange} />
		</>,
	);
	return { onChange, user: userEvent.setup() };
}

describe('RatingInput', () => {
	it('is a radio group named by the question, with the values 1 to 5', () => {
		setup();
		const group = screen.getByRole('radiogroup', { name: 'Explains decisions clearly' });
		expect(group).toBeInTheDocument();
		expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['1', '2', '3', '4', '5']);
	});

	it('chooses a rating by click', async () => {
		const { onChange, user } = setup();
		await user.click(screen.getByLabelText('4'));
		expect(onChange).toHaveBeenCalledWith(4);
	});

	it('chooses a rating with the keys 1 to 5 and ignores other keys', async () => {
		const { onChange, user } = setup();
		screen.getByLabelText('1').focus();
		await user.keyboard('3');
		expect(onChange).toHaveBeenCalledWith(3);
		onChange.mockClear();
		await user.keyboard('9a');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('shows the chosen rating and lets it be cleared', async () => {
		const { onChange, user } = setup(2);
		expect(screen.getByLabelText('2')).toBeChecked();
		await user.click(screen.getByRole('button', { name: 'Clear' }));
		expect(onChange).toHaveBeenCalledWith(null);
	});

	it('has no Clear button when nothing is chosen', () => {
		setup(null);
		expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
	});

	it('marks the group invalid', () => {
		setup(null, true);
		expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
	});
});
