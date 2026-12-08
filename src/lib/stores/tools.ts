import { writable } from 'svelte/store';
import type { ToolMode, RenderMode, Density } from '$lib/types';

export const toolMode = writable<ToolMode>('paint');
export const renderMode = writable<RenderMode>('diagrammatic');
export const density = writable<Density>(0);
export const rotated = writable<boolean>(false);
export const brushSize = writable<number>(1);
export const imageUploadOpen = writable<boolean>(false);
