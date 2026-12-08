import type { GridData, Viewport, RenderMode, Density, WeavingState } from '$lib/types';
import { getSpacing } from './ringGeometry';
import { cellKey, getStepIndex, throughCells } from './weavingOrder';
import { getSpriteSet, drawRingGlow, drawDiagramOutline, type RingSlice, type SpritePart } from './drawRing';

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
	const rows = grid.length;
	const cols = rows > 0 ? grid[0].length : 0;
	const contentW = (cols + 1) * spacing.cellW;

	ctx.clearRect(0, 0, canvasWidth, canvasHeight);
	ctx.save();
	ctx.translate(offsetX, offsetY);
	ctx.scale(zoom, zoom);

	if (rotated) {
		// Rotate 90° CW: grid (x,y) → screen (y, contentW - x)
		ctx.translate(0, contentW);
		ctx.rotate(-Math.PI / 2);
	}

	// Visible rectangle in grid coordinates.
	const left = -offsetX / zoom;
	const right = (canvasWidth - offsetX) / zoom;
	const top = -offsetY / zoom;
	const bottom = (canvasHeight - offsetY) / zoom;
	let minX: number, maxX: number, minY: number, maxY: number;
	if (rotated) {
		// Inverse of the rotation above: grid x = contentW - screen y, grid y = screen x.
		minX = contentW - bottom;
		maxX = contentW - top;
		minY = left;
		maxY = right;
	} else {
		minX = left;
		maxX = right;
		minY = top;
		maxY = bottom;
	}

	// Rows and columns that can touch the visible rectangle. The margin covers the
	// ring radius, the odd-row half-cell offset, and the weaving highlight glow.
	const margin = Math.max(spacing.radiusX, spacing.radiusY) + 24;
	const firstRow = Math.max(0, Math.floor((minY - margin) / spacing.cellH) - 1);
	const lastRow = Math.min(rows - 1, Math.ceil((maxY + margin) / spacing.cellH));
	const firstCol = Math.max(0, Math.floor((minX - margin) / spacing.cellW) - 1);
	const lastColVisible = Math.ceil((maxX + margin) / spacing.cellW);

	// Weaving: the current ring, and the rings that it goes through.
	let weavingRow = -1;
	let weavingCol = -1;
	let orderIndex: Map<number, number> | null = null;
	const neighborKeys: number[] = [];
	if (weaving.active && weaving.order.length > 0) {
		orderIndex = getStepIndex(weaving.order);
		if (weaving.currentIndex < weaving.order.length) {
			const cur = weaving.order[weaving.currentIndex];
			weavingRow = cur.row;
			weavingCol = cur.col;
			const through = throughCells(grid, weaving);
			for (const c of through.existing) neighborKeys.push(cellKey(c.row, c.col));
			for (const c of through.added) neighborKeys.push(cellKey(c.row, c.col));
		}
	}

	const sprites = getSpriteSet(renderMode, density, spacing, zoom);
	const half = sprites.half;
	const size = half * 2;
	const cellW = spacing.cellW;
	const cellH = spacing.cellH;
	const isRings = renderMode === 'rings';
	// Below this zoom a ring covers a few pixels and the over-under order is not visible.
	// Draw each ring one time, not as three slices.
	const flatRings = isRings && zoom < 0.2;

	function drawRowSlice(row: number, slice?: RingSlice) {
		const cells = grid[row];
		const lastCol = Math.min(cells.length - 1, lastColVisible);
		const y = row * cellH + cellH / 2;
		const rowOffset = row % 2 === 1 ? cellW / 2 : 0;
		const odd = row % 2 === 1;

		for (let col = firstCol; col <= lastCol; col++) {
			const ring = cells[col];
			if (!ring) continue;
			const x = col * cellW + cellW / 2 + rowOffset;

			let highlighted = false;
			let neighborHighlighted = false;
			let dimmed = false;
			if (orderIndex) {
				const key = cellKey(row, col);
				highlighted = row === weavingRow && col === weavingCol;
				neighborHighlighted = neighborKeys.includes(key);
				if (!highlighted && !neighborHighlighted) {
					const idx = orderIndex.get(key);
					dimmed = idx !== undefined && idx < weaving.currentIndex;
				}
			}

			const set = sprites.get(ring.color);
			let part: SpritePart | null;
			if (isRings) {
				part = !slice ? set.full : slice === 'top' ? set.top : slice === 'bottom' ? set.bottom : set.middle;
			} else {
				part = odd ? set.odd : set.even;
			}
			if (!part) continue;

			if (isRings && (highlighted || neighborHighlighted)) {
				// The glow goes behind the ring. Clip it to the band of this slice.
				ctx.save();
				ctx.beginPath();
				const above = slice === 'top' ? 24 : 0;
				const below = slice === 'bottom' ? 24 : 0;
				ctx.rect(x - half - 24, y - half + part.y - above, size + 48, part.h + above + below);
				ctx.clip();
				drawRingGlow(ctx, x, y, highlighted);
				ctx.restore();
			}

			if (dimmed) ctx.globalAlpha = 0.3;
			ctx.drawImage(part.canvas, x - half, y - half + part.y, size, part.h);
			if (dimmed) ctx.globalAlpha = 1;

			if (!isRings) {
				if (neighborHighlighted) drawDiagramOutline(ctx, x, y, row, spacing, false);
				if (highlighted) drawDiagramOutline(ctx, x, y, row, spacing, true);
			}
		}
	}

	if (isRings && !flatRings) {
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

		// Start on an even row so the pair structure is kept.
		const firstEven = firstRow - (firstRow % 2);

		// Phase 1: all even-row tops
		for (let r = firstEven; r <= lastRow; r += 2) {
			drawRowSlice(r, 'top');
		}

		// Phase 2: process even-odd pairs
		for (let r = firstEven; r <= lastRow; r += 2) {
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
		// Diagrammatic, or rings at a small zoom: single-pass top-to-bottom
		for (let row = firstRow; row <= lastRow; row++) {
			drawRowSlice(row);
		}
	}

	ctx.restore();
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
