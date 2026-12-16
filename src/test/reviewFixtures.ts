import type { MyAssignment, MyAssignments, ReviewAnswer, ReviewForm, ReviewQuestion } from '../types/reviews';

export function makeQuestion(
	id: number,
	kind: 'rating' | 'text' = 'rating',
	answer: ReviewAnswer | null = null,
): ReviewQuestion {
	return { id, text: `Question ${id}`, kind, answer };
}

/** Three rating questions (1, 2, 4) and one written question (3). */
export function makeForm(overrides: Partial<ReviewForm> = {}): ReviewForm {
	return {
		assignment: {
			id: 7,
			reviewType: 'peer',
			status: 'pending',
			submittedAt: null,
			editable: true,
			overdue: false,
		},
		cycle: { id: 1, name: 'Annual 2026', status: 'open', endDate: '2026-12-31' },
		reviewee: { id: 20, name: 'Dana Cohen' },
		reviewer: null,
		template: { name: 'Peer form' },
		sections: [
			{
				criterion: { id: 1, name: 'Communication' },
				questions: [makeQuestion(1), makeQuestion(2), makeQuestion(3, 'text')],
			},
			{ criterion: { id: 2, name: 'Teamwork' }, questions: [makeQuestion(4)] },
		],
		...overrides,
	};
}

/** The same form after a submit: locked, every answer filled. */
export function makeSubmittedForm(overrides: Partial<ReviewForm> = {}): ReviewForm {
	const form = makeForm({
		sections: [
			{
				criterion: { id: 1, name: 'Communication' },
				questions: [
					makeQuestion(1, 'rating', { rating: 4, comment: 'Clear in meetings' }),
					makeQuestion(2, 'rating', { rating: 5, comment: null }),
					makeQuestion(3, 'text', { rating: null, comment: 'Keep going' }),
				],
			},
			{ criterion: { id: 2, name: 'Teamwork' }, questions: [makeQuestion(4, 'rating', { rating: 3, comment: null })] },
		],
		...overrides,
	});
	form.assignment = { ...form.assignment, status: 'submitted', submittedAt: '2026-12-03T10:15:00Z', editable: false };
	return form;
}

export function makeMyAssignment(id: number, overrides: Partial<MyAssignment> = {}): MyAssignment {
	return {
		id,
		reviewType: 'peer',
		status: 'pending',
		submittedAt: null,
		overdue: false,
		reviewee: { id: 100 + id, name: `Person ${id}` },
		...overrides,
	};
}

export function makeMyAssignments(items: MyAssignment[]): MyAssignments {
	return { cycle: { id: 1, name: 'Annual 2026', status: 'open', endDate: '2026-12-31' }, items };
}
