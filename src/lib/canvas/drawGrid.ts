import type { GridData, Viewport, RenderMode, Density, WeavingState } from '$lib/types';
import { getSpacing, ringCenter, getUpperNeighbors, RING_OUTER_RADIUS } from './ringGeometry';
import { drawRing } from './drawRing';

export function drawGrid(
	ctx: CanvasRenderingContext2D,
	grid: GridData,
	viewport: Viewport,
	renderMode: RenderMode,
	density: Density,
	weaving: WeavingState,
	canvasWidth: number,
	canvasHeight: number,
	rotated: boolean = false
): void {
	const { offsetX, offsetY, zoom } = viewport;
	const spacing = getSpacing(renderMode, density);

	ctx.clearRect(0, 0, canvasWidth, canvasHeight);
	ctx.save();
	ctx.translate(offsetX, offsetY);
	ctx.scale(zoom, zoom);

	if (rotated) {
		const rows = grid.length;
		const cols = rows > 0 ? grid[0].length : 0;
		const contentW = (cols + 1) * spacing.cellW;
		// Rotate 90° CW: grid (x,y) → screen (y, contentW - x)
		ctx.translate(0, contentW);
		ctx.rotate(-Math.PI / 2);
	}

	// Determine visible bounds for culling (skip when rotated for simplicity)
	const marginX = Math.max(spacing.cellW, spacing.radiusX * 2 + 4);
	const marginY = Math.max(spacing.cellH, spacing.radiusY * 2 + 4);
	let minX: number, maxX: number, minY: number, maxY: number;
	if (rotated) {
		// Use generous bounds — canvas natural clipping handles the rest
		const maxDim = Math.max(canvasWidth, canvasHeight);
		minX = -(maxDim + offsetX) / zoom - marginX;
		maxX = (maxDim + offsetX) / zoom + marginX;
		minY = -(maxDim + offsetY) / zoom - marginY;
		maxY = (maxDim + offsetY) / zoom + marginY;
	} else {
		minX = -offsetX / zoom - marginX;
		maxX = (canvasWidth - offsetX) / zoom + marginX;
		minY = -offsetY / zoom - marginY;
		maxY = (canvasHeight - offsetY) / zoom + marginY;
	}

	const rows = grid.length;

	// Current weaving ring position
	let weavingRow = -1;
	let weavingCol = -1;
	if (weaving.active && weaving.order.length > 0 && weaving.currentIndex < weaving.order.length) {
		const cur = weaving.order[weaving.currentIndex];
		weavingRow = cur.row;
		weavingCol = cur.col;
	}

	// Compute neighbor highlight positions when weaving
	const neighborSet = new Set<string>();
	if (weaving.active && weavingRow >= 0) {
		const neighbors = getUpperNeighbors(weavingRow, weavingCol);
		for (const n of neighbors) {
			if (n.row >= 0 && n.row < rows && n.col >= 0 && n.col < grid[n.row].length) {
				if (grid[n.row][n.col]) {
					neighborSet.add(`${n.row},${n.col}`);
				}
			}
		}
	}

	function drawCell(row: number, col: number, slice?: 'top' | 'middle' | 'bottom') {
		const ring = grid[row][col];
		if (!ring) return;

		const { x, y } = ringCenter(row, col, spacing);
		if (x < minX || x > maxX || y < minY || y > maxY) return;

		const isCurrentWeaving = weaving.active && row === weavingRow && col === weavingCol;
		const isNeighborHighlighted = neighborSet.has(`${row},${col}`);
		const isDimmed =
			weaving.active &&
			weaving.order.length > 0 &&
			!isCurrentWeaving &&
			!isNeighborHighlighted &&
			isBeforeCurrentInWeaving(row, col, weaving);

		drawRing({
			ctx,
			x,
			y,
			row,
			color: ring.color,
			spacing,
			renderMode,
			density,
			dimmed: isDimmed,
			highlighted: isCurrentWeaving,
			neighborHighlighted: isNeighborHighlighted,
			slice
		});
	}

	function drawRowSlice(row: number, slice?: 'top' | 'middle' | 'bottom') {
		const cols = grid[row].length;
		for (let col = 0; col < cols; col++) {
			drawCell(row, col, slice);
		}
	}

	if (renderMode === 'rings') {
		// Interlocking 3-slice z-order.
		//
		// Each ring is split into top/middle/bottom by horizontal clip lines
		// at ±(cellH/2) from the ring's center. The draw order creates the
		// over-under chainmail weave:
		//
		// Phase 1: All even-row top arcs (deepest layer — behind everything)
		//
		// Phase 2: For each even-odd pair (r, r+1), in order:
		//   even.mid → odd.top → odd.mid → even.bot → odd.bot
		//
		// This satisfies:
		//   - odd.top IN FRONT of even.mid  (weaves up through gap)
		//   - even.bot IN FRONT of odd.mid  (drapes over from above)
		//   - odd.mid IN FRONT of next-even.top  (covers the tops below)
		//   - next-even.mid IN FRONT of odd.bot  (from the next pair)

		// Phase 1: all even-row tops
		for (let r = 0; r < rows; r += 2) {
			drawRowSlice(r, 'top');
		}

		// Phase 2: process even-odd pairs
		for (let r = 0; r < rows; r += 2) {
			drawRowSlice(r, 'middle');

			if (r + 1 < rows) {
				drawRowSlice(r + 1, 'top');
				drawRowSlice(r + 1, 'middle');
			}

			drawRowSlice(r, 'bottom');

			if (r + 1 < rows) {
				drawRowSlice(r + 1, 'bottom');
			}
		}
	} else {
		// Diagrammatic: single-pass top-to-bottom
		for (let row = 0; row < rows; row++) {
			drawRowSlice(row);
		}
	}

	ctx.restore();
}

function isBeforeCurrentInWeaving(row: number, col: number, weaving: WeavingState): boolean {
	for (let i = 0; i < weaving.currentIndex; i++) {
		const pos = weaving.order[i];
		if (pos.row === row && pos.col === col) return true;
	}
	return false;
}

/** Render grid to an offscreen canvas at 1:1 scale for PNG export. */
export function renderToOffscreen(
	grid: GridData,
	renderMode: RenderMode,
	density: Density
): HTMLCanvasElement {
	const spacing = getSpacing(renderMode, density);
	const rows = grid.length;
	const cols = rows > 0 ? grid[0].length : 0;
	const width = (cols + 1) * spacing.cellW;
	const height = rows * spacing.cellH + spacing.cellH;

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d')!;

	const noWeaving: WeavingState = { active: false, order: [], currentIndex: 0 };
	drawGrid(ctx, grid, { offsetX: 0, offsetY: 0, zoom: 1 }, renderMode, density, noWeaving, width, height);
	return canvas;
}
