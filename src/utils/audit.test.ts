import { describe, expect, it } from 'vitest';
import { makeEntry } from '../test/auditFixtures';
import {
	ACTION_LABELS,
	AUDIT_ACTIONS,
	AUDIT_PAGE_SIZE,
	AUDIT_TABLES,
	actionTitle,
	actionsFor,
	diffFields,
	fieldLabel,
	fieldLine,
	formatUtc,
	hasAuditFilters,
	hasFilterError,
	historyPath,
	humanize,
	isRecordKey,
	participantRecordKey,
	parseAuditFilters,
	reasonOf,
	recordLabel,
	recordPath,
	shortChangeId,
	summarizeEntry,
	tableLabel,
	tablesFor,
	toAuditParams,
	valueLines,
} from './audit';

function params(query: string) {
	return new URLSearchParams(query);
}

describe('tables and actions', () => {
	it('labels every table and every action the backend allows (E18)', () => {
		for (const table of AUDIT_TABLES) {
			expect(tableLabel(table), table).not.toContain('_');
			for (const action of actionsFor(table)) {
				expect(ACTION_LABELS[action], `${table}.${action}`).toBeDefined();
				expect(actionTitle(table, action), `${table}.${action}`).not.toContain('(');
			}
		}
		expect(AUDIT_ACTIONS).toHaveLength(27);
		expect(AUDIT_TABLES).toHaveLength(10);
	});

	it('knows the actions of each table', () => {
		expect(actionsFor('cycles')).toContain('reopen');
		expect(actionsFor('assignments')).toEqual(['submit']);
		expect(actionsFor('cycles')).not.toContain('submit');
	});

	it('offers every action when no table is chosen, and none for an unknown table', () => {
		expect(actionsFor(undefined)).toEqual(AUDIT_ACTIONS);
		expect(actionsFor('invoices')).toEqual([]);
	});

	it('limits a super admin to users and departments (L7)', () => {
		expect(tablesFor('super_admin')).toEqual(['users', 'departments']);
		expect(tablesFor('admin')).toEqual(AUDIT_TABLES);
		expect(tablesFor(undefined)).toEqual(AUDIT_TABLES);
	});

	it('falls back to the raw names for what it does not know (U29)', () => {
		expect(tableLabel('invoices')).toBe('Invoices');
		expect(actionTitle('invoices', 'export_all')).toBe('Export all (invoices)');
		expect(actionTitle('cycles', 'archive')).toBe('Archived cycle');
	});

	it('humanizes names', () => {
		expect(humanize('move_users')).toBe('Move users');
		expect(humanize('createdAssignmentIds')).toBe('Created assignment ids');
		expect(humanize('')).toBe('');
	});
});

describe('records', () => {
	it('names the record of a row', () => {
		expect(recordLabel('cycles', '5')).toBe('Cycle #5');
		expect(recordLabel('cycle_participants', '5:9')).toBe('Cycle 5, person 9');
		expect(recordLabel('results', '5:9')).toBe('Cycle 5, person 9');
		expect(recordLabel('assignments', '12')).toBe('Review #12');
		expect(recordLabel('score_weights', '5')).toBe('Score weights of cycle 5');
		expect(recordLabel('invoices', '3')).toBe('Invoices #3');
	});

	it('links to the record when there is a page for it, and not after a delete', () => {
		expect(recordPath('cycles', '5', 'reopen')).toBe('/cycles/5');
		expect(recordPath('cycle_participants', '5:9', 'refresh')).toBe('/cycles/5/participants/9');
		expect(recordPath('cycles', '5', 'delete')).toBeNull();
		expect(recordPath('departments', '3', 'rename')).toBeNull();
		expect(recordPath('cycles', '5:9', 'update')).toBeNull();
	});

	it('builds the address of a history', () => {
		expect(historyPath('cycle_participants', participantRecordKey(5, 9))).toBe('/audit-log/cycle_participants/5%3A9');
	});

	it('checks a record key the way the server does', () => {
		for (const good of ['5', '5:9', '5:9:2', '1234567890']) expect(isRecordKey(good), good).toBe(true);
		for (const bad of ['', '0', '05', '5:', ':5', 'a', '5:9:2:1', '5 9', '12345678901', '-1']) expect(isRecordKey(bad), bad).toBe(false);
	});

	it('shortens a change id', () => {
		expect(shortChangeId('3f0c9a1b2d4e4f60a7b8c9d0e1f29087')).toBe('3f0c…9087');
		expect(shortChangeId('abc')).toBe('abc');
	});
});

describe('values', () => {
	it('shows null, booleans and numbers', () => {
		expect(valueLines('x', null)).toEqual(['—']);
		expect(valueLines('isActive', true)).toEqual(['Yes']);
		expect(valueLines('isActive', false)).toEqual(['No']);
		expect(valueLines('year', 2026)).toEqual(['2026']);
		expect(valueLines('note', '')).toEqual(['—']);
	});

	it('shows an id with a hash, a word as a word', () => {
		expect(valueLines('departmentId', 4)).toEqual(['#4']);
		expect(valueLines('managerId', null)).toEqual(['—']);
		expect(valueLines('decidedBy', 7)).toEqual(['#7']);
		expect(valueLines('status', 'open')).toEqual(['Open']);
		expect(valueLines('role', 'super_admin')).toEqual(['Super admin']);
		expect(valueLines('name', 'Annual 2026')).toEqual(['Annual 2026']);
	});

	it('shows a list of ids on one line, a list of objects one line each', () => {
		expect(valueLines('createdAssignmentIds', [11, 12])).toEqual(['#11, #12']);
		expect(valueLines('createdAssignmentIds', [])).toEqual(['—']);
		expect(
			valueLines('removedAssignments', [
				{ assignmentId: 5, reviewType: 'peer', status: 'draft' },
				{ assignmentId: 6, reviewType: 'upward', status: 'submitted' },
			]),
		).toEqual(['Review: #5, Review type: Peer, Status: Draft', 'Review: #6, Review type: Upward, Status: Submitted']);
	});

	it('keeps markup as text', () => {
		expect(valueLines('name', '<img src=x onerror=alert(1)>')).toEqual(['<img src=x onerror=alert(1)>']);
	});

	it('labels fields for people', () => {
		expect(fieldLabel('departmentId')).toBe('Department');
		expect(fieldLabel('removedAssignments')).toBe('Removed reviews');
		expect(fieldLabel('startDate')).toBe('Start date');
		expect(fieldLabel('somethingNew')).toBe('Something new');
	});
});

describe('diffFields', () => {
	it('shows before and after of an update, and drops what did not change', () => {
		const fields = diffFields({ status: 'closed', name: 'A' }, { status: 'open', name: 'A' });
		expect(fields).toHaveLength(1);
		expect(fields[0]).toMatchObject({ key: 'status', label: 'Status', hasBefore: true, hasAfter: true });
	});

	it('shows only the new side of a create', () => {
		const fields = diffFields(null, { name: 'Annual 2026', year: 2026 });
		expect(fields.map((f) => [f.key, f.hasBefore, f.hasAfter])).toEqual([
			['name', false, true],
			['year', false, true],
		]);
	});

	it('shows only the old side of a delete', () => {
		const fields = diffFields({ name: 'Annual 2026' }, null);
		expect(fields.map((f) => [f.key, f.hasBefore, f.hasAfter])).toEqual([['name', true, false]]);
	});

	it('never lists the reason as a field', () => {
		expect(diffFields({ status: 'closed' }, { status: 'open', reason: 'Late.' }).map((f) => f.key)).toEqual(['status']);
	});

	it('returns nothing for a row with no values', () => {
		expect(diffFields(null, null)).toEqual([]);
	});

	it('writes a change as one line', () => {
		const [status] = diffFields({ status: 'closed' }, { status: 'open' });
		expect(fieldLine(status)).toBe('Status: Closed → Open');
		const [created] = diffFields(null, { name: 'A' });
		expect(fieldLine(created)).toBe('Name: A');
		const [removed] = diffFields({ name: 'A' }, null);
		expect(fieldLine(removed)).toBe('Name: A (removed)');
	});
});

describe('reasonOf and summarizeEntry', () => {
	it('reads the reason from the new values', () => {
		expect(reasonOf(makeEntry(1))).toBe('Late peer reviews.');
		expect(reasonOf(makeEntry(1, { newValues: { status: 'open' } }))).toBeNull();
		expect(reasonOf(makeEntry(1, { newValues: { reason: '   ' } }))).toBeNull();
		expect(reasonOf(makeEntry(1, { newValues: { reason: 5 } }))).toBeNull();
	});

	it('summarizes the traced row of the design (6.2)', () => {
		const summary = summarizeEntry(makeEntry(41));
		expect(summary.title).toBe('Reopened the cycle');
		expect(summary.record).toBe('Cycle #5');
		expect(summary.reason).toBe('Late peer reviews.');
		expect(summary.fields.map(fieldLine)).toEqual(['Status: Closed → Open']);
	});

	it('summarizes an unknown row without failing', () => {
		const summary = summarizeEntry(makeEntry(1, { table: 'invoices', action: 'export_all', oldValues: null, newValues: null }));
		expect(summary.title).toBe('Export all (invoices)');
		expect(summary.fields).toEqual([]);
	});
});

describe('formatUtc', () => {
	it('writes the UTC time for the tooltip', () => {
		expect(formatUtc('2026-12-03T08:30:00Z')).toBe('UTC 2026-12-03 08:30');
	});
	it('leaves a text that is not a date alone', () => {
		expect(formatUtc('soon')).toBe('soon');
	});
});

describe('parseAuditFilters', () => {
	const admin = tablesFor('admin');

	it('reads every filter', () => {
		const filters = parseAuditFilters(
			params('table=cycles&action=reopen&recordKey=5&actorId=2&changeId=3f0c9a1b2d4e4f60a7b8c9d0e1f29087&from=2026-12-01&to=2026-12-31&page=3'),
			admin,
		);
		expect(filters).toEqual({
			table: 'cycles',
			action: 'reopen',
			recordKey: '5',
			actorId: 2,
			changeId: '3f0c9a1b2d4e4f60a7b8c9d0e1f29087',
			from: '2026-12-01',
			to: '2026-12-31',
			page: 3,
			recordKeyError: undefined,
			rangeError: undefined,
		});
	});

	it('ignores an unknown table and a table the reader may not see (L7)', () => {
		expect(parseAuditFilters(params('table=invoices'), admin).table).toBeUndefined();
		expect(parseAuditFilters(params('table=cycles'), tablesFor('super_admin')).table).toBeUndefined();
		expect(parseAuditFilters(params('table=users'), tablesFor('super_admin')).table).toBe('users');
	});

	it('drops an action the table does not allow', () => {
		expect(parseAuditFilters(params('table=assignments&action=reopen'), admin).action).toBeUndefined();
		expect(parseAuditFilters(params('table=assignments&action=submit'), admin).action).toBe('submit');
		expect(parseAuditFilters(params('action=reopen'), admin).action).toBe('reopen');
		expect(parseAuditFilters(params('action=nope'), admin).action).toBeUndefined();
	});

	it('flags a record key without a table, or in a wrong shape', () => {
		expect(parseAuditFilters(params('recordKey=5'), admin).recordKeyError).toMatch(/Choose a table first/);
		expect(parseAuditFilters(params('table=cycles&recordKey=abc'), admin).recordKeyError).toMatch(/Use a number/);
		expect(parseAuditFilters(params('table=cycle_participants&recordKey=5:9'), admin).recordKeyError).toBeUndefined();
		expect(parseAuditFilters(params('table=cycles'), admin).recordKeyError).toBeUndefined();
	});

	it('flags from after to', () => {
		const filters = parseAuditFilters(params('from=2026-12-31&to=2026-12-01'), admin);
		expect(filters.rangeError).toMatch(/after/);
		expect(hasFilterError(filters)).toBe(true);
	});

	it('accepts the same day on both ends', () => {
		expect(parseAuditFilters(params('from=2026-12-01&to=2026-12-01'), admin).rangeError).toBeUndefined();
	});

	it('ignores a bad date, a bad change id and a bad actor', () => {
		const filters = parseAuditFilters(params('from=2026-13-40&to=yesterday&changeId=XYZ&actorId=-4'), admin);
		expect(filters.from).toBeUndefined();
		expect(filters.to).toBeUndefined();
		expect(filters.changeId).toBeUndefined();
		expect(filters.actorId).toBeUndefined();
		expect(hasAuditFilters(filters)).toBe(false);
	});

	it('reads the page, and cuts it to what the server accepts', () => {
		expect(parseAuditFilters(params(''), admin).page).toBe(1);
		expect(parseAuditFilters(params('page=0'), admin).page).toBe(1);
		expect(parseAuditFilters(params('page=abc'), admin).page).toBe(1);
		expect(parseAuditFilters(params('page=9999999999'), admin).page).toBe(1_000_000);
	});

	it('knows when a filter is on', () => {
		expect(hasAuditFilters(parseAuditFilters(params(''), admin))).toBe(false);
		expect(hasAuditFilters(parseAuditFilters(params('page=2'), admin))).toBe(false);
		expect(hasAuditFilters(parseAuditFilters(params('actorId=2'), admin))).toBe(true);
		expect(hasAuditFilters(parseAuditFilters(params('recordKey=5'), admin))).toBe(true);
	});
});

describe('toAuditParams', () => {
	it('sends the server names, an empty record as nothing, and the page size', () => {
		const filters = parseAuditFilters(params('table=cycles&actorId=2'), tablesFor('admin'));
		expect(toAuditParams(filters)).toEqual({
			table: 'cycles',
			action: undefined,
			recordKey: undefined,
			actorId: 2,
			changeId: undefined,
			from: undefined,
			to: undefined,
			page: 1,
			pageSize: AUDIT_PAGE_SIZE,
		});
	});
});
