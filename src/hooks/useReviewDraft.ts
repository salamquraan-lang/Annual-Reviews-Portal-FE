import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { DraftMap, ReviewQuestion } from '../types/reviews';
import {
	AUTOSAVE_DELAY_MS,
	MAX_ITEMS_PER_SAVE,
	PAUSE_MS,
	applySent,
	changedItems,
	emptyBaseline,
	isLockError,
	reviewErrorMessage,
	tooLongIds,
} from '../utils/reviews';
import { useSaveAnswers } from './useReviewMutations';

export type SaveKind = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'paused';

export interface SaveState {
	kind: SaveKind;
	message?: string;
	savedAt?: Date;
}

type Phase = { kind: 'idle' } | { kind: 'saving' } | { kind: 'error'; message: string } | { kind: 'paused' };

interface Options {
	assignmentId: number;
	questions: ReviewQuestion[];
	/** What the server has saved. Read once: later changes of this value are ignored (E4). */
	initial: DraftMap;
	/** The server says the review can no longer be changed. `lostChanges` is true when text was not saved. */
	onClosed: (code: string, lostChanges: boolean) => void;
}

const EMPTY = { rating: null, comment: '' };

/**
 * The answers the person is typing, and how they reach the server (U1, U2).
 * - `draft` is what is on screen. `baseline` is what the server was last sent.
 * - Autosave runs after AUTOSAVE_DELAY_MS without a change. One request is in flight at a time (E5).
 * - `flush` sends every change and resolves true when nothing is left to send.
 */
export function useReviewDraft({ assignmentId, questions, initial, onClosed }: Options) {
	const save = useSaveAnswers(assignmentId);

	const [draft, setDraftState] = useState<DraftMap>(initial);
	const [baseline, setBaselineState] = useState<DraftMap>(initial);
	const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
	const [savedAt, setSavedAt] = useState<Date | null>(null);

	const draftRef = useRef(draft);
	const baselineRef = useRef(baseline);
	const questionsRef = useRef(questions);
	const saveRef = useRef(save.mutateAsync);
	const onClosedRef = useRef(onClosed);
	questionsRef.current = questions;
	saveRef.current = save.mutateAsync;
	onClosedRef.current = onClosed;

	const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const pausedUntil = useRef(0);
	const running = useRef<Promise<boolean> | null>(null);
	const closed = useRef(false);
	const flushRef = useRef<() => Promise<boolean>>(() => Promise.resolve(true));

	const setDraft = useCallback((next: DraftMap) => {
		draftRef.current = next;
		setDraftState(next);
	}, []);

	const setBaseline = useCallback((next: DraftMap) => {
		baselineRef.current = next;
		setBaselineState(next);
	}, []);

	const clearAutosave = useCallback(() => {
		if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
		autosaveTimer.current = null;
	}, []);

	const clearResume = useCallback(() => {
		if (resumeTimer.current) clearTimeout(resumeTimer.current);
		resumeTimer.current = null;
	}, []);

	const schedule = useCallback(() => {
		clearAutosave();
		if (closed.current || Date.now() < pausedUntil.current) return;
		autosaveTimer.current = setTimeout(() => {
			autosaveTimer.current = null;
			void flushRef.current();
		}, AUTOSAVE_DELAY_MS);
	}, [clearAutosave]);

	const fail = useCallback(
		(err: unknown): false => {
			if (isLockError(err)) {
				closed.current = true;
				clearAutosave();
				clearResume();
				setPhase({ kind: 'idle' });
				const lost = changedItems(draftRef.current, baselineRef.current, questionsRef.current).length > 0;
				onClosedRef.current(err.code, lost);
				return false;
			}
			if (err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS') {
				pausedUntil.current = Date.now() + PAUSE_MS;
				setPhase({ kind: 'paused' });
				clearResume();
				resumeTimer.current = setTimeout(() => {
					resumeTimer.current = null;
					pausedUntil.current = 0;
					setPhase({ kind: 'idle' });
					void flushRef.current();
				}, PAUSE_MS);
				return false;
			}
			setPhase({ kind: 'error', message: reviewErrorMessage(err) });
			return false;
		},
		[clearAutosave, clearResume],
	);

	const flush = useCallback((): Promise<boolean> => {
		if (running.current) return running.current;
		clearAutosave();
		clearResume();
		pausedUntil.current = 0;

		const run = (async (): Promise<boolean> => {
			let tryAgainLeft = 1;
			for (;;) {
				const items = changedItems(draftRef.current, baselineRef.current, questionsRef.current).slice(
					0,
					MAX_ITEMS_PER_SAVE,
				);
				if (items.length === 0) {
					setPhase({ kind: 'idle' });
					return true;
				}
				setPhase({ kind: 'saving' });
				try {
					await saveRef.current(items);
				} catch (err) {
					if (err instanceof ApiError && err.code === 'TRY_AGAIN' && tryAgainLeft > 0) {
						tryAgainLeft -= 1;
						continue;
					}
					return fail(err);
				}
				setBaseline(applySent(baselineRef.current, items));
				setSavedAt(new Date());
			}
		})();

		running.current = run;
		const clear = () => {
			if (running.current === run) running.current = null;
		};
		void run.then(clear, clear);
		return run;
	}, [clearAutosave, clearResume, fail, setBaseline]);
	flushRef.current = flush;

	const setRating = useCallback(
		(questionId: number, rating: number | null) => {
			const current = draftRef.current[questionId] ?? EMPTY;
			setDraft({ ...draftRef.current, [questionId]: { ...current, rating } });
			setPhase((p) => (p.kind === 'error' ? { kind: 'idle' } : p));
			schedule();
		},
		[schedule, setDraft],
	);

	const setComment = useCallback(
		(questionId: number, comment: string) => {
			const current = draftRef.current[questionId] ?? EMPTY;
			setDraft({ ...draftRef.current, [questionId]: { ...current, comment } });
			setPhase((p) => (p.kind === 'error' ? { kind: 'idle' } : p));
			schedule();
		},
		[schedule, setDraft],
	);

	/** Treats every filled answer as unsent and sends them all. Used when the server reports missing ratings. */
	const resendAll = useCallback((): Promise<boolean> => {
		setBaseline(emptyBaseline(questionsRef.current));
		return flush();
	}, [flush, setBaseline]);

	const pendingCount = useMemo(() => changedItems(draft, baseline, questions).length, [draft, baseline, questions]);
	const longIds = useMemo(() => tooLongIds(draft, questions), [draft, questions]);
	const unsynced = pendingCount > 0 || longIds.length > 0;

	let state: SaveState;
	if (phase.kind === 'saving') state = { kind: 'saving' };
	else if (phase.kind === 'error') state = { kind: 'error', message: phase.message };
	else if (phase.kind === 'paused') state = { kind: 'paused' };
	else if (unsynced) state = { kind: 'dirty' };
	else if (savedAt) state = { kind: 'saved', savedAt };
	else state = { kind: 'idle' };

	const needsWarning = unsynced || phase.kind === 'saving' || phase.kind === 'error';

	// Closing the tab with unsaved text asks first. The router has no blocker here (BrowserRouter).
	useEffect(() => {
		if (!needsWarning) return;
		function warn(event: BeforeUnloadEvent) {
			event.preventDefault();
			event.returnValue = '';
		}
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [needsWarning]);

	// Switching to another tab is the usual way to lose text, so save then.
	useEffect(() => {
		function onVisibility() {
			if (document.visibilityState === 'hidden') void flushRef.current();
		}
		document.addEventListener('visibilitychange', onVisibility);
		return () => document.removeEventListener('visibilitychange', onVisibility);
	}, []);

	// Leaving the page: one last best-effort save.
	useEffect(() => {
		return () => {
			clearAutosave();
			clearResume();
			if (!closed.current && changedItems(draftRef.current, baselineRef.current, questionsRef.current).length > 0) {
				void flushRef.current();
			}
		};
	}, [clearAutosave, clearResume]);

	return {
		draft,
		setRating,
		setComment,
		state,
		tooLongIds: longIds,
		pendingCount,
		flush,
		resendAll,
	};
}
