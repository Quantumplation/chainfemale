import type { CellSpacing, GridData, Ring } from '$lib/types';

/**
 * Turn the pattern 90° on the ring lattice. The rings keep their orientation.
 *
 * The lattice is not square, so the result has a different number of rows and columns.
 * Each ring of the result takes the color of the nearest ring of the source, measured
 * with the given spacing. The on-screen proportions of the pattern stay the same.
 */
export function rotateGrid(grid: GridData, spacing: CellSpacing, direction: 'cw' | 'ccw'): GridData {
	const rows = grid.length;
	let cols = 0;
	for (const row of grid) cols = Math.max(cols, row.length);
	if (rows === 0 || cols === 0) return grid;

	const { cellW, cellH } = spacing;
	const width = (cols + 0.5) * cellW;
	const height = rows * cellH;

	const newCols = Math.max(1, Math.round(height / cellW - 0.5));
	const newRows = Math.max(1, Math.round(width / cellH));
	const newWidth = (newCols + 0.5) * cellW;
	const newHeight = newRows * cellH;

	const result: GridData = [];
	for (let r = 0; r < newRows; r++) {
		const out: (Ring | null)[] = [];
		for (let c = 0; c < newCols; c++) {
			// Position of the new ring as a fraction of the new pattern.
			const u2 = (c * cellW + cellW / 2 + (r % 2 === 1 ? cellW / 2 : 0)) / newWidth;
			const v2 = (r * cellH + cellH / 2) / newHeight;
			// The same point as a fraction of the source pattern.
			const u = direction === 'cw' ? v2 : 1 - v2;
			const v = direction === 'cw' ? 1 - u2 : u2;

			const srcRow = Math.max(0, Math.min(rows - 1, Math.floor(v * rows)));
			const offset = srcRow % 2 === 1 ? cellW / 2 : 0;
			const srcCol = Math.max(0, Math.min(cols - 1, Math.round((u * width - offset - cellW / 2) / cellW)));
			const src = grid[srcRow][srcCol] ?? null;
			out.push(src ? { color: src.color } : null);
		}
		result.push(out);
	}
	return result;
}
