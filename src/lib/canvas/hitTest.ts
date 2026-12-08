import type { Density, RenderMode, GridData, Viewport } from '$lib/types';
import { getSpacing, ringCenter, ringTilt } from './ringGeometry';

/**
 * Convert canvas pixel coordinates to grid (row, col).
 * Tests against tilted ellipses (diagrammatic) or circles (rings).
 */
export function hitTest(
	canvasX: number,
	canvasY: number,
	grid: GridData,
	viewport: Viewport,
	renderMode: RenderMode,
	density: Density,
	rotated: boolean = false
): { row: number; col: number } | null {
	const { offsetX, offsetY, zoom } = viewport;
	const spacing = getSpacing(renderMode, density);

	// Transform canvas coords to grid coords
	let gx: number, gy: number;
	if (rotated) {
		const rows = grid.length;
		const cols = rows > 0 ? grid[0].length : 0;
		const contentW = (cols + 1) * spacing.cellW;
		// Inverse of: translate(0, contentW) then rotate(-π/2)
		const rx = (canvasX - offsetX) / zoom;
		const ry = (canvasY - offsetY) / zoom;
		gx = contentW - ry;
		gy = rx;
	} else {
		gx = (canvasX - offsetX) / zoom;
		gy = (canvasY - offsetY) / zoom;
	}

	// Find approximate row/col range to test
	const approxRow = Math.round((gy - spacing.cellH / 2) / spacing.cellH);
	const approxCol = Math.round((gx - spacing.cellW / 2) / spacing.cellW);

	// Search nearby cells
	let best: { row: number; col: number; dist: number } | null = null;

	for (let dr = -2; dr <= 2; dr++) {
		for (let dc = -2; dc <= 2; dc++) {
			const row = approxRow + dr;
			const col = approxCol + dc;
			if (row < 0 || row >= grid.length) continue;
			if (col < 0 || col >= grid[row].length) continue;

			const { x, y } = ringCenter(row, col, spacing);
			const tilt = renderMode === 'rings' ? 0 : ringTilt(row);
			if (pointInTiltedEllipse(gx, gy, x, y, spacing.radiusX, spacing.radiusY, tilt)) {
				const dist = (gx - x) ** 2 + (gy - y) ** 2;
				if (!best || dist < best.dist) {
					best = { row, col, dist };
				}
			}
		}
	}

	return best ? { row: best.row, col: best.col } : null;
}

function pointInTiltedEllipse(
	px: number,
	py: number,
	cx: number,
	cy: number,
	rx: number,
	ry: number,
	angle: number
): boolean {
	const cos = Math.cos(-angle);
	const sin = Math.sin(-angle);
	const dx = px - cx;
	const dy = py - cy;
	const tdx = cos * dx - sin * dy;
	const tdy = sin * dx + cos * dy;
	return (tdx * tdx) / (rx * rx) + (tdy * tdy) / (ry * ry) <= 1;
}
