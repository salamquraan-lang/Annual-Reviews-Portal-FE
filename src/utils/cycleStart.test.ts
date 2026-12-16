import { describe, expect, it } from 'vitest';
import { makeCycle } from '../test/fixtures';
import { applyStart, blankCycleValues, startValues } from './cycleStart';

const annual2026 = makeCycle({ id: 2, name: 'Annual 2026' });
const midyear2026 = makeCycle({
	id: 3,
	name: 'Midyear 2026',
	type: 'midyear',
	startDate: '2026-06-01',
	endDate: '2026-06-30',
});

describe('blankCycleValues', () => {
	it('is an empty Annual form for the current year', () => {
		expect(blankCycleValues()).toEqual({
			name: '',
			type: 'annual',
			year: String(new Date().getFullYear()),
			startDate: '',
			endDate: '',
		});
	});
});

describe('startValues', () => {
	it('is the blank form without a source cycle', () => {
		expect(startValues(null)).toEqual(blankCycleValues());
	});

	it('suggests the next year for a source cycle', () => {
		expect(startValues(annual2026)).toEqual({
			name: 'Annual 2027',
			type: 'annual',
			year: '2027',
			startDate: '2027-01-01',
			endDate: '2027-12-31',
		});
	});

	it('keeps the type of the source', () => {
		expect(startValues(midyear2026)).toMatchObject({ type: 'midyear', name: 'Midyear 2027' });
	});
});

describe('applyStart', () => {
	it('fills every field of a blank form from the chosen cycle', () => {
		expect(applyStart(blankCycleValues(), null, annual2026)).toEqual(startValues(annual2026));
	});

	it('keeps a field the admin typed and fills the others', () => {
		const typed = { ...blankCycleValues(), name: 'Our yearly review' };
		expect(applyStart(typed, null, annual2026)).toEqual({
			...startValues(annual2026),
			name: 'Our yearly review',
		});
	});

	it('moves the fields that still hold the old suggestion to the new cycle', () => {
		const current = startValues(annual2026);
		expect(applyStart(current, annual2026, midyear2026)).toEqual(startValues(midyear2026));
	});

	it('keeps an edited date when the source changes', () => {
		const current = { ...startValues(annual2026), endDate: '2027-11-30' };
		expect(applyStart(current, annual2026, midyear2026)).toEqual({
			...startValues(midyear2026),
			endDate: '2027-11-30',
		});
	});

	it('goes back to the blank form when the source is removed', () => {
		const current = startValues(annual2026);
		expect(applyStart(current, annual2026, null)).toEqual(blankCycleValues());
	});

	it('keeps the typed name when the source is removed', () => {
		const current = { ...startValues(annual2026), name: 'Our yearly review' };
		expect(applyStart(current, annual2026, null)).toEqual({
			...blankCycleValues(),
			name: 'Our yearly review',
		});
	});

	it('changes nothing when the starting point stays the same', () => {
		const current = { ...startValues(annual2026), name: 'Edited' };
		expect(applyStart(current, annual2026, annual2026)).toEqual(current);
	});
});
