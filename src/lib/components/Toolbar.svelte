<script lang="ts">
	import { toolMode, renderMode, density, rotated, brushSize, ringAR } from '$lib/stores/tools';
	import { fitView, rotateImage, rotateOrientation } from '$lib/actions';
	import { MIN_RING_AR, MAX_RING_AR } from '$lib/canvas/ringGeometry';
	import { gridStore } from '$lib/stores/grid';
	import { weavingState, startWeaving, stopWeaving } from '$lib/stores/weaving';
	import { saveProject, loadProject, exportPNG } from '$lib/stores/project';
	import type { ToolMode, RenderMode, Density } from '$lib/types';

	let currentTool: ToolMode;
	let currentRenderMode: RenderMode;
	let currentDensity: Density;
	let currentRotated: boolean;
	let currentBrushSize: number;
	let isWeaving = false;

	toolMode.subscribe((t) => (currentTool = t));
	renderMode.subscribe((m) => (currentRenderMode = m));
	density.subscribe((d) => (currentDensity = d));
	rotated.subscribe((r) => (currentRotated = r));
	brushSize.subscribe((b) => (currentBrushSize = b));
	weavingState.subscribe((w) => (isWeaving = w.active));
	let currentRingAR: number;
	ringAR.subscribe((a) => (currentRingAR = a));

	function setRingAR(e: Event) {
		const input = e.target as HTMLInputElement;
		const val = parseFloat(input.value);
		if (Number.isFinite(val)) ringAR.set(Math.max(MIN_RING_AR, Math.min(MAX_RING_AR, val)));
		input.value = String(currentRingAR);
	}

	function setTool(t: ToolMode) {
		toolMode.set(t);
	}

	function toggleRenderMode() {
		renderMode.update((m) => (m === 'diagrammatic' ? 'rings' : 'diagrammatic'));
	}

	function toggleDensity() {
		density.update((d) => (d < 0.5 ? 1 : 0));
	}

	function setDensityFromSlider(e: Event) {
		const val = parseFloat((e.target as HTMLInputElement).value);
		density.set(val);
	}

	function toggleWeaving() {
		if (isWeaving) {
			stopWeaving();
		} else {
			let grid: any;
			gridStore.subscribe((g) => (grid = g))();
			startWeaving(grid, currentRotated);
		}
	}


	let fileInput: HTMLInputElement;

	function handleOpen() {
		fileInput.click();
	}

	async function handleFileSelected(e: Event) {
		const input = e.target as HTMLInputElement;
		if (input.files && input.files.length > 0) {
			await loadProject(input.files[0]);
		}
	}

	function handleExportPNG() {
		exportPNG(currentRenderMode, currentDensity);
	}
</script>

<div class="toolbar">
	<div class="group">
		<button onclick={saveProject} title="Save project">Save</button>
		<button onclick={handleOpen} title="Open project">Open</button>
		<button onclick={handleExportPNG} title="Export as PNG">PNG</button>
		<input
			bind:this={fileInput}
			type="file"
			accept=".json,.chainmail.json"
			style="display:none"
			onchange={handleFileSelected}
		/>
	</div>

	<div class="separator"></div>

	<div class="group tools">
		<button class:active={currentTool === 'paint'} onclick={() => setTool('paint')} title="Paint (P)">
			Paint
		</button>
		<button class:active={currentTool === 'erase'} onclick={() => setTool('erase')} title="Erase (E)">
			Erase
		</button>
		<button
			class:active={currentTool === 'eyedropper'}
			onclick={() => setTool('eyedropper')}
			title="Eyedropper (I)"
		>
			Pick
		</button>
		<button class:active={currentTool === 'fill'} onclick={() => setTool('fill')} title="Fill (G)">
			Fill
		</button>
		<button
			class:active={currentTool === 'pan'}
			onclick={() => setTool('pan')}
			title="Pan (H). Also: hold Space and drag, right-click drag, or middle-click drag"
		>
			Pan
		</button>
	</div>

	<div class="separator"></div>

	<div class="group">
		<button onclick={() => gridStore.undo()} title="Undo (Ctrl+Z)">Undo</button>
		<button onclick={() => gridStore.redo()} title="Redo (Ctrl+Y)">Redo</button>
	</div>

	<div class="separator"></div>

	<div class="group">
		<button onclick={toggleRenderMode} title="Toggle render mode (R)">
			{currentRenderMode === 'diagrammatic' ? 'Rings' : 'Diagram'}
		</button>
		<div class="slider-group" title="Spacing (D to toggle)">
			<span class="slider-label">Packed</span>
			<input
				type="range"
				min="0"
				max="1"
				step="0.01"
				value={currentDensity}
				oninput={setDensityFromSlider}
				class="density-slider"
			/>
			<span class="slider-label">Spread</span>
		</div>
		<label
			class="ar-group"
			title="Ring aspect ratio: inner diameter ÷ wire diameter. A smaller number gives a thicker wire. Applies to the Rings view."
		>
			<span class="slider-label">AR</span>
			<input
				type="number"
				class="ar-input"
				min={MIN_RING_AR}
				max={MAX_RING_AR}
				step="0.1"
				value={currentRingAR}
				onchange={setRingAR}
			/>
		</label>
		<button
			class:active={currentRotated}
			onclick={rotateOrientation}
			disabled={isWeaving}
			title="Turn the rings 90°. The pattern stays upright. (T)"
		>
			Rotate Orientation
		</button>
		<button
			onclick={rotateImage}
			disabled={isWeaving}
			title="Turn the pattern 90° clockwise. The rings keep their orientation. (Shift+T)"
		>
			Rotate Image
		</button>
		<button onclick={fitView} title="Fit to content (F)">Fit</button>
	</div>

	<div class="separator"></div>

	<div class="group">
		<button class:active={isWeaving} onclick={toggleWeaving} title="Toggle weaving mode (W)">
			{isWeaving ? 'Stop Weave' : 'Weave'}
		</button>
	</div>
</div>

<style>
	.toolbar {
		display: flex;
		align-items: center;
		padding: 4px 8px;
		background: #1a1a1a;
		border-bottom: 1px solid #333;
		gap: 4px;
		flex-shrink: 0;
	}
	.group {
		display: flex;
		gap: 2px;
	}
	.separator {
		width: 1px;
		height: 24px;
		background: #444;
		margin: 0 4px;
	}
	button {
		background: #333;
		color: #ddd;
		border: 1px solid #555;
		border-radius: 3px;
		padding: 4px 10px;
		cursor: pointer;
		font-size: 12px;
		white-space: nowrap;
	}
	button:hover {
		background: #444;
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.ar-group {
		display: flex;
		align-items: center;
		gap: 4px;
		margin: 0 4px;
	}
	.ar-input {
		width: 48px;
		background: #333;
		color: #ddd;
		border: 1px solid #555;
		border-radius: 3px;
		padding: 3px 4px;
		font-size: 12px;
	}
	button.active {
		background: #5a7abf;
		border-color: #7a9adf;
		color: #fff;
	}
	.slider-group {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.slider-label {
		font-size: 10px;
		color: #888;
		white-space: nowrap;
	}
	.density-slider {
		width: 80px;
		height: 4px;
		accent-color: #5a7abf;
		cursor: pointer;
	}
</style>
