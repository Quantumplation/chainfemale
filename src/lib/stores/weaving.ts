import { writable, get } from 'svelte/store';
import type { WeavingState, GridData } from '$lib/types';

export const weavingState = writable<WeavingState>({
	active: false,
	order: [],
	currentIndex: 0
});

/** Build weaving order from grid. When rotated, re-sort so traversal
 *  goes top-to-bottom, left-to-right in screen space. */
export function startWeaving(grid: GridData, rotated: boolean = false) {
	const order: { row: number; col: number }[] = [];
	for (let row = 0; row < grid.length; row++) {
		for (let col = 0; col < grid[row].length; col++) {
			if (grid[row][col] !== null) {
				order.push({ row, col });
			}
		}
	}
	if (rotated) {
		// Rotated: screen_x ∝ row, screen_y ∝ -col
		// Top-to-bottom, left-to-right = col descending, then row ascending
		order.sort((a, b) => b.col - a.col || a.row - b.row);
	}
	weavingState.set({ active: true, order, currentIndex: 0 });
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

export function jumpToRing(row: number, col: number) {
	weavingState.update((s) => {
		if (!s.active) return s;
		const idx = s.order.findIndex((p) => p.row === row && p.col === col);
		if (idx < 0) return s;
		return { ...s, currentIndex: idx };
	});
}

export function getCurrentRing(): { row: number; col: number } | null {
	const s = get(weavingState);
	if (!s.active || s.order.length === 0 || s.currentIndex >= s.order.length) return null;
	return s.order[s.currentIndex];
}
