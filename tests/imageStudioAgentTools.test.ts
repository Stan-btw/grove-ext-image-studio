import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => []),
  convertFileSrc: vi.fn((path: string) => `asset://localhost${path}`),
}));

const generateMock = vi.fn();
const getStatusMock = vi.fn();
const loadStateMock = vi.fn(async () => null);
const saveStateMock = vi.fn(async () => undefined);

vi.stubGlobal('window', {
  grove: {
    getHome: async () => '/Users/test',
    readDir: async () => [],
    imageStudio: {
      generate: generateMock,
      getStatus: getStatusMock,
      loadState: loadStateMock,
      saveState: saveStateMock,
    },
  },
});

import type { GroveAgent } from '../../../types';
import {
  buildToolCatalogBlock,
  detectRelevantCategories,
  executeAiTool,
  searchTools,
  resolveEnabledTools,
} from '../../../lib/ai/tools/index';
import {
  getLastImageGeneration,
  resetLastImageGeneration,
  selectCheckpoint,
} from '../agent/imageStudio';
import type { ImageStudioEngineStatus, ImageStudioGenerationResult } from '../model/types';

function makeAgent(over: Partial<GroveAgent> = {}): GroveAgent {
  return {
    id: 'mambo',
    name: 'Mambo',
    icon: 'M',
    model: 'm',
    systemPrompt: '',
    creativity: 'medium',
    hasEmotions: false,
    agentType: 'assistant',
    enabledTools: ['image', 'system'],
    subAgents: [],
    createdAt: '',
    updatedAt: '',
    ...over,
  } as unknown as GroveAgent;
}

const SAMPLE_STATUS: ImageStudioEngineStatus = {
  comfyOnline: true,
  comfyUrl: 'http://127.0.0.1:8188',
  invokeOnline: false,
  invokeUrl: 'http://127.0.0.1:9090',
  spectrumAvailable: true,
  checkpoints: [
    {
      id: 'c1',
      name: 'MOSS Image SFT',
      filename: 'moss_image_sft_int8_convrot.safetensors',
      path: '/models/moss_image_sft_int8_convrot.safetensors',
      kind: 'checkpoint',
      family: 'moss',
      sizeBytes: 1000,
    },
    {
      id: 'c2',
      name: 'SDXL Turbo',
      filename: 'sdxl_turbo_fp16.safetensors',
      path: '/models/sdxl_turbo_fp16.safetensors',
      kind: 'checkpoint',
      family: 'sdxl',
      sizeBytes: 500,
    },
    {
      id: 'c3',
      name: 'SD 1.5',
      filename: 'v1-5-pruned-emaonly-fp16.safetensors',
      path: '/models/v1-5-pruned-emaonly-fp16.safetensors',
      kind: 'checkpoint',
      family: 'sd15',
      sizeBytes: 300,
    },
  ],
  loras: [
    {
      id: 'l1',
      name: 'MOSS 4-step',
      filename: 'moss_image_sft_4step_v2.0.safetensors',
      path: '/models/moss_image_sft_4step_v2.0.safetensors',
      kind: 'lora',
      family: 'moss',
      sizeBytes: 100,
    },
    {
      id: 'l2',
      name: 'SD15 LCM',
      filename: 'lcm-lora-sdv1-5.safetensors',
      path: '/models/lcm-lora-sdv1-5.safetensors',
      kind: 'lora',
      family: 'sd15',
      sizeBytes: 50,
    },
  ],
};

function makeResult(over: Partial<ImageStudioGenerationResult> = {}): ImageStudioGenerationResult {
  return {
    id: 'gen-1',
    filePath: '/Users/test/.grove/image-studio/outputs/gen-1.png',
    dataUrl: 'data:image/png;base64,AAA=',
    width: 592,
    height: 592,
    seed: 987654,
    runnerUsed: 'comfyui-local',
    durationMs: 11200,
    comfyWorkflow: {},
    note: null,
    ...over,
  };
}

const baseCtx = {
  settings: {} as never,
  agent: makeAgent(),
  customTools: [],
  delegationDepth: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  resetLastImageGeneration();
  getStatusMock.mockResolvedValue(SAMPLE_STATUS);
  generateMock.mockResolvedValue(makeResult());
});

describe('Image Studio agent tools', () => {
  it('defaults image_generate to a fast 0.35 Mpx 4-step draft and returns seed + inline markdown', async () => {
    const out = await executeAiTool(
      'image_generate',
      { prompt: 'a cozy cyberpunk ramen shop in the rain' },
      baseCtx
    );

    expect(generateMock).toHaveBeenCalledTimes(1);
    const req = generateMock.mock.calls[0][0];
    expect(req.width).toBe(592);
    expect(req.height).toBe(592);
    expect(req.steps).toBe(4);
    expect(req.cfg).toBe(1.0);
    expect(req.generationProfile).toBe('turbo-4step');
    expect(req.checkpoint).toBe('moss_image_sft_int8_convrot.safetensors');
    expect(req.loras).toEqual([{ name: 'moss_image_sft_4step_v2.0.safetensors', strength: 1.0 }]);

    expect(out).toContain('![a cozy cyberpunk ramen shop in the rain](/Users/test/.grove/image-studio/outputs/gen-1.png)');
    expect(out).toContain('`987654`');
    expect(getLastImageGeneration()?.seed).toBe(987654);
  });

  it('prefers lightweight SDXL-Turbo / SD 1.5 checkpoint when fast_checkpoint is true', async () => {
    await executeAiTool(
      'image_generate',
      { prompt: 'minimalist mountain sunrise', fast_checkpoint: true, aspect_ratio: '16:9' },
      baseCtx
    );

    const req = generateMock.mock.calls[0][0];
    expect(req.checkpoint).toBe('sdxl_turbo_fp16.safetensors');
    expect(req.width).toBe(784);
    expect(req.height).toBe(448);
  });

  it('selectCheckpoint falls back cleanly across families and partial matches', () => {
    expect(selectCheckpoint('sd15', false, SAMPLE_STATUS.checkpoints)).toBe(
      'v1-5-pruned-emaonly-fp16.safetensors'
    );
    expect(selectCheckpoint(undefined, true, SAMPLE_STATUS.checkpoints)).toBe(
      'sdxl_turbo_fp16.safetensors'
    );
    expect(selectCheckpoint(undefined, false, SAMPLE_STATUS.checkpoints)).toBe(
      'moss_image_sft_int8_convrot.safetensors'
    );
  });

  it('upscales the last draft via Hires Pass (1.5x / 2x) reusing prompt and seed automatically', async () => {
    await executeAiTool('image_generate', { prompt: 'retro cassette player', aspect_ratio: '4:5' }, baseCtx);
    generateMock.mockClear();
    generateMock.mockResolvedValueOnce(makeResult({ id: 'gen-2', width: 1056, height: 1328, seed: 987654 }));

    const out = await executeAiTool('image_upscale', { mode: 'hires', scale: 2 }, baseCtx);

    expect(generateMock).toHaveBeenCalledTimes(1);
    const req = generateMock.mock.calls[0][0];
    expect(req.prompt).toBe('retro cassette player');
    expect(req.seed).toBe(987654);
    expect(req.hires).toEqual({
      enabled: true,
      scale: 2,
      steps: 8,
      denoise: 0.15,
      upscaleMethod: 'lanczos',
    });
    expect(out).toContain('Hires Pass 2×');
  });

  it('regenerates in HD (1.7 Mpx) reusing the same seed and upgrading profile', async () => {
    await executeAiTool('image_generate', { prompt: 'brutalist concrete villa', aspect_ratio: '4:5' }, baseCtx);
    generateMock.mockClear();
    generateMock.mockResolvedValueOnce(makeResult({ id: 'gen-3', width: 1152, height: 1440, seed: 987654 }));

    const out = await executeAiTool(
      'image_upscale',
      { mode: 'hd', megapixels: 1.66, profile: 'turbo-8step-dmd' },
      baseCtx
    );

    expect(generateMock).toHaveBeenCalledTimes(1);
    const req = generateMock.mock.calls[0][0];
    expect(req.prompt).toBe('brutalist concrete villa');
    expect(req.seed).toBe(987654);
    expect(req.width).toBe(1152);
    expect(req.height).toBe(1440);
    expect(req.steps).toBe(8);
    expect(req.sampler).toBe('er_sde');
    expect(req.useSpectrum).toBe(true);
    expect(req.hires).toBeUndefined();
    expect(out).toContain('1152×1440');
  });

  it('supports aliases like generate_image and upscale_image', async () => {
    await executeAiTool('generate_image', { prompt: 'watercolor fox' }, baseCtx);
    expect(generateMock).toHaveBeenCalledTimes(1);

    await executeAiTool('upscale_image', { scale: 1.5 }, baseCtx);
    expect(generateMock).toHaveBeenCalledTimes(2);
    expect(generateMock.mock.calls[1][0].hires?.enabled).toBe(true);
  });

  it('reports ComfyUI status and installed checkpoints via image_studio_status', async () => {
    const out = await executeAiTool('image_studio_status', {}, baseCtx);
    expect(out).toContain('ComfyUI: online');
    expect(out).toContain('moss_image_sft_int8_convrot.safetensors [moss]');
    expect(out).toContain('sdxl_turbo_fp16.safetensors [sdxl]');
  });

  it('detects French & English image intents and exposes tools to companion agents too', async () => {
    expect(detectRelevantCategories('Génère une image de chat cyberpunk en 4:5')?.has('image')).toBe(true);
    expect(detectRelevantCategories("Upscale l'image en 1,7 Mpx avec la même seed")?.has('image')).toBe(true);

    const defs = resolveEnabledTools(makeAgent());
    const found = searchTools(defs, 'dessine un portrait');
    expect(found.some((d) => d.name === 'image_generate')).toBe(true);

    const companion = makeAgent({ agentType: 'personal', hasEmotions: true, enabledTools: ['system'] });
    const block = await buildToolCatalogBlock(companion, [], {
      userQuery: 'Peux-tu me générer une illustration cyberpunk ?',
    });
    expect(block).toContain('image_generate');
    expect(block).toContain('image_upscale');
  });
});
