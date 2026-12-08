import { writable, get } from 'svelte/store';
import type { CellSpacing, GridData, Ring } from '$lib/types';
import { rotateGrid } from '$lib/canvas/rotateGrid';

const MAX_UNDO = 50;
const DEFAULT_ROWS = 30;
const DEFAULT_COLS = 40;
const DEFAULT_COLOR = '#c0c0c0'; // silver/bare aluminum

function createEmptyGrid(rows: number, cols: number): GridData {
	return Array.from({ length: rows }, () =>
		Array.from({ length: cols }, (): Ring => ({ color: DEFAULT_COLOR }))
	);
}

function cloneGrid(grid: GridData): GridData {
	return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function createGridStore() {
	const store = writable<GridData>(createEmptyGrid(DEFAULT_ROWS, DEFAULT_COLS));
	const { subscribe } = store;

	// Each change of the grid increments the revision.
	let revision = 0;
	function set(g: GridData) {
		revision++;
		store.set(g);
	}
	function update(fn: (g: GridData) => GridData) {
		revision++;
		store.update(fn);
	}

	// The grid before the last rotation. If the grid has not changed since, the opposite
	// rotation restores this grid. A second resample would lose detail.
	let beforeRotation: { revision: number; grid: GridData; direction: 'cw' | 'ccw' } | null = null;

	let undoStack: GridData[] = [];
	let redoStack: GridData[] = [];

	function pushUndo() {
		const current = get({ subscribe });
		undoStack.push(cloneGrid(current));
		if (undoStack.length > MAX_UNDO) undoStack.shift();
		redoStack = [];
	}

	return {
		subscribe,
		set,

		/** Save current state for undo (call before a batch of changes). */
		pushUndo,

		/** Set a single ring's color. Does NOT push undo — call pushUndo before a drag batch. */
		setRing(row: number, col: number, color: string) {
			update((g) => {
				if (row >= 0 && row < g.length && col >= 0 && col < g[row].length) {
					g[row][col] = { color };
				}
				return g;
			});
		},

		/** Set or erase (color = null) several rings in one store update. Does NOT push undo. */
		setRings(cells: { row: number; col: number }[], color: string | null) {
			update((g) => {
				for (const { row, col } of cells) {
					if (row >= 0 && row < g.length && col >= 0 && col < g[row].length) {
						g[row][col] = color === null ? null : { color };
					}
				}
				return g;
			});
		},

		/** Erase a single ring. Does NOT push undo. */
		eraseRing(row: number, col: number) {
			update((g) => {
				if (row >= 0 && row < g.length && col >= 0 && col < g[row].length) {
					g[row][col] = null;
				}
				return g;
			});
		},

		/** Flood fill from (row, col) with the given color. Pushes undo. */
		floodFill(row: number, col: number, color: string) {
			const grid = get({ subscribe });
			if (row < 0 || row >= grid.length || col < 0 || col >= grid[row].length) return;
			const target = grid[row][col];
			const targetColor = target?.color ?? null;
			if (targetColor === color) return;

			pushUndo();
			const visited = new Set<string>();
			const stack: [number, number][] = [[row, col]];

			update((g) => {
				while (stack.length > 0) {
					const [r, c] = stack.pop()!;
					const key = `${r},${c}`;
					if (visited.has(key)) continue;
					if (r < 0 || r >= g.length || c < 0 || c >= g[r].length) continue;

					const cell = g[r][c];
					const cellColor = cell?.color ?? null;
					if (cellColor !== targetColor) continue;

					visited.add(key);
					g[r][c] = { color };

					// 4-in-1 neighbors: left, right, and the 4 diagonal neighbors in the staggered grid
					stack.push([r, c - 1], [r, c + 1]);
					// Above and below, accounting for stagger
					const offset = r % 2 === 1 ? 1 : 0;
					stack.push([r - 1, c - 1 + offset], [r - 1, c + offset]);
					stack.push([r + 1, c - 1 + offset], [r + 1, c + offset]);
				}
				return g;
			});
		},

		undo() {
			if (undoStack.length === 0) return;
			const current = get({ subscribe });
			redoStack.push(cloneGrid(current));
			set(undoStack.pop()!);
		},

		redo() {
			if (redoStack.length === 0) return;
			const current = get({ subscribe });
			undoStack.push(cloneGrid(current));
			set(redoStack.pop()!);
		},

		canUndo: () => undoStack.length > 0,
		canRedo: () => redoStack.length > 0,

		/** Replace the entire grid (e.g., from image import or file load). Pushes undo. */
		replaceGrid(newGrid: GridData) {
			pushUndo();
			set(newGrid);
		},

		/** Turn the pattern 90° on the ring lattice. Pushes undo. */
		rotateImage(direction: 'cw' | 'ccw', spacing: CellSpacing) {
			const current = get({ subscribe });
			const restore =
				beforeRotation !== null &&
				beforeRotation.revision === revision &&
				beforeRotation.direction !== direction;
			const next = restore ? beforeRotation!.grid : rotateGrid(current, spacing, direction);
			pushUndo();
			set(next);
			beforeRotation = { revision, grid: current, direction };
		},

		/** Resize the grid, preserving existing content where possible. Pushes undo. */
		resize(newRows: number, newCols: number) {
			pushUndo();
			update((g) => {
				const resized: GridData = [];
				for (let r = 0; r < newRows; r++) {
					const row: (Ring | null)[] = [];
					for (let c = 0; c < newCols; c++) {
						if (r < g.length && c < g[r].length) {
							row.push(g[r][c]);
						} else {
							row.push({ color: DEFAULT_COLOR });
						}
					}
					resized.push(row);
				}
				return resized;
			});
		},

		/** Clear all rings to null. Pushes undo. */
		clear() {
			const grid = get({ subscribe });
			pushUndo();
			set(createEmptyGrid(grid.length, grid[0].length));
		},

		/** Reset to defaults (no undo). */
		reset() {
			undoStack = [];
			redoStack = [];
			set(createEmptyGrid(DEFAULT_ROWS, DEFAULT_COLS));
		}
	};
}

export const gridStore = createGridStore();

/** Get all cells within `radius` hex steps of (row, col), clamped to grid bounds. */
export function hexNeighbors(
	row: number,
	col: number,
	radius: number,
	gridRows: number,
	gridCols: number
): { row: number; col: number }[] {
	if (radius <= 1) return [{ row, col }];
	const result: { row: number; col: number }[] = [];
	const visited = new Set<string>();
	const queue: { r: number; c: number; d: number }[] = [{ r: row, c: col, d: 0 }];
	visited.add(`${row},${col}`);

	while (queue.length > 0) {
		const { r, c, d } = queue.shift()!;
		if (r >= 0 && r < gridRows && c >= 0 && c < gridCols) {
			result.push({ row: r, col: c });
		}
		if (d >= radius - 1) continue;
		const offset = r % 2 === 1 ? 1 : 0;
		const neighbors: [number, number][] = [
			[r, c - 1],
			[r, c + 1],
			[r - 1, c - 1 + offset],
			[r - 1, c + offset],
			[r + 1, c - 1 + offset],
			[r + 1, c + offset]
		];
		for (const [nr, nc] of neighbors) {
			const key = `${nr},${nc}`;
			if (!visited.has(key)) {
				visited.add(key);
				queue.push({ r: nr, c: nc, d: d + 1 });
			}
		}
	}
	return result;
}
