<script lang="ts">
	import { activeColor, PRESET_COLORS, customColors } from '$lib/stores/palette';
	import { toolMode } from '$lib/stores/tools';

	let currentColor: string;
	let customs: string[] = [];
	let pickerColor = '#ff0000';

	activeColor.subscribe((c) => (currentColor = c));
	customColors.subscribe((c) => (customs = c));

	function selectColor(hex: string) {
		activeColor.set(hex);
		toolMode.set('paint');
	}

	function addCustomColor() {
		if (!customs.includes(pickerColor)) {
			customColors.update((c) => [...c, pickerColor]);
		}
		activeColor.set(pickerColor);
		toolMode.set('paint');
	}
</script>

<div class="palette">
	<div class="swatches">
		{#each PRESET_COLORS as { name, hex }}
			<button
				class="swatch"
				class:active={currentColor === hex}
				style="background-color: {hex}"
				title={name}
				onclick={() => selectColor(hex)}
			></button>
		{/each}
		{#each customs as hex}
			<button
				class="swatch custom"
				class:active={currentColor === hex}
				style="background-color: {hex}"
				title="Custom"
				onclick={() => selectColor(hex)}
			></button>
		{/each}
	</div>
	<div class="custom-picker">
		<input type="color" bind:value={pickerColor} />
		<button onclick={addCustomColor}>+</button>
	</div>
</div>

<style>
	.palette {
		padding: 8px;
		border-bottom: 1px solid #333;
	}
	.swatches {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		margin-bottom: 6px;
	}
	.swatch {
		width: 24px;
		height: 24px;
		border: 2px solid #444;
		border-radius: 3px;
		cursor: pointer;
		padding: 0;
	}
	.swatch.active {
		border-color: #fff;
		box-shadow: 0 0 4px #fff;
	}
	.swatch:hover {
		border-color: #aaa;
	}
	.custom-picker {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.custom-picker input {
		width: 32px;
		height: 24px;
		padding: 0;
		border: none;
		cursor: pointer;
	}
	.custom-picker button {
		background: #444;
		color: #fff;
		border: none;
		border-radius: 3px;
		padding: 2px 8px;
		cursor: pointer;
		font-size: 14px;
	}
	.custom-picker button:hover {
		background: #666;
	}
</style>
