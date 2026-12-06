import type { GenerationProfile, HiresPassConfig, LocalModelEntry, LoraEntry } from './types';

export const DEFAULT_CHECKPOINT = 'moss_image_sft_int8_convrot.safetensors';
export const DEFAULT_LCM_LORA = 'moss_image_sft_4step_v2.0.safetensors';

export const DEFAULT_HIRES_CONFIG: HiresPassConfig = {
  enabled: false,
  scale: 1.5,
  steps: 8,
  denoise: 0.15,
  upscaleMethod: 'lanczos',
};

export interface GenerationProfilePreset {
  id: Exclude<GenerationProfile, 'custom'>;
  label: string;
  shortLabel: string;
  description: string;
  steps: number;
  cfg: number;
  sampler: string;
  scheduler: string;
  defaultLora?: string;
}

export const GENERATION_PROFILE_PRESETS: GenerationProfilePreset[] = [
  {
    id: 'turbo-4step',
    label: '4-Step Turbo',
    shortLabel: '4-step',
    description: 'Rapide · euler / simple · CFG 1.0',
    steps: 4,
    cfg: 1.0,
    sampler: 'euler',
    scheduler: 'simple',
    defaultLora: DEFAULT_LCM_LORA,
  },
  {
    id: 'turbo-8step-dmd',
    label: '8-Step DMD',
    shortLabel: '8-step DMD',
    description: 'Équilibré · er_sde / simple · CFG 1.0',
    steps: 8,
    cfg: 1.0,
    sampler: 'er_sde',
    scheduler: 'simple',
  },
  {
    id: 'quality',
    label: 'Qualité (25 steps)',
    shortLabel: 'Qualité',
    description: 'Détail max · er_sde / simple · CFG 2.5',
    steps: 25,
    cfg: 2.5,
    sampler: 'er_sde',
    scheduler: 'simple',
  },
];

export function getGenerationProfilePreset(
  id: Exclude<GenerationProfile, 'custom'>
): GenerationProfilePreset {
  return GENERATION_PROFILE_PRESETS.find((p) => p.id === id) ?? GENERATION_PROFILE_PRESETS[0];
}

/** Normalizes a multi-LoRA stack, falling back to legacy single `lora` + `loraStrength`. */
export function normalizeLoraStack(
  loras?: LoraEntry[],
  legacyLora?: string,
  legacyStrength = 1.0
): LoraEntry[] {
  if (loras && loras.length > 0) {
    return loras
      .filter((entry) => entry.name && entry.name !== 'none')
      .map((entry) => ({
        name: entry.name,
        strength: Number.isFinite(entry.strength) ? entry.strength : 1.0,
      }));
  }
  if (legacyLora && legacyLora !== 'none') {
    return [{ name: legacyLora, strength: legacyStrength }];
  }
  return [];
}

/** Returns true if a local LoRA entry is compatible with the selected checkpoint's family. */
export function isLoraCompatibleWithFamily(
  lora: LocalModelEntry,
  checkpointFamily: string
): boolean {
  if (checkpointFamily === 'moss' || checkpointFamily === 'zimage') {
    return lora.family === checkpointFamily || lora.family === 'other';
  }
  return lora.family !== 'moss' && lora.family !== 'flux' && lora.family !== 'zimage';
}

export function inferCheckpointFamily(
  checkpointFilename: string,
  checkpoints: LocalModelEntry[]
): string {
  const match = checkpoints.find((c) => c.filename === checkpointFilename);
  if (match) return match.family;
  const lower = checkpointFilename.toLowerCase();
  if (lower.includes('z-image') || lower.includes('z_image') || lower.includes('zimage')) {
    return 'zimage';
  }
  if (lower.includes('moss')) return 'moss';
  if (lower.includes('flux')) return 'flux';
  if (lower.includes('xl')) return 'sdxl';
  return 'sd15';
}
