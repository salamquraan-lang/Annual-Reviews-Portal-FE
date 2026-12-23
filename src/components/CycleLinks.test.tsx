import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeCycle } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { CycleLinks } from './CycleLinks';

describe('CycleLinks', () => {
	it('links to every page of an open cycle', () => {
		renderWithProviders(<CycleLinks cycle={makeCycle({ id: 5, status: 'open' })} />);
		expect(screen.getByRole('link', { name: 'Review forms' })).toHaveAttribute('href', '/cycles/5/templates');
		expect(screen.getByRole('link', { name: 'Participants' })).toHaveAttribute('href', '/cycles/5/participants');
		expect(screen.getByRole('link', { name: 'Assignments' })).toHaveAttribute('href', '/cycles/5/assignments');
		expect(screen.getByRole('link', { name: 'Peer gaps' })).toHaveAttribute('href', '/cycles/5/peer-gaps');
	});

	it('offers only the forms for a draft, and says when the people appear', () => {
		renderWithProviders(<CycleLinks cycle={makeCycle({ id: 5, status: 'draft' })} />);
		expect(screen.getByRole('link', { name: 'Review forms' })).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Participants' })).not.toBeInTheDocument();
		expect(screen.getByText('People, assignments and peers appear when the cycle opens.')).toBeInTheDocument();
	});

	it.each(['closed', 'finalized'] as const)('keeps the people pages for a %s cycle', (status) => {
		renderWithProviders(<CycleLinks cycle={makeCycle({ id: 5, status })} />);
		expect(screen.getByRole('link', { name: 'Participants' })).toBeInTheDocument();
	});
});
