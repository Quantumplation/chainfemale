import type { CellSpacing, RenderMode, Density } from '$lib/types';
import { ringTilt, ringShape, getRingAspectRatio, RING_OUTER_RADIUS } from './ringGeometry';

/**
 * Ring sprites.
 *
 * A pattern has many rings and few colors. The renderer draws each distinct ring
 * image one time into a small offscreen canvas (a sprite). It then copies the sprite
 * to each ring position with drawImage. A copy costs much less than a path fill.
 *
 * A sprite set is valid for one render mode, one density, and one scale.
 */

export type RingSlice = 'top' | 'middle' | 'bottom';

/** A horizontal band of a ring image. `y` and `h` are in grid units, relative to the top of the sprite box. */
export interface SpritePart {
	canvas: HTMLCanvasElement;
	y: number;
	h: number;
}

export interface RingSprites {
	/** Diagrammatic mode: the ring image for even rows and for odd rows. */
	even: SpritePart | null;
	odd: SpritePart | null;
	/** Rings mode: the whole ring. Used when the view is too small to show the weave. */
	full: SpritePart | null;
	/** Rings mode: the three slices used for the interlocking z-order. */
	top: SpritePart | null;
	middle: SpritePart | null;
	bottom: SpritePart | null;
}

export interface SpriteSet {
	/** Half of the sprite box side, in grid units. The box center is the ring center. */
	half: number;
	get(color: string): RingSprites;
}

/** Half of the rings-mode sprite box: outer edge of the dark stroke, plus 1 unit. */
const RING_SPRITE_HALF = RING_OUTER_RADIUS + 2;

let cachedKey = '';
let cachedSet: SpriteSet | null = null;

export function getSpriteSet(renderMode: RenderMode, density: Density, spacing: CellSpacing, scale: number): SpriteSet {
	const key = `${renderMode}|${density}|${scale}|${getRingAspectRatio()}`;
	if (cachedSet && cachedKey === key) return cachedSet;

	const half = renderMode === 'rings' ? RING_SPRITE_HALF : Math.max(spacing.radiusX, spacing.radiusY) + 2;
	// The sprite has a whole number of pixels. `pxPerUnit` maps the box to those pixels.
	const sizePx = Math.max(2, Math.ceil(2 * half * scale));
	const pxPerUnit = sizePx / (2 * half);
	const byColor = new Map<string, RingSprites>();

	function newCanvas(w: number, h: number): HTMLCanvasElement {
		const c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		return c;
	}

	/** A canvas of the full sprite box. Drawing coordinates are grid units with the ring center at (0, 0). */
	function fullSprite(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
		const c = newCanvas(sizePx, sizePx);
		const ctx = c.getContext('2d')!;
		ctx.scale(pxPerUnit, pxPerUnit);
		ctx.translate(half, half);
		draw(ctx);
		return c;
	}

	/** Copy pixel rows [fromPx, toPx) of a full sprite into a canvas of its own. */
	function band(full: HTMLCanvasElement, fromPx: number, toPx: number): SpritePart | null {
		const rows = toPx - fromPx;
		if (rows <= 0) return null;
		const c = newCanvas(sizePx, rows);
		c.getContext('2d')!.drawImage(full, 0, fromPx, sizePx, rows, 0, 0, sizePx, rows);
		return { canvas: c, y: fromPx / pxPerUnit, h: rows / pxPerUnit };
	}

	function build(color: string): RingSprites {
		if (renderMode === 'rings') {
			const { pathRadius, tubeWidth } = ringShape();
			const full = fullSprite((ctx) =>
				drawCircularAnnulus(ctx, 0, 0, pathRadius, tubeWidth, color, 0, Math.PI * 2)
			);
			// Slice boundaries at ±(cellH / 2) from the ring center, on whole pixel rows.
			// The three bands then join with no gap and no overlap.
			const midPx = Math.round(sizePx / 2);
			const splitPx = Math.round((spacing.cellH / 2) * pxPerUnit);
			const a = Math.max(0, midPx - splitPx);
			const b = Math.min(sizePx, midPx + splitPx);
			return {
				even: null,
				odd: null,
				full: { canvas: full, y: 0, h: 2 * half },
				top: band(full, 0, a),
				middle: band(full, a, b),
				bottom: band(full, b, sizePx)
			};
		}
		const part = (row: number): SpritePart => ({
			canvas: fullSprite((ctx) =>
				drawDiagrammatic(ctx, 0, 0, spacing.radiusX, spacing.radiusY, ringTilt(row), color, density)
			),
			y: 0,
			h: 2 * half
		});
		return { even: part(0), odd: part(1), full: null, top: null, middle: null, bottom: null };
	}

	cachedKey = key;
	cachedSet = {
		half,
		get(color: string): RingSprites {
			let sprites = byColor.get(color);
			if (!sprites) {
				sprites = build(color);
				byColor.set(color, sprites);
			}
			return sprites;
		}
	};
	return cachedSet;
}

/** Rings mode: the glow behind the current weaving ring (gold) or one of its neighbors (blue). */
export function drawRingGlow(ctx: CanvasRenderingContext2D, x: number, y: number, current: boolean): void {
	ctx.save();
	ctx.globalAlpha = 1;
	ctx.shadowColor = current ? '#ffd700' : '#00bfff';
	ctx.shadowBlur = current ? 18 : 14;
	ctx.beginPath();
	const { pathRadius, tubeWidth } = ringShape();
	ctx.arc(x, y, pathRadius, 0, Math.PI * 2);
	ctx.strokeStyle = current ? '#ffd700' : '#00bfff';
	ctx.lineWidth = tubeWidth + 4;
	ctx.stroke();
	ctx.restore();
}

/** Diagrammatic mode: the dashed outline on the current weaving ring (gold) or one of its neighbors (blue). */
export function drawDiagramOutline(
	ctx: CanvasRenderingContext2D,
	x: number, y: number, row: number,
	spacing: CellSpacing,
	current: boolean
): void {
	const grow = current ? 2 : 3;
	ctx.save();
	ctx.globalAlpha = 1;
	ctx.beginPath();
	ctx.ellipse(x, y, spacing.radiusX + grow, spacing.radiusY + grow, ringTilt(row), 0, Math.PI * 2);
	ctx.strokeStyle = current ? '#ffd700' : '#00bfff';
	ctx.lineWidth = 2;
	ctx.setLineDash(current ? [4, 3] : [3, 3]);
	ctx.stroke();
	ctx.restore();
}

function drawDiagrammatic(
	ctx: CanvasRenderingContext2D,
	x: number, y: number,
	radiusX: number, radiusY: number,
	tilt: number, color: string, density: Density
): void {
	ctx.beginPath();
	ctx.ellipse(x, y, radiusX, radiusY, tilt, 0, Math.PI * 2);

	if (density < 0.5) {
		const grad = ctx.createRadialGradient(
			x - radiusX * 0.2, y - radiusY * 0.2, 0,
			x, y, radiusX
		);
		grad.addColorStop(0, lightenColor(color, 40));
		grad.addColorStop(0.6, color);
		grad.addColorStop(1, darkenColor(color, 40));
		ctx.fillStyle = grad;
	} else {
		ctx.fillStyle = color;
	}
	ctx.fill();

	ctx.strokeStyle = darkenColor(color, 60);
	ctx.lineWidth = density < 0.5 ? 0.8 : 1;
	ctx.stroke();
}

function drawCircularAnnulus(
	ctx: CanvasRenderingContext2D,
	x: number, y: number,
	pathRadius: number, tubeWidth: number,
	color: string,
	startAngle: number, endAngle: number
): void {
	ctx.lineCap = 'butt';

	// Outer dark edge
	ctx.beginPath();
	ctx.arc(x, y, pathRadius, startAngle, endAngle);
	ctx.strokeStyle = darkenColor(color, 60);
	ctx.lineWidth = tubeWidth + 2;
	ctx.stroke();

	// Base color
	ctx.beginPath();
	ctx.arc(x, y, pathRadius, startAngle, endAngle);
	ctx.strokeStyle = color;
	ctx.lineWidth = tubeWidth;
	ctx.stroke();

	// Inner highlight
	ctx.beginPath();
	ctx.arc(x, y, pathRadius, startAngle, endAngle);
	ctx.strokeStyle = lightenColor(color, 50);
	ctx.lineWidth = Math.max(1, tubeWidth * 0.4);
	ctx.stroke();
}

function lightenColor(hex: string, amount: number): string {
	const [r, g, b] = parseHex(hex);
	return rgbToHex(
		Math.min(255, r + amount),
		Math.min(255, g + amount),
		Math.min(255, b + amount)
	);
}

function darkenColor(hex: string, amount: number): string {
	const [r, g, b] = parseHex(hex);
	return rgbToHex(
		Math.max(0, r - amount),
		Math.max(0, g - amount),
		Math.max(0, b - amount)
	);
}

function parseHex(hex: string): [number, number, number] {
	const h = hex.replace('#', '');
	return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
	return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
}
