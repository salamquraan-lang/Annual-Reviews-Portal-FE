import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LeftOutPeople } from './LeftOutPeople';

describe('LeftOutPeople', () => {
	it('shows nothing when nobody is left out', () => {
		const { container } = render(
			<LeftOutPeople readiness={{ ready: true, problems: [], warnings: [], skippedCount: 0, tooNewCount: 0 }} />,
		);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows nothing for an answer from a server that does not know the rule yet', () => {
		const { container } = render(<LeftOutPeople readiness={{ ready: true, problems: [] }} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('counts the people and says that the opening is not blocked', () => {
		render(
			<LeftOutPeople
				readiness={{
					ready: true,
					problems: [],
					warnings: [{ code: 'USER_WITHOUT_MANAGER', message: 'Cleo has no manager.', userId: 1 }],
					skippedCount: 3,
					tooNewCount: 2,
				}}
			/>,
		);
		expect(screen.getByRole('heading', { name: '3 people will not be in this cycle' })).toBeInTheDocument();
		expect(screen.getByText(/does not stop you from opening the cycle/)).toBeInTheDocument();
	});

	it('uses the singular for one person', () => {
		render(
			<LeftOutPeople
				readiness={{
					ready: true,
					problems: [],
					warnings: [{ code: 'USER_WITHOUT_DEPARTMENT', message: 'Eli has no department.', userId: 2 }],
					skippedCount: 1,
					tooNewCount: 0,
				}}
			/>,
		);
		expect(screen.getByRole('heading', { name: '1 person will not be in this cycle' })).toBeInTheDocument();
	});

	it('groups the names by reason and keeps the "more" line in its group', () => {
		render(
			<LeftOutPeople
				readiness={{
					ready: true,
					problems: [],
					warnings: [
						{ code: 'USER_WITHOUT_DEPARTMENT', message: 'Eli has no department.', userId: 2 },
						{ code: 'USER_WITHOUT_DEPARTMENT', message: '6 more users have no department.' },
						{ code: 'MANAGER_NOT_ACTIVE', message: "Zoe's manager, Mona, is not active.", userId: 3 },
					],
					skippedCount: 8,
					tooNewCount: 0,
				}}
			/>,
		);
		expect(screen.getByRole('heading', { name: 'No department' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Manager is not active' })).toBeInTheDocument();
		expect(screen.queryByRole('heading', { name: 'No manager' })).not.toBeInTheDocument();
		expect(screen.getByText('6 more users have no department.')).toBeInTheDocument();
		expect(screen.getByText("Zoe's manager, Mona, is not active.")).toBeInTheDocument();
	});

	it('explains that the head of the company is expected under no manager', () => {
		render(
			<LeftOutPeople
				readiness={{
					ready: true,
					problems: [],
					warnings: [{ code: 'USER_WITHOUT_MANAGER', message: 'Cleo has no manager.', userId: 1 }],
					skippedCount: 1,
					tooNewCount: 0,
				}}
			/>,
		);
		expect(screen.getByText(/head of the company/)).toBeInTheDocument();
	});

	it('mentions the too-new people as one count, without names', () => {
		render(
			<LeftOutPeople
				readiness={{ ready: true, problems: [], warnings: [], skippedCount: 2, tooNewCount: 2 }}
			/>,
		);
		expect(screen.getByText(/2 people were hired less than 6 months before the cycle starts/)).toBeInTheDocument();
	});
});
