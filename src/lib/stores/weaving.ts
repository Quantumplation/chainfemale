import { writable, get } from 'svelte/store';
import type { WeavingState, WeavingStep, GridData } from '$lib/types';
import { buildWeavingOrder, getStepIndex, cellKey } from '$lib/canvas/weavingOrder';

export const weavingState = writable<WeavingState>({
	active: false,
	order: [],
	currentIndex: 0
});

/** Build the weaving sequence from the grid and start at its first step. */
export function startWeaving(grid: GridData, rotated: boolean = false) {
	weavingState.set({ active: true, order: buildWeavingOrder(grid, rotated), currentIndex: 0 });
}

export function stopWeaving() {
	weavingState.set({ active: false, order: [], currentIndex: 0 });
}

export function advanceWeaving() {
	weavingState.update((s) => {
		if (!s.active || s.currentIndex >= s.order.length - 1) return s;
		return { ...s, currentIndex: s.currentIndex + 1 };
	});
}

export function goBackWeaving() {
	weavingState.update((s) => {
		if (!s.active || s.currentIndex <= 0) return s;
		return { ...s, currentIndex: s.currentIndex - 1 };
	});
}

/** Go to the step that puts the ring at (row, col) in the weave. */
export function jumpToRing(row: number, col: number) {
	weavingState.update((s) => {
		if (!s.active) return s;
		const idx = getStepIndex(s.order).get(cellKey(row, col));
		if (idx === undefined) return s;
		return { ...s, currentIndex: idx };
	});
}

export function getCurrentRing(): WeavingStep | null {
	const s = get(weavingState);
	if (!s.active || s.order.length === 0 || s.currentIndex >= s.order.length) return null;
	return s.order[s.currentIndex];
}
