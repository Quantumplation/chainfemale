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

/**
 * Ring aspect ratio (AR): inner diameter divided by wire diameter.
 * The outer radius stays constant. A smaller AR gives a thicker wire and a smaller hole.
 */
export const DEFAULT_RING_AR = 7;
export const MIN_RING_AR = 3;
export const MAX_RING_AR = 12;

let ringAR = DEFAULT_RING_AR;

export function setRingAspectRatio(ar: number): void {
	if (!Number.isFinite(ar)) return;
	ringAR = Math.max(MIN_RING_AR, Math.min(MAX_RING_AR, ar));
}

export function getRingAspectRatio(): number {
	return ringAR;
}

/** Ring dimensions for the current aspect ratio, in grid units. */
export function ringShape(): { tubeWidth: number; innerRadius: number; pathRadius: number } {
	// outer diameter = inner diameter + 2 × wire, and inner diameter = AR × wire.
	const tubeWidth = (2 * RING_OUTER_RADIUS) / (ringAR + 2);
	return {
		tubeWidth,
		innerRadius: RING_OUTER_RADIUS - tubeWidth,
		pathRadius: RING_OUTER_RADIUS - tubeWidth / 2
	};
}

/** Row spacing limits in rings mode (density 0 = packed, density 1 = spread). */
function ringCellHLimits(): { min: number; max: number } {
	const { tubeWidth, innerRadius } = ringShape();
	return {
		min: tubeWidth + 3, // very tight — rows heavily overlap
		max: 2 * innerRadius - tubeWidth - 1 // max spread before interlocking breaks down
	};
}

export function getSpacing(renderMode: RenderMode, density: Density): CellSpacing {
	if (renderMode === 'rings') {
		const limits = ringCellHLimits();
		const cellH = lerp(limits.min, limits.max, density);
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

/** Get the 2 lower-row neighbor positions that thread through a ring. */
export function getLowerNeighbors(
	row: number,
	col: number
): { row: number; col: number }[] {
	if (row % 2 === 1) {
		return [
			{ row: row + 1, col },
			{ row: row + 1, col: col + 1 }
		];
	} else {
		return [
			{ row: row + 1, col: col - 1 },
			{ row: row + 1, col }
		];
	}
}
