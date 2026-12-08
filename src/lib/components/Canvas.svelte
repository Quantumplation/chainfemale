<script lang="ts">
	import { onMount } from 'svelte';
	import { gridStore, hexNeighbors } from '$lib/stores/grid';
	import { viewport, pan, zoomAtPoint } from '$lib/stores/viewport';
	import { toolMode, renderMode, density, rotated, brushSize } from '$lib/stores/tools';
	import { activeColor } from '$lib/stores/palette';
	import { weavingState, jumpToRing } from '$lib/stores/weaving';
	import { drawGrid } from '$lib/canvas/drawGrid';
	import { hitTest } from '$lib/canvas/hitTest';
	import type { GridData, Viewport, RenderMode, Density, WeavingState } from '$lib/types';

	let canvasEl: HTMLCanvasElement;
	let width = 800;
	let height = 600;
	let painting = false;
	let panning = false;
	let lastPanX = 0;
	let lastPanY = 0;
	let lastPaintedCell: string | null = null;

	let currentGrid: GridData;
	let currentViewport: Viewport;
	let currentRenderMode: RenderMode;
	let currentDensity: Density;
	let currentTool: string;
	let currentColor: string;
	let currentWeaving: WeavingState;
	let currentRotated: boolean;
	let currentBrushSize: number;

	gridStore.subscribe((g) => (currentGrid = g));
	viewport.subscribe((v) => (currentViewport = v));
	renderMode.subscribe((m) => (currentRenderMode = m));
	density.subscribe((d) => (currentDensity = d));
	rotated.subscribe((r) => (currentRotated = r));
	brushSize.subscribe((b) => (currentBrushSize = b));
	toolMode.subscribe((t) => (currentTool = t));
	activeColor.subscribe((c) => (currentColor = c));
	weavingState.subscribe((w) => (currentWeaving = w));

	function render() {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;
		drawGrid(ctx, currentGrid, currentViewport, currentRenderMode, currentDensity, currentWeaving, width, height, currentRotated);
	}

	// Re-render on any state change
	$: if (canvasEl && currentGrid && currentViewport && currentRenderMode && currentDensity != null && currentRotated != null && currentWeaving) {
		render();
	}

	onMount(() => {
		const ro = new ResizeObserver((entries) => {
			for (const entry of entries) {
				width = entry.contentRect.width;
				height = entry.contentRect.height;
				canvasEl.width = width;
				canvasEl.height = height;
				render();
			}
		});
		ro.observe(canvasEl.parentElement!);
		canvasEl.width = width;
		canvasEl.height = height;
		render();
		return () => ro.disconnect();
	});

	function applyTool(e: PointerEvent) {
		if (currentWeaving.active) {
			const rect = canvasEl.getBoundingClientRect();
			const cx = e.clientX - rect.left;
			const cy = e.clientY - rect.top;
			const hit = hitTest(cx, cy, currentGrid, currentViewport, currentRenderMode, currentDensity, currentRotated);
			if (hit) jumpToRing(hit.row, hit.col);
			return;
		}
		const rect = canvasEl.getBoundingClientRect();
		const cx = e.clientX - rect.left;
		const cy = e.clientY - rect.top;
		const hit = hitTest(cx, cy, currentGrid, currentViewport, currentRenderMode, currentDensity, currentRotated);
		if (!hit) return;

		const cellKey = `${hit.row},${hit.col}`;
		if (cellKey === lastPaintedCell) return;
		lastPaintedCell = cellKey;

		if (currentTool === 'paint') {
			const cells = hexNeighbors(hit.row, hit.col, currentBrushSize, currentGrid.length, currentGrid[0].length);
			for (const c of cells) gridStore.setRing(c.row, c.col, currentColor);
		} else if (currentTool === 'erase') {
			const cells = hexNeighbors(hit.row, hit.col, currentBrushSize, currentGrid.length, currentGrid[0].length);
			for (const c of cells) gridStore.eraseRing(c.row, c.col);
		} else if (currentTool === 'eyedropper') {
			const ring = currentGrid[hit.row]?.[hit.col];
			if (ring) {
				activeColor.set(ring.color);
				toolMode.set('paint');
			}
		} else if (currentTool === 'fill') {
			gridStore.floodFill(hit.row, hit.col, currentColor);
		}
	}

	function onPointerDown(e: PointerEvent) {
		if (e.button === 1 || (e.button === 0 && e.altKey)) {
			panning = true;
			lastPanX = e.clientX;
			lastPanY = e.clientY;
			canvasEl.setPointerCapture(e.pointerId);
			return;
		}

		if (e.button === 0) {
			painting = true;
			lastPaintedCell = null;
			if (currentTool !== 'fill') {
				gridStore.pushUndo();
			}
			canvasEl.setPointerCapture(e.pointerId);
			applyTool(e);
		}
	}

	function onPointerMove(e: PointerEvent) {
		if (panning) {
			pan(e.clientX - lastPanX, e.clientY - lastPanY);
			lastPanX = e.clientX;
			lastPanY = e.clientY;
			return;
		}

		if (painting && (currentTool === 'paint' || currentTool === 'erase')) {
			applyTool(e);
		}
	}

	function onPointerUp(_e: PointerEvent) {
		painting = false;
		panning = false;
		lastPaintedCell = null;
	}

	function onWheel(e: WheelEvent) {
		e.preventDefault();
		const rect = canvasEl.getBoundingClientRect();
		const cx = e.clientX - rect.left;
		const cy = e.clientY - rect.top;
		const factor = e.deltaY < 0 ? 1.1 : 0.9;
		zoomAtPoint(cx, cy, factor);
	}

	function onContextMenu(e: MouseEvent) {
		e.preventDefault();
	}
</script>

<div class="canvas-container">
	<canvas
		bind:this={canvasEl}
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onwheel={onWheel}
		oncontextmenu={onContextMenu}
	></canvas>
</div>

<style>
	.canvas-container {
		flex: 1;
		overflow: hidden;
		position: relative;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		cursor: crosshair;
	}
</style>
