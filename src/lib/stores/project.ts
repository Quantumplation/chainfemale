import { get } from 'svelte/store';
import { gridStore } from './grid';
import { customColors } from './palette';
import { ringAR } from './tools';
import { renderToOffscreen } from '$lib/canvas/drawGrid';
import type { RenderMode, Density, GridData, ProjectData } from '$lib/types';

export function saveProject() {
	const grid = get(gridStore);
	const custom = get(customColors);

	const data: ProjectData = {
		version: 1,
		grid,
		palette: custom,
		ringAR: get(ringAR),
		rows: grid.length,
		cols: grid.length > 0 ? grid[0].length : 0,
		createdAt: new Date().toISOString(),
		updatedAt: new Date().toISOString()
	};

	const json = JSON.stringify(data);
	const blob = new Blob([json], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = 'pattern.chainmail.json';
	a.click();
	URL.revokeObjectURL(url);
}

export function loadProject(file: File): Promise<void> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			try {
				const data: ProjectData = JSON.parse(reader.result as string);
				if (data.version !== 1) throw new Error('Unsupported file version');
				gridStore.replaceGrid(data.grid);
				if (data.palette && data.palette.length > 0) {
					customColors.set(data.palette);
				}
				if (typeof data.ringAR === 'number') ringAR.set(data.ringAR);
				resolve();
			} catch (e) {
				reject(e);
			}
		};
		reader.onerror = () => reject(reader.error);
		reader.readAsText(file);
	});
}

export function exportPNG(renderMode: RenderMode, density: Density) {
	const grid = get(gridStore);
	const canvas = renderToOffscreen(grid, renderMode, density);
	const url = canvas.toDataURL('image/png');
	const a = document.createElement('a');
	a.href = url;
	a.download = 'pattern.png';
	a.click();
}
