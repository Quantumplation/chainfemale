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
	/** Ring aspect ratio (inner diameter / wire diameter). Absent in older files. */
	ringAR?: number;
	rows: number;
	cols: number;
	createdAt: string;
	updatedAt: string;
}

export type ToolMode = 'paint' | 'erase' | 'eyedropper' | 'fill' | 'pan';

export type RenderMode = 'diagrammatic' | 'rings';
/** Continuous spacing: 0 = packed (densest), 1 = spread (most open while still interlocking). */
export type Density = number;

export interface Cell {
	row: number;
	col: number;
}

/** One step of the weaving sequence: the ring to close, and the closed rings to put on it first. */
export interface WeavingStep extends Cell {
	/** New closed rings that go on this ring before it is closed (starting strip only). */
	add?: Cell[];
}

export interface WeavingState {
	active: boolean;
	order: WeavingStep[];
	currentIndex: number;
}

export interface CellSpacing {
	cellW: number;
	cellH: number;
	radiusX: number;
	radiusY: number;
}
