import type { NotInCyclePerson } from '../types/participants';

export function makeNotInCyclePerson(overrides: Partial<NotInCyclePerson> = {}): NotInCyclePerson {
	return {
		user: { id: 7, name: 'Nia New' },
		department: { id: 2, name: 'Engineering' },
		manager: { id: 3, name: 'Mona Manager', isActive: true },
		reason: null,
		eligibleFrom: null,
		...overrides,
	};
}
