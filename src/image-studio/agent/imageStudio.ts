/**
 * AI agent tools for Grove Image Studio (`image_generate`, `image_upscale`,
 * `image_studio_status`).
 *
 * Designed around a two-step chat workflow:
 * 1. **Draft-first** (`image_generate`): defaults to 0.35 Mpx + 4-step turbo
 *    (or a lightweight SD 1.5 / SDXL-Turbo checkpoint when `fast_checkpoint`
 *    is requested) and always returns the `seed` + local `filePath`.
 * 2. **Upscale / HD on demand** (`image_upscale`): reuses the last (or
 *    explicit) `seed` and `prompt` either via pixel-space Hires Pass
 *    (1.5× / 2×) or by regenerating at 1 Mpx / 1.7 Mpx.
 */
import type { ToolDef } from '../../types';
import { argString } from '../../types';
import {
  DEFAULT_CHECKPOINT,
  DEFAULT_HIRES_CONFIG,
  DEFAULT_LCM_LORA,
  getGenerationProfilePreset,
  inferCheckpointFamily,
  isLoraCompatibleWithFamily,
} from '../model/generationProfiles';
import {
  ASPECT_RATIO_PRESETS,
  formatMegapixels,
  resolutionFor,
  roundToMultiple16,
} from '../model/resolutionPresets';
import type {
  GenerationProfile,
  HiresPassConfig,
  ImageStudioEngineStatus,
  ImageStudioGenerateRequest,
  ImageStudioGenerationResult,
  ImageStudioHistoryItem,
  ImageStudioRunnerKind,
  LocalModelEntry,
  LoraEntry,
} from '../model/types';

export interface LastImageGenerationRecord {
  id: string;
  filePath: string;
  prompt: string;
  negativePrompt: string;
  checkpoint: string;
  aspectRatio: string;
  width: number;
  height: number;
  seed: number;
  profile: GenerationProfile;
  steps: number;
  cfg: number;
  sampler: string;
  scheduler: string;
  loras: LoraEntry[];
  createdAt: number;
}

let lastGeneration: LastImageGenerationRecord | null = null;

export function getLastImageGeneration(): LastImageGenerationRecord | null {
  return lastGeneration;
}

export function resetLastImageGeneration(): void {
  lastGeneration = null;
}

const DEFAULT_DRAFT_MEGAPIXELS = 0.35;
const DEFAULT_HD_MEGAPIXELS = 1.05;
const DEFAULT_NEGATIVE_PROMPT = 'blurry, low quality, watermark, text artifacts, deformed';

function parseFiniteNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const normalized = raw.trim().replace(',', '.');
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function parseBoolean(raw: unknown): boolean | undefined {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    if (lower === 'true' || lower === '1' || lower === 'yes' || lower === 'oui') return true;
    if (lower === 'false' || lower === '0' || lower === 'no' || lower === 'non') return false;
  }
  return undefined;
}

/** Parses an aspect ratio label like `"4:5"`, `"16:9"`, `"portrait"`, `"landscape"`, `"square"`. */
export function parseAspectRatio(raw?: string): { label: string; ratio: number } {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed || trimmed === 'square' || trimmed === 'carre' || trimmed === 'carré') {
    return { label: '1:1', ratio: 1 };
  }
  if (trimmed === 'portrait' || trimmed === 'vertical') {
    return { label: '2:3', ratio: 2 / 3 };
  }
  if (trimmed === 'landscape' || trimmed === 'paysage' || trimmed === 'horizontal' || trimmed === 'wide') {
    return { label: '16:9', ratio: 16 / 9 };
  }
  const preset = ASPECT_RATIO_PRESETS.find((p) => p.label === trimmed);
  if (preset) return preset;

  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)$/);
  if (match) {
    const w = Number(match[1]);
    const h = Number(match[2]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { label: `${match[1]}:${match[2]}`, ratio: w / h };
    }
  }
  return { label: '1:1', ratio: 1 };
}

/** Maps friendly aliases (`draft`, `fast`, `balanced`, `dmd`, `hd`, `quality`) to a profile. */
export function normalizeProfile(raw?: string): Exclude<GenerationProfile, 'custom'> {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'quality' || lower === 'qualite' || lower === 'qualité' || lower === 'high' || lower === '25step' || lower === '25-step') {
    return 'quality';
  }
  if (
    lower === 'turbo-8step-dmd' ||
    lower === '8step' ||
    lower === '8-step' ||
    lower === 'dmd' ||
    lower === 'balanced' ||
    lower === 'equilibre' ||
    lower === 'équilibré'
  ) {
    return 'turbo-8step-dmd';
  }
  return 'turbo-4step';
}

/** Picks a checkpoint from installed local models with optional lightweight preference. */
export function selectCheckpoint(
  requested: string | undefined,
  fastCheckpoint: boolean,
  checkpoints: LocalModelEntry[]
): string {
  const trimmed = requested?.trim();
  if (trimmed) {
    const exact = checkpoints.find(
      (c) =>
        c.filename.toLowerCase() === trimmed.toLowerCase() ||
        c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) return exact.filename;
    const partial = checkpoints.find(
      (c) =>
        c.filename.toLowerCase().includes(trimmed.toLowerCase()) ||
        c.name.toLowerCase().includes(trimmed.toLowerCase()) ||
        c.family.toLowerCase() === trimmed.toLowerCase()
    );
    if (partial) return partial.filename;
    return trimmed;
  }

  if (fastCheckpoint && checkpoints.length > 0) {
    const turboOrLcm = checkpoints.find((c) => {
      const lower = c.filename.toLowerCase();
      return (
        (c.family === 'sdxl' || c.family === 'sd15') &&
        (lower.includes('turbo') || lower.includes('lcm') || lower.includes('lightning'))
      );
    });
    if (turboOrLcm) return turboOrLcm.filename;
    const sd15 = checkpoints.find((c) => c.family === 'sd15');
    if (sd15) return sd15.filename;
    const sdxl = checkpoints.find((c) => c.family === 'sdxl');
    if (sdxl) return sdxl.filename;
  }

  const defaultMatch = checkpoints.find((c) => c.filename === DEFAULT_CHECKPOINT);
  if (defaultMatch) return defaultMatch.filename;
  const mossMatch = checkpoints.find((c) => c.family === 'moss');
  if (mossMatch) return mossMatch.filename;
  return checkpoints[0]?.filename ?? DEFAULT_CHECKPOINT;
}

function resolveDefaultLoras(
  checkpoint: string,
  profile: Exclude<GenerationProfile, 'custom'>,
  requestedLora: string | undefined,
  requestedStrength: number | undefined,
  status: ImageStudioEngineStatus | null
): LoraEntry[] {
  const checkpoints = status?.checkpoints ?? [];
  const loras = status?.loras ?? [];
  const family = inferCheckpointFamily(checkpoint, checkpoints);

  if (requestedLora) {
    const lower = requestedLora.toLowerCase();
    if (lower === 'none') return [];
    const matched = loras.find(
      (l) => l.filename.toLowerCase() === lower || l.filename.toLowerCase().includes(lower)
    );
    return [{ name: matched?.filename ?? requestedLora, strength: requestedStrength ?? 0.85 }];
  }

  if (profile === 'turbo-4step') {
    if (family === 'moss') {
      const hasDefault = loras.some((l) => l.filename === DEFAULT_LCM_LORA);
      if (hasDefault || loras.length === 0) {
        return [{ name: DEFAULT_LCM_LORA, strength: 1.0 }];
      }
      const mossTurbo = loras.find(
        (l) => isLoraCompatibleWithFamily(l, 'moss') && l.filename.toLowerCase().includes('4step')
      );
      if (mossTurbo) return [{ name: mossTurbo.filename, strength: 1.0 }];
    } else if (family === 'sd15' || family === 'sdxl') {
      const lcm = loras.find(
        (l) =>
          isLoraCompatibleWithFamily(l, family) &&
          (l.filename.toLowerCase().includes('lcm') || l.filename.toLowerCase().includes('turbo'))
      );
      if (lcm) return [{ name: lcm.filename, strength: 0.85 }];
    }
  }

  return [];
}

function buildHiresConfig(args: Record<string, unknown>, forceEnabled = false): HiresPassConfig | undefined {
  const scaleRaw = parseFiniteNumber(args.hires_scale ?? args.scale);
  const enabledFlag = parseBoolean(args.hires) ?? (scaleRaw !== undefined || forceEnabled);
  if (!enabledFlag) return undefined;

  const scale = Math.max(1.1, Math.min(2.0, scaleRaw ?? DEFAULT_HIRES_CONFIG.scale));
  const steps = Math.max(1, Math.min(30, Math.round(parseFiniteNumber(args.hires_steps) ?? DEFAULT_HIRES_CONFIG.steps)));
  const denoise = Math.max(0.05, Math.min(0.85, parseFiniteNumber(args.hires_denoise) ?? DEFAULT_HIRES_CONFIG.denoise));
  const rawMethod = argString(args, 'upscale_method', 'hires_upscale_method');
  const upscaleMethod = (
    ['lanczos', 'bicubic', 'bilinear', 'nearest-exact', 'area'].includes(rawMethod)
      ? rawMethod
      : DEFAULT_HIRES_CONFIG.upscaleMethod
  ) as HiresPassConfig['upscaleMethod'];

  return { enabled: true, scale, steps, denoise, upscaleMethod };
}

async function appendToStudioHistory(
  result: ImageStudioGenerationResult,
  req: ImageStudioGenerateRequest
): Promise<void> {
  const api = window.grove?.imageStudio;
  if (!api?.loadState || !api?.saveState) return;
  try {
    const raw = (await api.loadState()) as Record<string, unknown> | null;
    const state = raw && typeof raw === 'object' ? { ...raw } : {};
    const prevHistory = Array.isArray(state.history) ? (state.history as ImageStudioHistoryItem[]) : [];
    const entry: ImageStudioHistoryItem = {
      ...result,
      createdAt: Date.now(),
      prompt: req.prompt,
      negativePrompt: req.negativePrompt,
      checkpoint: req.checkpoint ?? DEFAULT_CHECKPOINT,
      lora: req.loras?.[0]?.name ?? req.lora,
      steps: req.steps,
      cfg: req.cfg,
    };
    state.history = [entry, ...prevHistory].slice(0, 30);
    await api.saveState(state);
  } catch {
    // Non-blocking: agent generation still succeeds even if state persistence fails.
  }
}

function formatGenerationOutput(
  result: ImageStudioGenerationResult,
  meta: {
    prompt: string;
    checkpoint: string;
    profile: GenerationProfile;
    steps: number;
    hires?: HiresPassConfig;
  }
): string {
  const durationSec = (result.durationMs / 1000).toFixed(1);
  const mpx = formatMegapixels(result.width, result.height);
  const alt = meta.prompt.replace(/[[\]()]/g, '').slice(0, 80).trim() || 'Generated image';
  const lines = [
    `![${alt}](${result.filePath})`,
    '',
    `- **File**: \`${result.filePath}\``,
    `- **Resolution**: ${result.width}×${result.height} (${mpx})`,
    `- **Seed**: \`${result.seed}\``,
    `- **Model**: \`${meta.checkpoint}\` · profile \`${meta.profile}\` (${meta.steps} steps)${meta.hires?.enabled ? ` · Hires Pass ${meta.hires.scale}×` : ''}`,
    `- **Runner**: ${result.runnerUsed} (${durationSec}s)`,
  ];
  if (result.note) {
    lines.push(`- **Note**: ${result.note}`);
  }
  lines.push(
    '',
    `Include \`![${alt}](${result.filePath})\` in your reply so the user sees the image inline, and mention seed \`${result.seed}\` so they can request a Hires Pass (1.5× / 2×) or HD regeneration (1 Mpx / 1.7 Mpx).`
  );
  return lines.join('\n');
}

async function runGeneration(
  request: ImageStudioGenerateRequest,
  aspectRatioLabel: string,
  profile: GenerationProfile
): Promise<string> {
  const api = window.grove?.imageStudio;
  if (!api?.generate) {
    return 'Error: Image Studio bridge is not available in this window.';
  }

  let result: ImageStudioGenerationResult;
  try {
    result = await api.generate(request);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Error generating image: ${msg}`;
  }

  lastGeneration = {
    id: result.id,
    filePath: result.filePath,
    prompt: request.prompt,
    negativePrompt: request.negativePrompt,
    checkpoint: request.checkpoint ?? DEFAULT_CHECKPOINT,
    aspectRatio: aspectRatioLabel,
    width: request.width,
    height: request.height,
    seed: result.seed,
    profile,
    steps: request.steps,
    cfg: request.cfg,
    sampler: request.sampler,
    scheduler: request.scheduler,
    loras: request.loras ?? [],
    createdAt: Date.now(),
  };

  void appendToStudioHistory(result, request);

  return formatGenerationOutput(result, {
    prompt: request.prompt,
    checkpoint: request.checkpoint ?? DEFAULT_CHECKPOINT,
    profile,
    steps: request.steps,
    hires: request.hires,
  });
}

async function executeStatus(): Promise<string> {
  const api = window.grove?.imageStudio;
  if (!api?.getStatus) {
    return 'Error: Image Studio bridge is not available in this window.';
  }
  const status = await api.getStatus();
  if (!status) {
    return 'Error: Could not read Image Studio status.';
  }

  const lines = [
    '## Image Studio Status',
    `- ComfyUI: ${status.comfyOnline ? `online (${status.comfyUrl})` : 'offline (auto-starts on generate)'}`,
    `- Spectrum MOSS acceleration: ${status.spectrumAvailable ? 'available' : 'not detected'}`,
    `- Apple Silicon Metal kernels: ${status.appleSiliconOptimized ? 'installed (ComfyUI-AppleSilicon-Optimized)' : 'not detected'}`,
  ];

  if (status.checkpoints.length > 0) {
    lines.push(
      `- Checkpoints (${status.checkpoints.length}): ${status.checkpoints
        .map((c) => `${c.filename} [${c.family}]`)
        .join(', ')}`
    );
  } else {
    lines.push('- Checkpoints: none detected locally (procedural fallback only)');
  }

  if (status.loras.length > 0) {
    lines.push(
      `- LoRAs (${status.loras.length}): ${status.loras
        .slice(0, 12)
        .map((l) => `${l.filename} [${l.family}]`)
        .join(', ')}`
    );
  }

  if (lastGeneration) {
    lines.push(
      `- Last generated image: \`${lastGeneration.filePath}\` (${lastGeneration.width}×${lastGeneration.height}, seed \`${lastGeneration.seed}\`, model \`${lastGeneration.checkpoint}\`, prompt: "${lastGeneration.prompt.slice(0, 80)}")`
    );
  }

  return lines.join('\n');
}

async function executeGenerate(args: Record<string, unknown>): Promise<string> {
  const prompt = argString(args, 'prompt', 'description', 'text');
  if (!prompt) {
    return 'Error: image_generate requires a "prompt" argument describing the image to create.';
  }

  const status = (await window.grove?.imageStudio?.getStatus?.().catch(() => null)) ?? null;
  const profile = normalizeProfile(argString(args, 'profile', 'quality', 'mode'));
  const preset = getGenerationProfilePreset(profile);
  const fastCheckpoint = parseBoolean(args.fast_checkpoint ?? args.fast) ?? false;
  const checkpoint = selectCheckpoint(
    argString(args, 'checkpoint', 'model') || undefined,
    fastCheckpoint,
    status?.checkpoints ?? []
  );

  const aspect = parseAspectRatio(argString(args, 'aspect_ratio', 'ratio'));
  const requestedMpx = parseFiniteNumber(args.megapixels ?? args.mpx);
  const megapixels = Math.max(0.2, Math.min(1.7, requestedMpx ?? DEFAULT_DRAFT_MEGAPIXELS));
  const computed = resolutionFor(aspect.ratio, megapixels);

  const explicitW = parseFiniteNumber(args.width);
  const explicitH = parseFiniteNumber(args.height);
  const width = explicitW !== undefined ? roundToMultiple16(explicitW) : computed.width;
  const height = explicitH !== undefined ? roundToMultiple16(explicitH) : computed.height;

  const steps = Math.max(1, Math.min(50, Math.round(parseFiniteNumber(args.steps) ?? preset.steps)));
  const cfg = Math.max(0.5, Math.min(15, parseFiniteNumber(args.cfg) ?? preset.cfg));
  const sampler = argString(args, 'sampler') || preset.sampler;
  const scheduler = argString(args, 'scheduler') || preset.scheduler;
  const seedRaw = parseFiniteNumber(args.seed);
  const seed = seedRaw !== undefined && seedRaw >= 0 ? Math.floor(seedRaw) : undefined;
  const negativePrompt = argString(args, 'negative_prompt', 'negative') || DEFAULT_NEGATIVE_PROMPT;
  const inputImage = argString(args, 'input_image', 'image') || undefined;
  const denoise = Math.max(0.05, Math.min(1.0, parseFiniteNumber(args.denoise) ?? 0.75));
  const hires = buildHiresConfig(args, false);

  const loras = resolveDefaultLoras(
    checkpoint,
    profile,
    argString(args, 'lora') || undefined,
    parseFiniteNumber(args.lora_strength),
    status
  );

  const family = inferCheckpointFamily(checkpoint, status?.checkpoints ?? []);
  const useSpectrum =
    parseBoolean(args.use_spectrum) ??
    Boolean(status?.spectrumAvailable && family === 'moss' && steps >= 8);

  const rawRunner = argString(args, 'runner').toLowerCase();
  const runner: ImageStudioRunnerKind =
    rawRunner === 'comfy' || rawRunner === 'procedural' ? rawRunner : 'auto';

  const request: ImageStudioGenerateRequest = {
    prompt,
    negativePrompt,
    checkpoint,
    lora: loras[0]?.name,
    loraStrength: loras[0]?.strength ?? 1.0,
    loras,
    width,
    height,
    steps,
    cfg,
    seed,
    sampler,
    scheduler,
    denoise,
    generationProfile: profile,
    hires,
    useSpectrum,
    inputImage,
    runner,
  };

  return runGeneration(request, aspect.label, profile);
}

async function executeUpscale(args: Record<string, unknown>): Promise<string> {
  const prev = lastGeneration;
  const prompt = argString(args, 'prompt', 'description') || prev?.prompt || '';
  if (!prompt) {
    return 'Error: no previous image in this session and no "prompt" provided. Generate a draft with image_generate first or pass prompt + seed.';
  }

  const seedRaw = parseFiniteNumber(args.seed);
  const seed = seedRaw !== undefined && seedRaw >= 0 ? Math.floor(seedRaw) : prev?.seed;
  if (seed === undefined) {
    return 'Error: image_upscale requires a "seed" (either from the previous image_generate call or passed explicitly).';
  }

  const rawMode = argString(args, 'mode', 'method').toLowerCase();
  const isHdRegen =
    rawMode === 'hd' ||
    rawMode === 'regenerate' ||
    rawMode === 'regen' ||
    (rawMode === '' && args.megapixels !== undefined && args.scale === undefined && args.hires_scale === undefined);

  const status = (await window.grove?.imageStudio?.getStatus?.().catch(() => null)) ?? null;
  const checkpoint = selectCheckpoint(
    argString(args, 'checkpoint', 'model') || prev?.checkpoint,
    false,
    status?.checkpoints ?? []
  );
  const aspect = parseAspectRatio(argString(args, 'aspect_ratio', 'ratio') || prev?.aspectRatio);
  const negativePrompt =
    argString(args, 'negative_prompt', 'negative') || prev?.negativePrompt || DEFAULT_NEGATIVE_PROMPT;

  const requestedProfile = argString(args, 'profile', 'quality');
  const profile: Exclude<GenerationProfile, 'custom'> = requestedProfile
    ? normalizeProfile(requestedProfile)
    : prev?.profile && prev.profile !== 'custom'
      ? prev.profile
      : 'turbo-4step';
  const preset = getGenerationProfilePreset(profile);

  const steps = Math.max(1, Math.min(50, Math.round(parseFiniteNumber(args.steps) ?? preset.steps)));
  const cfg = Math.max(0.5, Math.min(15, parseFiniteNumber(args.cfg) ?? preset.cfg));
  const sampler = argString(args, 'sampler') || preset.sampler;
  const scheduler = argString(args, 'scheduler') || preset.scheduler;

  const loras = resolveDefaultLoras(
    checkpoint,
    profile,
    argString(args, 'lora') || undefined,
    parseFiniteNumber(args.lora_strength),
    status
  );

  let width: number;
  let height: number;
  let hires: HiresPassConfig | undefined;

  if (isHdRegen) {
    const mpxRaw = parseFiniteNumber(args.megapixels ?? args.mpx);
    const megapixels = Math.max(0.7, Math.min(1.7, mpxRaw ?? DEFAULT_HD_MEGAPIXELS));
    const res = resolutionFor(aspect.ratio, megapixels);
    width = res.width;
    height = res.height;
    hires = buildHiresConfig(args, false);
  } else {
    // Hires Pass mode: keep base canvas size (or compute 0.7 Mpx if no previous size) and upscale 1.5x / 2x
    const base = prev
      ? { width: prev.width, height: prev.height }
      : resolutionFor(aspect.ratio, DEFAULT_DRAFT_MEGAPIXELS);
    width = base.width;
    height = base.height;
    hires = buildHiresConfig(args, true);
  }

  const family = inferCheckpointFamily(checkpoint, status?.checkpoints ?? []);
  const useSpectrum =
    parseBoolean(args.use_spectrum) ??
    Boolean(status?.spectrumAvailable && family === 'moss' && steps >= 8);

  const request: ImageStudioGenerateRequest = {
    prompt,
    negativePrompt,
    checkpoint,
    lora: loras[0]?.name,
    loraStrength: loras[0]?.strength ?? 1.0,
    loras,
    width,
    height,
    steps,
    cfg,
    seed,
    sampler,
    scheduler,
    denoise: Math.max(0.05, Math.min(1.0, parseFiniteNumber(args.denoise) ?? 0.75)),
    generationProfile: profile,
    hires,
    useSpectrum,
    inputImage: argString(args, 'input_image', 'image') || undefined,
    runner: 'auto',
  };

  return runGeneration(request, aspect.label, profile);
}

export const imageStudioTools: ToolDef[] = [
  {
    name: 'image_studio_status',
    category: 'image',
    promptLine:
      'image_studio_status {} — check Image Studio / ComfyUI status, list installed local checkpoints (MOSS-Image, SD 1.5, SDXL) and LoRAs, and show the last generated image + seed.',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: true,
    },
    execute: async () => executeStatus(),
  },
  {
    name: 'image_generate',
    category: 'image',
    promptLine:
      'image_generate {"prompt": "...", "aspect_ratio": "1:1|4:5|3:4|2:3|3:2|16:9", "megapixels": 0.35, "profile": "turbo-4step|turbo-8step-dmd|quality", "fast_checkpoint": false, "seed": 12345} — generate an image in Image Studio. Defaults to a fast 0.35 Mpx 4-step draft and returns the file path + seed for later upscale/HD.',
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Detailed visual prompt (English gives best diffusion results).',
        },
        negative_prompt: {
          type: 'string',
          description: 'Optional things to avoid in the image.',
        },
        aspect_ratio: {
          type: 'string',
          enum: ['1:1', '4:5', '3:4', '2:3', '3:2', '16:9'],
          description: 'Canvas aspect ratio (default "1:1").',
        },
        megapixels: {
          type: 'number',
          description: 'Target resolution in megapixels: 0.35 (fast draft, default), 0.7, 1.05 (1 Mpx), or 1.66 (1.7 Mpx).',
        },
        profile: {
          type: 'string',
          enum: ['turbo-4step', 'turbo-8step-dmd', 'quality'],
          description: 'Speed/quality profile (default "turbo-4step").',
        },
        checkpoint: {
          type: 'string',
          description: 'Optional local checkpoint filename or family (e.g. "moss", "sd15", "sdxl").',
        },
        fast_checkpoint: {
          type: 'boolean',
          description: 'When true and no checkpoint is specified, prefer a lightweight SD 1.5 / SDXL-Turbo checkpoint if installed.',
        },
        lora: {
          type: 'string',
          description: 'Optional LoRA filename (or "none" to disable auto LoRA).',
        },
        seed: {
          type: 'integer',
          description: 'Optional seed to reproduce or refine a previous composition.',
        },
        hires_scale: {
          type: 'number',
          description: 'Optional Hires Pass upscale factor (1.5 or 2.0).',
        },
        input_image: {
          type: 'string',
          description: 'Optional local image path for Img2Img variations.',
        },
        denoise: {
          type: 'number',
          description: 'Img2Img denoise strength (0.05–1.0, default 0.75).',
        },
      },
      required: ['prompt'],
      additionalProperties: true,
    },
    execute: async (args) => executeGenerate(args),
  },
  {
    name: 'image_upscale',
    category: 'image',
    promptLine:
      'image_upscale {"mode": "hires|hd", "scale": 1.5, "megapixels": 1.05, "seed": 12345, "profile": "turbo-4step|turbo-8step-dmd|quality"} — upscale the last generated image via Hires Pass (1.5x / 2x) or regenerate it in HD (1 Mpx / 1.7 Mpx) reusing the same seed.',
    parameters: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['hires', 'hd'],
          description: '"hires" runs a pixel-space Hires Pass (1.5x / 2x); "hd" regenerates at 1.05 or 1.66 Mpx with the same seed.',
        },
        scale: {
          type: 'number',
          description: 'Hires Pass scale factor for mode="hires" (1.5 default, up to 2.0).',
        },
        megapixels: {
          type: 'number',
          description: 'Target megapixels for mode="hd" (1.05 for 1 Mpx default, or 1.66 for 1.7 Mpx).',
        },
        profile: {
          type: 'string',
          enum: ['turbo-4step', 'turbo-8step-dmd', 'quality'],
          description: 'Optional generation profile override (defaults to the previous image profile).',
        },
        seed: {
          type: 'integer',
          description: 'Seed to reuse (defaults to the last generated image seed).',
        },
        prompt: {
          type: 'string',
          description: 'Optional prompt override (defaults to the last generated image prompt).',
        },
        checkpoint: {
          type: 'string',
          description: 'Optional checkpoint override (e.g. switch from fast draft checkpoint to MOSS-Image for HD).',
        },
        hires_steps: {
          type: 'integer',
          description: 'Optional Hires Pass steps (default 8).',
        },
        hires_denoise: {
          type: 'number',
          description: 'Optional Hires Pass denoise (default 0.15).',
        },
      },
      additionalProperties: true,
    },
    execute: async (args) => executeUpscale(args),
  },
];
