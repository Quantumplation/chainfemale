import { writable } from 'svelte/store';

/** 21 anodized aluminum colors (from Sneath's reference). */
export const PRESET_COLORS: { name: string; hex: string }[] = [
	{ name: 'Pink', hex: '#e8a0bf' },
	{ name: 'Red', hex: '#cc3333' },
	{ name: 'Orange', hex: '#e87730' },
	{ name: 'Gold', hex: '#d4a530' },
	{ name: 'Yellow', hex: '#e8d44d' },
	{ name: 'Lime', hex: '#a0c850' },
	{ name: 'Green', hex: '#3a9e3a' },
	{ name: 'Seafoam', hex: '#56b89a' },
	{ name: 'Teal', hex: '#2a8c8c' },
	{ name: 'Turquoise', hex: '#40b5c4' },
	{ name: 'Sky Blue', hex: '#5dade2' },
	{ name: 'Blue', hex: '#2e6eba' },
	{ name: 'Royal Blue', hex: '#2b4da0' },
	{ name: 'Purple', hex: '#7d3c98' },
	{ name: 'Violet', hex: '#9b59b6' },
	{ name: 'Champagne', hex: '#d4c08a' },
	{ name: 'Bronze', hex: '#a07840' },
	{ name: 'Brown', hex: '#6e4b3a' },
	{ name: 'Black', hex: '#2c2c2c' },
	{ name: 'Silver', hex: '#c0c0c0' },
	{ name: 'Frost', hex: '#e8e8f0' }
];

export const activeColor = writable<string>(PRESET_COLORS[0].hex);

export const customColors = writable<string[]>([]);

/** All palette colors (presets + custom). */
export function getAllColors(custom: string[]): string[] {
	return [...PRESET_COLORS.map((c) => c.hex), ...custom];
}
