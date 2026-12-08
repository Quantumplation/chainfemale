import type { CellSpacing, RenderMode, Density } from '$lib/types';
import { ringTilt, RING_PATH_RADIUS, RING_TUBE_WIDTH, RING_OUTER_RADIUS } from './ringGeometry';

export interface DrawRingOptions {
	ctx: CanvasRenderingContext2D;
	x: number;
	y: number;
	row: number;
	color: string;
	spacing: CellSpacing;
	renderMode: RenderMode;
	density: Density;
	dimmed?: boolean;
	highlighted?: boolean;
	neighborHighlighted?: boolean;
	/** For interlocking z-order: which vertical slice to draw. */
	slice?: 'top' | 'middle' | 'bottom';
}

export function drawRing(opts: DrawRingOptions): void {
	const { ctx, x, y, row, color, spacing, renderMode, density, dimmed, highlighted, neighborHighlighted, slice } = opts;

	ctx.save();

	if (dimmed) {
		ctx.globalAlpha = 0.3;
	}

	if (renderMode === 'rings') {
		if (slice) {
			// Clip to the appropriate vertical slice for interlocking
			const splitDist = spacing.cellH / 2;
			const margin = RING_PATH_RADIUS + RING_TUBE_WIDTH + 12;
			ctx.beginPath();
			if (slice === 'top') {
				ctx.rect(x - margin, y - margin, margin * 2, margin - splitDist);
			} else if (slice === 'bottom') {
				ctx.rect(x - margin, y + splitDist, margin * 2, margin - splitDist);
			} else {
				ctx.rect(x - margin, y - splitDist, margin * 2, splitDist * 2);
			}
			ctx.clip();
		}

		// Glow for highlighted/neighbor rings (drawn before the ring so it appears behind)
		if (highlighted || neighborHighlighted) {
			ctx.save();
			ctx.globalAlpha = 1;
			ctx.shadowColor = highlighted ? '#ffd700' : '#00bfff';
			ctx.shadowBlur = highlighted ? 18 : 14;
			ctx.beginPath();
			ctx.arc(x, y, RING_PATH_RADIUS, 0, Math.PI * 2);
			ctx.strokeStyle = highlighted ? '#ffd700' : '#00bfff';
			ctx.lineWidth = RING_TUBE_WIDTH + 4;
			ctx.stroke();
			ctx.restore();
		}

		drawCircularAnnulus(ctx, x, y, RING_PATH_RADIUS, RING_TUBE_WIDTH, color, 0, Math.PI * 2);
	} else {
		const tilt = ringTilt(row);
		drawDiagrammatic(ctx, x, y, spacing.radiusX, spacing.radiusY, tilt, color, density);
	}

	// Draw overlays for diagrammatic mode (ring mode uses glow drawn before the annulus)
	if (renderMode !== 'rings' && (!slice || slice === 'middle')) {
		if (neighborHighlighted) {
			ctx.globalAlpha = 1;
			ctx.beginPath();
			ctx.ellipse(x, y, spacing.radiusX + 3, spacing.radiusY + 3, ringTilt(row), 0, Math.PI * 2);
			ctx.strokeStyle = '#00bfff';
			ctx.lineWidth = 2;
			ctx.setLineDash([3, 3]);
			ctx.stroke();
			ctx.setLineDash([]);
		}

		if (highlighted) {
			ctx.globalAlpha = 1;
			ctx.beginPath();
			ctx.ellipse(x, y, spacing.radiusX + 2, spacing.radiusY + 2, ringTilt(row), 0, Math.PI * 2);
			ctx.strokeStyle = '#ffd700';
			ctx.lineWidth = 2;
			ctx.setLineDash([4, 3]);
			ctx.stroke();
			ctx.setLineDash([]);
		}
	}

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
