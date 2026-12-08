import type { GridData, Ring } from '$lib/types';
import { PACKED_SPACING, ringCenter } from './ringGeometry';

/**
 * Convert an image to a chainmail grid pattern.
 * Samples the image at positions corresponding to realistic-density ring centers,
 * then snaps each sample to the nearest palette color.
 */
export function imageToGrid(
	imageData: ImageData,
	imgWidth: number,
	imgHeight: number,
	gridRows: number,
	gridCols: number,
	palette: string[]
): GridData {
	const spacing = PACKED_SPACING;
	const patternW = (gridCols + 1) * spacing.cellW;
	const patternH = gridRows * spacing.cellH + spacing.cellH;

	const grid: GridData = [];

	for (let row = 0; row < gridRows; row++) {
		const rowData: (Ring | null)[] = [];
		for (let col = 0; col < gridCols; col++) {
			const { x, y } = ringCenter(row, col, spacing);

			// Map pattern coords to image coords
			const imgX = Math.round((x / patternW) * imgWidth);
			const imgY = Math.round((y / patternH) * imgHeight);

			if (imgX < 0 || imgX >= imgWidth || imgY < 0 || imgY >= imgHeight) {
				rowData.push(null);
				continue;
			}

			const idx = (imgY * imgWidth + imgX) * 4;
			const r = imageData.data[idx];
			const g = imageData.data[idx + 1];
			const b = imageData.data[idx + 2];
			const a = imageData.data[idx + 3];

			if (a < 128) {
				rowData.push(null);
			} else {
				const color = snapToNearestColor(r, g, b, palette);
				rowData.push({ color });
			}
		}
		grid.push(rowData);
	}

	return grid;
}

function snapToNearestColor(r: number, g: number, b: number, palette: string[]): string {
	let best = palette[0];
	let bestDist = Infinity;

	for (const hex of palette) {
		const [pr, pg, pb] = parseHex(hex);
		// Weighted Euclidean distance (human perception weights)
		const dist = 2 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 3 * (b - pb) ** 2;
		if (dist < bestDist) {
			bestDist = dist;
			best = hex;
		}
	}

	return best;
}

function parseHex(hex: string): [number, number, number] {
	const h = hex.replace('#', '');
	return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
