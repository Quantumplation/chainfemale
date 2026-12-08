<script lang="ts">
	import { onMount } from 'svelte';
	import Toolbar from '$lib/components/Toolbar.svelte';
	import Canvas from '$lib/components/Canvas.svelte';
	import Palette from '$lib/components/Palette.svelte';
	import WeavingPanel from '$lib/components/WeavingPanel.svelte';
	import ImageUpload from '$lib/components/ImageUpload.svelte';
	import RingCounter from '$lib/components/RingCounter.svelte';
	import { toolMode, renderMode, density, rotated, imageUploadOpen } from '$lib/stores/tools';
	import { gridStore } from '$lib/stores/grid';
	import { fitToContent, scrollToRing } from '$lib/stores/viewport';
	import { weavingState, advanceWeaving, goBackWeaving, getCurrentRing, stopWeaving } from '$lib/stores/weaving';
	import type { RenderMode, Density } from '$lib/types';

	let isWeaving = false;
	let currentRenderMode: RenderMode;
	let currentDensity: Density;
	let currentRotated: boolean;

	weavingState.subscribe((w) => (isWeaving = w.active));
	renderMode.subscribe((m) => (currentRenderMode = m));
	density.subscribe((d) => (currentDensity = d));
	rotated.subscribe((r) => (currentRotated = r));

	onMount(() => {
		function onKeyDown(e: KeyboardEvent) {
			if ((e.target as HTMLElement)?.tagName === 'INPUT') return;

			if (isWeaving) {
				if (e.key === 'ArrowLeft') {
					e.preventDefault();
					goBackWeaving();
					autoScroll();
				} else if (e.key === 'Escape') {
					stopWeaving();
				} else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
					e.preventDefault();
					advanceWeaving();
					autoScroll();
				}
				return;
			}

			if (e.ctrlKey || e.metaKey) {
				if (e.key === 'z') {
					e.preventDefault();
					gridStore.undo();
				} else if (e.key === 'y') {
					e.preventDefault();
					gridStore.redo();
				}
				return;
			}

			switch (e.key.toLowerCase()) {
				case 'p':
					toolMode.set('paint');
					break;
				case 'e':
					toolMode.set('erase');
					break;
				case 'i':
					toolMode.set('eyedropper');
					break;
				case 'g':
					toolMode.set('fill');
					break;
				case 'h':
					toolMode.set('pan');
					break;
				case 'd':
					density.update((d) => (d < 0.5 ? 1 : 0));
					break;
				case 'r':
					renderMode.update((m) => (m === 'diagrammatic' ? 'rings' : 'diagrammatic'));
					break;
				case 't':
					rotated.update((r) => !r);
					break;
				case 'f': {
					let grid: any;
					gridStore.subscribe((g) => (grid = g))();
					const container = document.querySelector('.canvas-container');
					if (container) {
						fitToContent(grid, currentRenderMode, currentDensity, container.clientWidth, container.clientHeight, currentRotated);
					}
					break;
				}
			}
		}

		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function autoScroll() {
		const ring = getCurrentRing();
		if (!ring) return;
		const container = document.querySelector('.canvas-container');
		if (container) {
			let grid: any;
			gridStore.subscribe((g) => (grid = g))();
			const cols = grid.length > 0 ? grid[0].length : 0;
			scrollToRing(ring.row, ring.col, currentRenderMode, currentDensity, container.clientWidth, container.clientHeight, currentRotated, cols);
		}
	}

	function openImageUpload() {
		imageUploadOpen.set(true);
	}
</script>

<div class="app">
	<Toolbar />
	<div class="main">
		<div class="sidebar">
			<Palette />
			<div class="sidebar-section">
				<button class="sidebar-btn" onclick={openImageUpload}>Import Image</button>
			</div>
			<RingCounter />
		</div>
		<Canvas />
	</div>
	<WeavingPanel />
	<ImageUpload />
</div>

<style>
	:global(body) {
		margin: 0;
		padding: 0;
		background: #111;
		color: #ddd;
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
		overflow: hidden;
		height: 100vh;
	}

	.app {
		display: flex;
		flex-direction: column;
		height: 100vh;
	}

	.main {
		display: flex;
		flex: 1;
		overflow: hidden;
	}

	.sidebar {
		width: 200px;
		background: #1a1a1a;
		border-right: 1px solid #333;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		flex-shrink: 0;
	}

	.sidebar-section {
		padding: 8px;
		border-bottom: 1px solid #333;
	}

	.sidebar-btn {
		width: 100%;
		padding: 6px 10px;
		background: #333;
		color: #ddd;
		border: 1px solid #555;
		border-radius: 3px;
		cursor: pointer;
		font-size: 12px;
	}

	.sidebar-btn:hover {
		background: #444;
	}
</style>
