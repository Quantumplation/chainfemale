import { writable, get } from 'svelte/store';
import type { Viewport, GridData, RenderMode, Density } from '$lib/types';
import { getSpacing } from '$lib/canvas/ringGeometry';

export const MIN_ZOOM = 0.02;
export const MAX_ZOOM = 10;

export const viewport = writable<Viewport>({
	offsetX: 40,
	offsetY: 40,
	zoom: 2
});

export function pan(dx: number, dy: number) {
	viewport.update((v) => ({
		...v,
		offsetX: v.offsetX + dx,
		offsetY: v.offsetY + dy
	}));
}

export function zoomAtPoint(canvasX: number, canvasY: number, factor: number) {
	viewport.update((v) => {
		const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * factor));
		const ratio = newZoom / v.zoom;
		return {
			zoom: newZoom,
			offsetX: canvasX - (canvasX - v.offsetX) * ratio,
			offsetY: canvasY - (canvasY - v.offsetY) * ratio
		};
	});
}

export function fitToContent(
	grid: GridData,
	renderMode: RenderMode,
	density: Density,
	canvasWidth: number,
	canvasHeight: number,
	rotated: boolean = false
) {
	const spacing = getSpacing(renderMode, density);
	const rows = grid.length;
	const cols = rows > 0 ? grid[0].length : 1;
	const gridW = (cols + 1) * spacing.cellW;
	const gridH = rows * spacing.cellH + spacing.cellH;

	// When rotated, content dimensions on screen are swapped
	const contentW = rotated ? gridH : gridW;
	const contentH = rotated ? gridW : gridH;

	const padding = 40;
	const scaleX = (canvasWidth - padding * 2) / contentW;
	const scaleY = (canvasHeight - padding * 2) / contentH;
	const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(scaleX, scaleY)));

	viewport.set({
		zoom,
		offsetX: (canvasWidth - contentW * zoom) / 2,
		offsetY: (canvasHeight - contentH * zoom) / 2
	});
}

export function scrollToRing(
	row: number,
	col: number,
	renderMode: RenderMode,
	density: Density,
	canvasWidth: number,
	canvasHeight: number,
	rotated: boolean = false,
	gridCols: number = 0
) {
	const spacing = getSpacing(renderMode, density);
	const { x, y } = (() => {
		const offset = row % 2 === 1 ? spacing.cellW / 2 : 0;
		return {
			x: col * spacing.cellW + spacing.cellW / 2 + offset,
			y: row * spacing.cellH + spacing.cellH / 2
		};
	})();

	viewport.update((v) => {
		let screenX: number, screenY: number;
		if (rotated) {
			const contentW = (gridCols + 1) * spacing.cellW;
			screenX = y * v.zoom + v.offsetX;
			screenY = (contentW - x) * v.zoom + v.offsetY;
		} else {
			screenX = x * v.zoom + v.offsetX;
			screenY = y * v.zoom + v.offsetY;
		}
		const margin = 100;

		let { offsetX, offsetY } = v;
		if (screenX < margin) offsetX += margin - screenX;
		else if (screenX > canvasWidth - margin) offsetX -= screenX - (canvasWidth - margin);
		if (screenY < margin) offsetY += margin - screenY;
		else if (screenY > canvasHeight - margin) offsetY -= screenY - (canvasHeight - margin);

		return { ...v, offsetX, offsetY };
	});
}
