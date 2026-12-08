<script lang="ts">
	import { gridStore } from '$lib/stores/grid';
	import { customColors, getAllColors } from '$lib/stores/palette';
	import { imageToGrid } from '$lib/canvas/imageConvert';
	import { get } from 'svelte/store';
	import { imageUploadOpen } from '$lib/stores/tools';

	let fileInput: HTMLInputElement;
	let previewCanvas: HTMLCanvasElement;
	let imageFile: File | null = null;
	let imageEl: HTMLImageElement | null = null;
	let gridRows = 30;
	let gridCols = 40;
	let showDialog = false;

	imageUploadOpen.subscribe((v) => {
		showDialog = v;
	});

	function handleFileSelect(e: Event) {
		const input = e.target as HTMLInputElement;
		if (!input.files || input.files.length === 0) return;
		imageFile = input.files[0];

		const img = new Image();
		img.onload = () => {
			imageEl = img;
			requestAnimationFrame(drawPreview);
		};
		img.src = URL.createObjectURL(imageFile);
	}

	function drawPreview() {
		if (!previewCanvas || !imageEl) return;
		const ctx = previewCanvas.getContext('2d')!;
		const w = previewCanvas.width;
		const h = previewCanvas.height;
		ctx.clearRect(0, 0, w, h);

		const scale = Math.min(w / imageEl.width, h / imageEl.height);
		const dw = imageEl.width * scale;
		const dh = imageEl.height * scale;
		ctx.drawImage(imageEl, (w - dw) / 2, (h - dh) / 2, dw, dh);
	}

	function convert() {
		if (!imageEl) return;

		const tempCanvas = document.createElement('canvas');
		tempCanvas.width = imageEl.width;
		tempCanvas.height = imageEl.height;
		const ctx = tempCanvas.getContext('2d')!;
		ctx.drawImage(imageEl, 0, 0);
		const imageData = ctx.getImageData(0, 0, imageEl.width, imageEl.height);

		const palette = getAllColors(get(customColors));
		const grid = imageToGrid(imageData, imageEl.width, imageEl.height, gridRows, gridCols, palette);
		gridStore.replaceGrid(grid);
		close();
	}

	function close() {
		imageUploadOpen.set(false);
		imageFile = null;
		imageEl = null;
	}
</script>

{#if showDialog}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="overlay" onclick={close} onkeydown={() => {}}>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div class="dialog" onclick={(e) => e.stopPropagation()}>
			<h3>Import Image</h3>

			<input
				bind:this={fileInput}
				type="file"
				accept="image/*"
				onchange={handleFileSelect}
			/>

			{#if imageEl}
				<canvas bind:this={previewCanvas} width={300} height={200}></canvas>
				<div class="size-controls">
					<label>
						Rows: <input type="number" bind:value={gridRows} min={1} max={200} />
					</label>
					<label>
						Cols: <input type="number" bind:value={gridCols} min={1} max={200} />
					</label>
				</div>
				<button class="convert-btn" onclick={convert}>Convert to Pattern</button>
			{/if}

			<button class="close-btn" onclick={close}>Cancel</button>
		</div>
	</div>
{/if}

<style>
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.7);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}
	.dialog {
		background: #222;
		border: 1px solid #555;
		border-radius: 8px;
		padding: 20px;
		min-width: 340px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	h3 {
		margin: 0;
		color: #ddd;
	}
	canvas {
		border: 1px solid #444;
		border-radius: 4px;
	}
	.size-controls {
		display: flex;
		gap: 12px;
	}
	.size-controls label {
		color: #bbb;
		font-size: 13px;
	}
	.size-controls input {
		width: 60px;
		background: #333;
		color: #ddd;
		border: 1px solid #555;
		border-radius: 3px;
		padding: 2px 4px;
	}
	.convert-btn {
		background: #4a7a4a;
		color: #fff;
		border: none;
		border-radius: 4px;
		padding: 8px 16px;
		cursor: pointer;
		font-size: 14px;
	}
	.convert-btn:hover {
		background: #5a8a5a;
	}
	.close-btn {
		background: #444;
		color: #ccc;
		border: none;
		border-radius: 4px;
		padding: 6px 12px;
		cursor: pointer;
		font-size: 12px;
	}
	input[type='file'] {
		color: #bbb;
		font-size: 12px;
	}
</style>
