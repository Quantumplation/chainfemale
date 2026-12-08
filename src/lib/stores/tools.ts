import { writable } from 'svelte/store';
import type { ToolMode, RenderMode, Density } from '$lib/types';
import { DEFAULT_RING_AR, setRingAspectRatio } from '$lib/canvas/ringGeometry';

export const toolMode = writable<ToolMode>('paint');
export const renderMode = writable<RenderMode>('rings');
export const density = writable<Density>(0);
export const rotated = writable<boolean>(false);
export const brushSize = writable<number>(1);
export const imageUploadOpen = writable<boolean>(false);

/** Ring aspect ratio: inner diameter / wire diameter. The geometry module reads the same value. */
export const ringAR = writable<number>(DEFAULT_RING_AR);
ringAR.subscribe(setRingAspectRatio);
