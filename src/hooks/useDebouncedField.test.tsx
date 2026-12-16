import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedField } from './useDebouncedField';

describe('useDebouncedField (E21)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('commits once, after the typing stops', () => {
		const commit = vi.fn();
		const { result } = renderHook(() => useDebouncedField('', commit));
		act(() => result.current[1]('a'));
		act(() => vi.advanceTimersByTime(100));
		act(() => result.current[1]('ab'));
		act(() => vi.advanceTimersByTime(299));
		expect(commit).not.toHaveBeenCalled();
		act(() => vi.advanceTimersByTime(1));
		expect(commit).toHaveBeenCalledTimes(1);
		expect(commit).toHaveBeenCalledWith('ab');
	});

	it('does not commit the value it started with', () => {
		const commit = vi.fn();
		renderHook(() => useDebouncedField('dan', commit));
		act(() => vi.advanceTimersByTime(1000));
		expect(commit).not.toHaveBeenCalled();
	});

	it('does not overwrite what is typed when the address catches up', () => {
		const commit = vi.fn();
		const { result, rerender } = renderHook(({ value }) => useDebouncedField(value, commit), { initialProps: { value: '' } });
		act(() => result.current[1]('ab'));
		act(() => vi.advanceTimersByTime(300));
		act(() => result.current[1]('abc'));
		rerender({ value: 'ab' });
		expect(result.current[0]).toBe('abc');
	});

	it('takes a change that comes from the address (Clear filters)', () => {
		const commit = vi.fn();
		const { result, rerender } = renderHook(({ value }) => useDebouncedField(value, commit), { initialProps: { value: 'dan' } });
		rerender({ value: '' });
		expect(result.current[0]).toBe('');
		act(() => vi.advanceTimersByTime(1000));
		expect(commit).not.toHaveBeenCalled();
	});
});
