<script lang="ts">
	import { weavingState, advanceWeaving, goBackWeaving, getCurrentRing, stopWeaving } from '$lib/stores/weaving';
	import { gridStore } from '$lib/stores/grid';
	import { renderMode, density, rotated } from '$lib/stores/tools';
	import { scrollToRing } from '$lib/stores/viewport';
	import { throughCells, sameColorRun } from '$lib/canvas/weavingOrder';
	import { PRESET_COLORS } from '$lib/stores/palette';
	import type { WeavingState, GridData, RenderMode, Density, Cell } from '$lib/types';

	let state: WeavingState;
	let grid: GridData;
	let currentRenderMode: RenderMode;
	let currentDensity: Density;
	let currentRotated: boolean;

	weavingState.subscribe((s) => (state = s));
	gridStore.subscribe((g) => (grid = g));
	renderMode.subscribe((m) => (currentRenderMode = m));
	density.subscribe((d) => (currentDensity = d));
	rotated.subscribe((r) => (currentRotated = r));

	$: total = state.order.length;
	$: current = state.currentIndex + 1;
	$: progress = total > 0 ? (current / total) * 100 : 0;
	$: currentRing = state.active && state.order.length > 0 && state.currentIndex < state.order.length
		? state.order[state.currentIndex]
		: null;
	$: currentRingColor = currentRing && grid[currentRing.row]?.[currentRing.col]?.color || '#000';
	$: through = throughCells(grid, state);
	$: existingColors = colorsOf(through.existing);
	$: addedColors = colorsOf(through.added);
	$: run = sameColorRun(grid, state);

	function colorsOf(cells: Cell[]): string[] {
		const colors: string[] = [];
		for (const c of cells) {
			const ring = grid[c.row]?.[c.col];
			if (ring) colors.push(ring.color);
		}
		return colors;
	}

	function colorName(hex: string): string {
		const preset = PRESET_COLORS.find((p) => p.hex === hex);
		return preset ? preset.name : hex;
	}

	function doAdvance() {
		advanceWeaving();
		autoScroll();
	}

	function doGoBack() {
		goBackWeaving();
		autoScroll();
	}

	function autoScroll() {
		const ring = getCurrentRing();
		if (!ring) return;
		const container = document.querySelector('.canvas-container');
		if (container) {
			const cols = grid.length > 0 ? grid[0].length : 0;
			scrollToRing(ring.row, ring.col, currentRenderMode, currentDensity, container.clientWidth, container.clientHeight, currentRotated, cols);
		}
	}
</script>

{#if state.active}
	<div class="weaving-panel">
		<div class="header">
			<strong>Weaving Mode</strong>
			<button onclick={stopWeaving}>Exit</button>
		</div>

		<div class="progress-bar">
			<div class="fill" style="width: {progress}%"></div>
		</div>

		<div class="info">
			Step {current.toLocaleString()} / {total.toLocaleString()}
		</div>

		{#if currentRing}
			<div class="current-color">
				<span class="color-swatch" style="background-color: {currentRingColor}"></span>
				<span>{colorName(currentRingColor)}</span>
				<span class="run">
					{#if run.more > 0}
						· {run.more.toLocaleString()} more {run.more === 1 ? 'ring' : 'rings'} of this color
					{:else if run.nextColor}
						· last ring of this color
					{/if}
				</span>
				{#if run.nextColor}
					<span class="run">
						· next color:
						<span class="color-swatch small" style="background-color: {run.nextColor}"></span>
						{colorName(run.nextColor)}
					</span>
				{/if}
			</div>
			<div class="position">
				Row {currentRing.row + 1}, Col {currentRing.col + 1}
			</div>
			{#if addedColors.length > 0}
				<div class="neighbors">
					<span class="neighbors-label">Starting strip — put on {addedColors.length} new closed {addedColors.length === 1 ? 'ring' : 'rings'}:</span>
					{#each addedColors as nc}
						<span class="color-swatch neighbor-swatch" style="background-color: {nc}; border-color: #00bfff"></span>
					{/each}
				</div>
			{/if}
			{#if existingColors.length > 0}
				<div class="neighbors">
					<span class="neighbors-label">Through:</span>
					{#each existingColors as nc}
						<span class="color-swatch neighbor-swatch" style="background-color: {nc}; border-color: #00bfff"></span>
					{/each}
				</div>
			{/if}
		{/if}

		<div class="controls">
			<button onclick={doGoBack} disabled={state.currentIndex <= 0}>Back</button>
			<button onclick={doAdvance} disabled={state.currentIndex >= total - 1}>Next</button>
		</div>

		<div class="hint">
			Space/Right/Enter = next, Left = back
		</div>
	</div>
{/if}

<style>
	.weaving-panel {
		padding: 12px;
		background: #1a2a1a;
		border-top: 2px solid #4a7a4a;
	}
	.header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 8px;
		color: #8f8;
	}
	.header button {
		background: #4a3a3a;
		color: #f88;
		border: 1px solid #744;
		border-radius: 3px;
		padding: 2px 8px;
		cursor: pointer;
		font-size: 11px;
	}
	.progress-bar {
		height: 8px;
		background: #333;
		border-radius: 4px;
		overflow: hidden;
		margin-bottom: 8px;
	}
	.fill {
		height: 100%;
		background: #4a7a4a;
		transition: width 0.15s;
	}
	.info {
		font-size: 14px;
		color: #ccc;
		margin-bottom: 4px;
	}
	.current-color {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 4px;
		color: #aaa;
		font-size: 12px;
	}
	.color-swatch {
		display: inline-block;
		width: 16px;
		height: 16px;
		border: 1px solid #666;
		border-radius: 2px;
	}
	.run {
		color: #ccc;
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.color-swatch.small {
		width: 11px;
		height: 11px;
	}
	.neighbors {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 4px;
		color: #aaa;
		font-size: 12px;
	}
	.neighbors-label {
		color: #00bfff;
	}
	.neighbor-swatch {
		border: 2px solid #00bfff;
	}
	.position {
		color: #888;
		font-size: 11px;
		margin-bottom: 8px;
	}
	.controls {
		display: flex;
		gap: 4px;
		margin-bottom: 6px;
	}
	.controls button {
		flex: 1;
		padding: 6px;
		background: #333;
		color: #ddd;
		border: 1px solid #555;
		border-radius: 3px;
		cursor: pointer;
		font-size: 12px;
	}
	.controls button:hover:not(:disabled) {
		background: #444;
	}
	.controls button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.hint {
		color: #666;
		font-size: 10px;
		text-align: center;
	}
</style>
