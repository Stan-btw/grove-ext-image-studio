/**
 * Resolution presets for MOSS-Image / ComfyUI.
 *
 * The model expects 1–2 megapixels natively (width and height in multiples of 16).
 * ComfyUI's ResolutionSelector exposes the same two knobs: an aspect ratio and a
 * megapixel target. Keep these values in sync with `round_multiple_16` in
 * `src-tauri/src/image_studio/comfy.rs`.
 */

export interface AspectRatioPreset {
  label: string;
  ratio: number;
}

export interface MegapixelPreset {
  label: string;
  megapixels: number;
}

/** 0.35 Mpx = fast Draft (e.g. 480×720 at 2:3); 1.05 Mpx at 1:1 gives 1024×1024. */
export const MEGAPIXEL_PRESETS: MegapixelPreset[] = [
  { label: '0,35 Mpx', megapixels: 0.35 },
  { label: '0,7 Mpx', megapixels: 0.7 },
  { label: '1 Mpx', megapixels: 1.05 },
  { label: '1,7 Mpx', megapixels: 1.66 },
];

/** 1.66 Mpx at 4:5 gives Dirty-MOSS's 1152×1440. */
export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  { label: '1:1', ratio: 1 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '3:4', ratio: 3 / 4 },
  { label: '2:3', ratio: 2 / 3 },
  { label: '3:2', ratio: 3 / 2 },
  { label: '16:9', ratio: 16 / 9 },
];

export interface FixedResolutionPreset {
  label: string;
  width: number;
  height: number;
}

/** Exact canvases used by the MOSS-Image community workflows. */
export const COMMUNITY_RESOLUTION_PRESETS: FixedResolutionPreset[] = [
  { label: '1024²', width: 1024, height: 1024 },
  { label: '896×1152', width: 896, height: 1152 },
  { label: '1152×1440', width: 1152, height: 1440 },
];

export const MIN_IMAGE_DIMENSION = 256;
export const MAX_IMAGE_DIMENSION = 2048;

export function roundToMultiple16(value: number): number {
  const rounded = Math.round(value / 16) * 16;
  return Math.max(MIN_IMAGE_DIMENSION, Math.min(MAX_IMAGE_DIMENSION, rounded));
}

export interface Resolution {
  width: number;
  height: number;
}

export function resolutionFor(ratio: number, megapixels: number): Resolution {
  const safeRatio = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  const safeMegapixels = Number.isFinite(megapixels) && megapixels > 0 ? megapixels : 1.05;
  const area = safeMegapixels * 1_000_000;
  const height = Math.sqrt(area / safeRatio);
  const width = height * safeRatio;
  return {
    width: roundToMultiple16(width),
    height: roundToMultiple16(height),
  };
}

export function megapixelsOf(width: number, height: number): number {
  return (width * height) / 1_000_000;
}

export function findClosestAspectPreset(width: number, height: number): AspectRatioPreset {
  const ratio = height > 0 ? width / height : 1;
  return ASPECT_RATIO_PRESETS.reduce((best, preset) => {
    const bestDistance = Math.abs(Math.log(best.ratio / ratio));
    const presetDistance = Math.abs(Math.log(preset.ratio / ratio));
    return presetDistance < bestDistance ? preset : best;
  }, ASPECT_RATIO_PRESETS[0]);
}

export function findClosestMegapixelPreset(width: number, height: number): MegapixelPreset {
  const megapixels = megapixelsOf(width, height);
  return MEGAPIXEL_PRESETS.reduce((best, preset) => {
    const bestDistance = Math.abs(best.megapixels - megapixels);
    const presetDistance = Math.abs(preset.megapixels - megapixels);
    return presetDistance < bestDistance ? preset : best;
  }, MEGAPIXEL_PRESETS[0]);
}

export function formatMegapixels(width: number, height: number): string {
  return `${megapixelsOf(width, height).toFixed(2).replace('.', ',')} Mpx`;
}
