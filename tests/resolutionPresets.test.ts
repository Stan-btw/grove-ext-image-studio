import { describe, expect, it } from 'vitest';
import {
  ASPECT_RATIO_PRESETS,
  COMMUNITY_RESOLUTION_PRESETS,
  MAX_IMAGE_DIMENSION,
  MEGAPIXEL_PRESETS,
  MIN_IMAGE_DIMENSION,
  findClosestAspectPreset,
  findClosestMegapixelPreset,
  formatMegapixels,
  megapixelsOf,
  resolutionFor,
  roundToMultiple16,
} from '../model/resolutionPresets';

describe('Image Studio — resolution presets', () => {
  it('produces the community MOSS-Image canvases', () => {
    expect(resolutionFor(4 / 5, 1.66)).toEqual({ width: 1152, height: 1440 });
    expect(resolutionFor(1, 1.05)).toEqual({ width: 1024, height: 1024 });
    expect(resolutionFor(2 / 3, 0.7)).toEqual({ width: 688, height: 1024 });
    expect(resolutionFor(2 / 3, 0.35)).toEqual({ width: 480, height: 720 });
  });

  it('keeps every preset inside the backend 2048 px ceiling', () => {
    for (const aspect of ASPECT_RATIO_PRESETS) {
      for (const megapixel of MEGAPIXEL_PRESETS) {
        const { width, height } = resolutionFor(aspect.ratio, megapixel.megapixels);
        expect(width).toBeGreaterThanOrEqual(MIN_IMAGE_DIMENSION);
        expect(height).toBeGreaterThanOrEqual(MIN_IMAGE_DIMENSION);
        expect(width).toBeLessThanOrEqual(MAX_IMAGE_DIMENSION);
        expect(height).toBeLessThanOrEqual(MAX_IMAGE_DIMENSION);
        expect(width % 16).toBe(0);
        expect(height % 16).toBe(0);
      }
    }
  });

  it('exposes the exact community canvases as fixed presets', () => {
    expect(COMMUNITY_RESOLUTION_PRESETS).toEqual([
      { label: '1024²', width: 1024, height: 1024 },
      { label: '896×1152', width: 896, height: 1152 },
      { label: '1152×1440', width: 1152, height: 1440 },
    ]);
    for (const preset of COMMUNITY_RESOLUTION_PRESETS) {
      expect(preset.width % 16).toBe(0);
      expect(preset.height % 16).toBe(0);
      expect(preset.width).toBeLessThanOrEqual(MAX_IMAGE_DIMENSION);
      expect(preset.height).toBeLessThanOrEqual(MAX_IMAGE_DIMENSION);
    }
  });

  it('rounds and clamps dimensions to the backend rules', () => {
    expect(roundToMultiple16(100)).toBe(MIN_IMAGE_DIMENSION);
    expect(roundToMultiple16(1000)).toBe(1008);
    expect(roundToMultiple16(3000)).toBe(MAX_IMAGE_DIMENSION);
  });

  it('detects the active aspect ratio and megapixel preset', () => {
    expect(findClosestAspectPreset(1152, 1440).label).toBe('4:5');
    expect(findClosestAspectPreset(1024, 1024).label).toBe('1:1');
    expect(findClosestMegapixelPreset(1152, 1440).megapixels).toBe(1.66);
    expect(findClosestMegapixelPreset(1024, 1024).megapixels).toBe(1.05);
  });

  it('formats the megapixel count with a French decimal separator', () => {
    expect(formatMegapixels(1152, 1440)).toBe('1,66 Mpx');
    expect(formatMegapixels(1024, 1024)).toBe('1,05 Mpx');
    expect(megapixelsOf(688, 1024)).toBeCloseTo(0.7045, 3);
  });
});
