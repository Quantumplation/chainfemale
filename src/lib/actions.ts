import { get } from 'svelte/store';
import { gridStore } from '$lib/stores/grid';
import { renderMode, density, rotated } from '$lib/stores/tools';
import { fitToContent } from '$lib/stores/viewport';
import { weavingState } from '$lib/stores/weaving';
import { getSpacing } from '$lib/canvas/ringGeometry';

/** Zoom and center the view so that the whole pattern is visible. */
export function fitView() {
	const container = document.querySelector('.canvas-container');
	if (!container) return;
	fitToContent(get(gridStore), get(renderMode), get(density), container.clientWidth, container.clientHeight, get(rotated));
}

function turnPattern(direction: 'cw' | 'ccw') {
	gridStore.rotateImage(direction, getSpacing(get(renderMode), get(density)));
}

/** Turn the pattern 90° clockwise. The rings keep their orientation. */
export function rotateImage() {
	if (get(weavingState).active) return;
	turnPattern('cw');
	fitView();
}

/**
 * Turn the rings 90°. The pattern keeps its orientation on the screen.
 * The rotated view turns rings and pattern counter-clockwise together,
 * so the pattern turns clockwise on the lattice to compensate (and back again).
 */
export function rotateOrientation() {
	if (get(weavingState).active) return;
	const toRotated = !get(rotated);
	turnPattern(toRotated ? 'cw' : 'ccw');
	rotated.set(toRotated);
	fitView();
}
