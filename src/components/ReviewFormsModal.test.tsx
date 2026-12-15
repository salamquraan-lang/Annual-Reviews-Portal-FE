import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cyclesApi } from '../api/cycles';
import { criteriaApi, questionsApi } from '../api/questionBank';
import { QuestionBankPage } from '../pages/QuestionBankPage';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';

vi.mock('../api/cycles');
vi.mock('../api/questionBank');

beforeEach(() => {
	vi.mocked(cyclesApi.list).mockReset();
	vi.mocked(criteriaApi.list).mockResolvedValue({ items: [] });
	vi.mocked(questionsApi.list).mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 });
});

describe('Review forms button on the Question bank', () => {
	it('lists the cycles and links each one to its forms', async () => {
		vi.mocked(cyclesApi.list).mockResolvedValue({
			items: [
				makeCycle({ id: 7, name: 'Mid-year review 2027', status: 'draft' }),
				makeCycle({ id: 6, name: 'Annual review 2026', status: 'open' }),
			],
			page: 1,
			pageSize: 100,
			total: 2,
		});
		renderWithProviders(<QuestionBankPage />, '/question-bank');
		await userEvent.setup().click(screen.getByRole('button', { name: 'Review forms' }));

		const list = await within(screen.getByRole('dialog')).findByRole('list', { name: 'Cycles' });
		expect(within(list).getByRole('link', { name: 'Edit forms' })).toHaveAttribute('href', '/cycles/7/templates');
		expect(within(list).getByRole('link', { name: 'View forms' })).toHaveAttribute('href', '/cycles/6/templates');
	});

	it('explains when there are no cycles yet', async () => {
		vi.mocked(cyclesApi.list).mockResolvedValue({ items: [], page: 1, pageSize: 100, total: 0 });
		renderWithProviders(<QuestionBankPage />, '/question-bank');
		await userEvent.setup().click(screen.getByRole('button', { name: 'Review forms' }));
		expect(await screen.findByText(/There are no cycles yet/)).toBeInTheDocument();
	});
});
