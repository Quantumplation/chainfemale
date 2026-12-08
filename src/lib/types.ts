export interface Ring {
	color: string;
}

export type GridData = (Ring | null)[][];

export interface Viewport {
	offsetX: number;
	offsetY: number;
	zoom: number;
}

export interface ProjectData {
	version: 1;
	grid: GridData;
	palette: string[];
	rows: number;
	cols: number;
	createdAt: string;
	updatedAt: string;
}

export type ToolMode = 'paint' | 'erase' | 'eyedropper' | 'fill' | 'pan';

export type RenderMode = 'diagrammatic' | 'rings';
/** Continuous spacing: 0 = packed (densest), 1 = spread (most open while still interlocking). */
export type Density = number;

export interface WeavingState {
	active: boolean;
	order: { row: number; col: number }[];
	currentIndex: number;
}

export interface CellSpacing {
	cellW: number;
	cellH: number;
	radiusX: number;
	radiusY: number;
}
