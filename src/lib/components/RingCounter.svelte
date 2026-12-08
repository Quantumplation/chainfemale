<script lang="ts">
	import { gridStore } from '$lib/stores/grid';
	import { PRESET_COLORS } from '$lib/stores/palette';
	import type { GridData } from '$lib/types';

	let grid: GridData;
	gridStore.subscribe((g) => (grid = g));

	$: counts = countRingsByColor(grid);
	$: totalRings = Object.values(counts).reduce((a, b) => a + b, 0);

	function countRingsByColor(g: GridData): Record<string, number> {
		const c: Record<string, number> = {};
		for (const row of g) {
			for (const ring of row) {
				if (ring) {
					c[ring.color] = (c[ring.color] || 0) + 1;
				}
			}
		}
		return c;
	}

	function colorName(hex: string): string {
		const preset = PRESET_COLORS.find((p) => p.hex === hex);
		return preset ? preset.name : hex;
	}
</script>

<div class="ring-counter">
	<div class="total">Total: {totalRings.toLocaleString()}</div>
	{#each Object.entries(counts).sort((a, b) => b[1] - a[1]) as [color, count]}
		<div class="row">
			<span class="swatch" style="background-color: {color}"></span>
			<span class="name">{colorName(color)}</span>
			<span class="count">{count.toLocaleString()}</span>
		</div>
	{/each}
</div>

<style>
	.ring-counter {
		padding: 8px;
		border-top: 1px solid #333;
	}
	.total {
		font-size: 13px;
		color: #aaa;
		margin-bottom: 6px;
		font-weight: bold;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 11px;
		color: #bbb;
		padding: 1px 0;
	}
	.swatch {
		width: 12px;
		height: 12px;
		border: 1px solid #555;
		border-radius: 2px;
		flex-shrink: 0;
	}
	.name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.count {
		font-variant-numeric: tabular-nums;
		color: #888;
	}
</style>
