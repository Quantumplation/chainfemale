import type { CellSpacing, Density, RenderMode } from '$lib/types';

// --- Diagrammatic mode spacing (tilted ellipses) ---

export const SPREAD_SPACING: CellSpacing = {
	cellW: 20,
	cellH: 24,
	radiusX: 8,
	radiusY: 5
};

export const PACKED_SPACING: CellSpacing = {
	cellW: 16,
	cellH: 6,
	radiusX: 7,
	radiusY: 4
};

// --- Ring mode geometry (perfect circles) ---

export const RING_OUTER_RADIUS = 18;
export const RING_INNER_RADIUS = 14;
export const RING_PATH_RADIUS = (RING_OUTER_RADIUS + RING_INNER_RADIUS) / 2; // 8
export const RING_TUBE_WIDTH = RING_OUTER_RADIUS - RING_INNER_RADIUS; // 4

// Ring spacing limits (density 0 = packed, density 1 = spread)
const RING_MIN_CELL_H = 7; // very tight — rows heavily overlap
const RING_MAX_CELL_H = 23; // max spread before interlocking breaks down

export function getSpacing(renderMode: RenderMode, density: Density): CellSpacing {
	if (renderMode === 'rings') {
		const cellH = lerp(RING_MIN_CELL_H, RING_MAX_CELL_H, density);
		return {
			cellW: 2 * RING_OUTER_RADIUS,
			cellH,
			radiusX: RING_OUTER_RADIUS,
			radiusY: RING_OUTER_RADIUS
		};
	}
	return {
		cellW: lerp(PACKED_SPACING.cellW, SPREAD_SPACING.cellW, density),
		cellH: lerp(PACKED_SPACING.cellH, SPREAD_SPACING.cellH, density),
		radiusX: lerp(PACKED_SPACING.radiusX, SPREAD_SPACING.radiusX, density),
		radiusY: lerp(PACKED_SPACING.radiusY, SPREAD_SPACING.radiusY, density)
	};
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

/** Get the center position of a ring in canvas coordinates (before viewport transform). */
export function ringCenter(
	row: number,
	col: number,
	spacing: CellSpacing
): { x: number; y: number } {
	const offset = row % 2 === 1 ? spacing.cellW / 2 : 0;
	return {
		x: col * spacing.cellW + spacing.cellW / 2 + offset,
		y: row * spacing.cellH + spacing.cellH / 2
	};
}

/** Tilt angle in radians. Even rows lean \, odd rows lean /. Only used in diagrammatic mode. */
export function ringTilt(row: number): number {
	return row % 2 === 0 ? -Math.PI / 6 : Math.PI / 6;
}

/** Get the 2 upper-row neighbor positions that a ring threads through. */
export function getUpperNeighbors(
	row: number,
	col: number
): { row: number; col: number }[] {
	if (row <= 0) return [];
	if (row % 2 === 1) {
		return [
			{ row: row - 1, col },
			{ row: row - 1, col: col + 1 }
		];
	} else {
		return [
			{ row: row - 1, col: col - 1 },
			{ row: row - 1, col }
		];
	}
}
