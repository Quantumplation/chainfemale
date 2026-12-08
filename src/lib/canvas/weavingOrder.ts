import type { Cell, GridData, WeavingState, WeavingStep } from '$lib/types';
import { getUpperNeighbors, getLowerNeighbors } from './ringGeometry';

const KEY_STRIDE = 1_000_000;

export function cellKey(row: number, col: number): number {
	return row * KEY_STRIDE + col;
}

function hasRing(grid: GridData, c: Cell): boolean {
	return c.row >= 0 && c.row < grid.length && c.col >= 0 && c.col < grid[c.row].length && grid[c.row][c.col] !== null;
}

/** The rings that link with the ring at (row, col): 2 in the row above and 2 in the row below. */
export function linkedCells(grid: GridData, row: number, col: number): Cell[] {
	return [...getUpperNeighbors(row, col), ...getLowerNeighbors(row, col)].filter((c) => hasRing(grid, c));
}

/**
 * Build the weaving sequence.
 *
 * Normal view: the sequence starts with a strip of 3 rows. Each step of the strip
 * closes one ring of the middle row through its rings in the top row and the bottom
 * row. The closed rings that are not yet in the strip are the `add` cells of the step.
 * The rows after the strip follow one ring at a time, left to right.
 *
 * Rotated view: the sequence goes top to bottom, left to right on the screen.
 * The first screen row is one grid column. Its rings link to each other, so it needs no strip.
 */
export function buildWeavingOrder(grid: GridData, rotated: boolean): WeavingStep[] {
	const order: WeavingStep[] = [];
	const rows = grid.length;

	if (rotated) {
		for (let row = 0; row < rows; row++) {
			for (let col = 0; col < grid[row].length; col++) {
				if (grid[row][col] !== null) order.push({ row, col });
			}
		}
		// Rotated: screen_x ∝ row, screen_y ∝ -col
		order.sort((a, b) => b.col - a.col || a.row - b.row);
		return order;
	}

	const stripRows = rows >= 2 ? Math.min(rows, 3) : 0;
	if (stripRows > 0) {
		const placed = new Set<number>();
		const place = (step: WeavingStep) => {
			order.push(step);
			placed.add(cellKey(step.row, step.col));
			for (const c of step.add ?? []) placed.add(cellKey(c.row, c.col));
		};
		let maxCols = 0;
		for (let r = 0; r < stripRows; r++) maxCols = Math.max(maxCols, grid[r].length);

		for (let col = 0; col < maxCols; col++) {
			const around = linkedCells(grid, 1, col).filter(
				(c) => c.row < stripRows && !placed.has(cellKey(c.row, c.col))
			);
			if (hasRing(grid, { row: 1, col })) {
				place({ row: 1, col, add: around });
			} else {
				// No middle ring here. The rings at this column cannot join a later step.
				for (const c of around) if (c.col <= col) place({ row: c.row, col: c.col });
			}
		}
		// Rings of the strip that no middle ring links to.
		for (let r = 0; r < stripRows; r++) {
			for (let col = 0; col < grid[r].length; col++) {
				if (grid[r][col] !== null && !placed.has(cellKey(r, col))) place({ row: r, col });
			}
		}
	}

	for (let row = stripRows; row < rows; row++) {
		for (let col = 0; col < grid[row].length; col++) {
			if (grid[row][col] !== null) order.push({ row, col });
		}
	}
	return order;
}

/** Cell key → index of the step that puts the ring in the weave. One map per order array. */
const stepIndexCache = new WeakMap<WeavingStep[], Map<number, number>>();

export function getStepIndex(order: WeavingStep[]): Map<number, number> {
	let index = stepIndexCache.get(order);
	if (!index) {
		index = new Map();
		for (let i = 0; i < order.length; i++) {
			const step = order[i];
			const key = cellKey(step.row, step.col);
			if (!index.has(key)) index.set(key, i);
			for (const c of step.add ?? []) {
				const k = cellKey(c.row, c.col);
				if (!index.has(k)) index.set(k, i);
			}
		}
		stepIndexCache.set(order, index);
	}
	return index;
}

/**
 * The rings that the current ring goes through.
 * `existing`: linked rings that an earlier step put in the weave.
 * `added`: new closed rings that go on in this step.
 */
export function throughCells(grid: GridData, state: WeavingState): { existing: Cell[]; added: Cell[] } {
	const step = state.active ? state.order[state.currentIndex] : undefined;
	if (!step) return { existing: [], added: [] };
	const index = getStepIndex(state.order);
	const existing = linkedCells(grid, step.row, step.col).filter((c) => {
		const i = index.get(cellKey(c.row, c.col));
		return i !== undefined && i < state.currentIndex;
	});
	return { existing, added: step.add ?? [] };
}

/**
 * Count the steps after the current step that use the same ring color, up to the first
 * step with a different color. `nextColor` is that different color, or null at the end.
 */
export function sameColorRun(grid: GridData, state: WeavingState): { more: number; nextColor: string | null } {
	const step = state.active ? state.order[state.currentIndex] : undefined;
	if (!step) return { more: 0, nextColor: null };
	const color = grid[step.row]?.[step.col]?.color;
	let more = 0;
	for (let i = state.currentIndex + 1; i < state.order.length; i++) {
		const c = grid[state.order[i].row]?.[state.order[i].col]?.color ?? null;
		if (c !== color) return { more, nextColor: c };
		more++;
	}
	return { more, nextColor: null };
}
