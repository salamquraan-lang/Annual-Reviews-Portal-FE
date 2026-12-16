import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { CycleLinks } from './CycleLinks';

describe('CycleLinks history link', () => {
	it.each(['draft', 'open', 'closed', 'finalized'] as const)('links a %s cycle to its history', (status) => {
		renderWithProviders(<CycleLinks cycle={makeCycle({ id: 5, status })} />);
		expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute('href', '/audit-log/cycles/5');
	});
});
