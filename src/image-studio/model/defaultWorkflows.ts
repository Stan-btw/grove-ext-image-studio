import { DEFAULT_CHECKPOINT, DEFAULT_HIRES_CONFIG, DEFAULT_LCM_LORA } from './generationProfiles';
import type { StudioFlowNode, StudioFormState, WorkflowTemplate } from './types';

export { DEFAULT_CHECKPOINT, DEFAULT_LCM_LORA };

export const INITIAL_STUDIO_FORM: StudioFormState = {
  prompt:
    'Cinematic night street photograph: a model in an exaggerated balloon-sleeve white wool coat walking toward camera under a huge illuminated theatre marquee, wet asphalt with long reflections, warm tungsten glow against cold blue night, 35mm film grain, low angle',
  negativePrompt: 'nsfw, worst quality, bad anatomy, watermark, jpeg artifact',
  checkpoint: DEFAULT_CHECKPOINT,
  lora: DEFAULT_LCM_LORA,
  loraStrength: 1.0,
  loras: [{ name: DEFAULT_LCM_LORA, strength: 1.0 }],
  width: 1024,
  height: 1024,
  steps: 4,
  cfg: 1.0,
  seed: 428104,
  lockSeed: false,
  sampler: 'euler',
  scheduler: 'simple',
  denoise: 0.75,
  generationProfile: 'turbo-4step',
  hires: { ...DEFAULT_HIRES_CONFIG },
  useSpectrum: false,
  lcmTurbo: true,
};

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'txt2img-lcm',
    name: 'Txt2Img · LCM Turbo (M1 Fast)',
    description: 'Pipeline 4 nœuds optimisé Apple Silicon (SD 1.5 fp16 + LCM LoRA en 6 étapes)',
    badge: '6 steps · Fast',
    nodes: [
      {
        id: 'node-prompt-1',
        type: 'creativeNode',
        position: { x: 40, y: 60 },
        data: {
          kind: 'prompt',
          label: 'Creative Prompt',
          prompt: INITIAL_STUDIO_FORM.prompt,
          negativePrompt: INITIAL_STUDIO_FORM.negativePrompt,
        },
      },
      {
        id: 'node-preset-1',
        type: 'creativeNode',
        position: { x: 40, y: 310 },
        data: {
          kind: 'preset',
          label: 'Model & LoRA Preset',
          checkpoint: DEFAULT_CHECKPOINT,
          lora: DEFAULT_LCM_LORA,
          loraStrength: 0.85,
          width: 512,
          height: 512,
          steps: 6,
          cfg: 1.8,
          sampler: 'lcm',
          scheduler: 'sgm_uniform',
        },
      },
      {
        id: 'node-gen-1',
        type: 'creativeNode',
        position: { x: 430, y: 140 },
        data: {
          kind: 'generator',
          label: 'Diffusion Generator',
          seed: 428104,
          lockSeed: false,
          denoise: 1.0,
          status: 'idle',
        },
      },
      {
        id: 'node-out-1',
        type: 'creativeNode',
        position: { x: 820, y: 140 },
        data: {
          kind: 'canva-output',
          label: 'Canva Library Output',
        },
      },
    ],
    edges: [
      {
        id: 'e-prompt-gen',
        source: 'node-prompt-1',
        sourceHandle: 'out-PROMPT',
        target: 'node-gen-1',
        targetHandle: 'in-PROMPT',
        animated: true,
      },
      {
        id: 'e-preset-gen',
        source: 'node-preset-1',
        sourceHandle: 'out-PRESET',
        target: 'node-gen-1',
        targetHandle: 'in-PRESET',
      },
      {
        id: 'e-gen-out',
        source: 'node-gen-1',
        sourceHandle: 'out-IMAGE',
        target: 'node-out-1',
        targetHandle: 'in-IMAGE',
        animated: true,
      },
    ],
  },
  {
    id: 'img2img-canva',
    name: 'Canva Reference → Img2Img',
    description: 'Transforme une image de ta bibliothèque Canva avec un nouveau style et prompt',
    badge: 'Img2Img',
    nodes: [
      {
        id: 'node-img-1',
        type: 'creativeNode',
        position: { x: 40, y: 30 },
        data: {
          kind: 'image-input',
          label: 'Canva Image Reference',
          imageTitle: 'Sélectionner depuis Canva…',
        },
      },
      {
        id: 'node-prompt-1',
        type: 'creativeNode',
        position: { x: 40, y: 240 },
        data: {
          kind: 'prompt',
          label: 'Style Transformation Prompt',
          prompt:
            'editorial dark monochrome photography, dramatic rim lighting, fine silver gelatin grain',
          negativePrompt: INITIAL_STUDIO_FORM.negativePrompt,
        },
      },
      {
        id: 'node-preset-1',
        type: 'creativeNode',
        position: { x: 40, y: 470 },
        data: {
          kind: 'preset',
          label: 'Model & LoRA Preset',
          checkpoint: DEFAULT_CHECKPOINT,
          lora: DEFAULT_LCM_LORA,
          loraStrength: 0.85,
          width: 512,
          height: 512,
          steps: 8,
          cfg: 1.9,
          sampler: 'lcm',
          scheduler: 'sgm_uniform',
        },
      },
      {
        id: 'node-gen-1',
        type: 'creativeNode',
        position: { x: 440, y: 180 },
        data: {
          kind: 'generator',
          label: 'Img2Img Generator',
          seed: 719201,
          lockSeed: false,
          denoise: 0.68,
          status: 'idle',
        },
      },
      {
        id: 'node-out-1',
        type: 'creativeNode',
        position: { x: 830, y: 180 },
        data: {
          kind: 'canva-output',
          label: 'Canva Library Output',
        },
      },
    ],
    edges: [
      {
        id: 'e-img-gen',
        source: 'node-img-1',
        sourceHandle: 'out-IMAGE',
        target: 'node-gen-1',
        targetHandle: 'in-IMAGE',
      },
      {
        id: 'e-prompt-gen',
        source: 'node-prompt-1',
        sourceHandle: 'out-PROMPT',
        target: 'node-gen-1',
        targetHandle: 'in-PROMPT',
        animated: true,
      },
      {
        id: 'e-preset-gen',
        source: 'node-preset-1',
        sourceHandle: 'out-PRESET',
        target: 'node-gen-1',
        targetHandle: 'in-PRESET',
      },
      {
        id: 'e-gen-out',
        source: 'node-gen-1',
        sourceHandle: 'out-IMAGE',
        target: 'node-out-1',
        targetHandle: 'in-IMAGE',
        animated: true,
      },
    ],
  },
  {
    id: 'inpaint-retouch',
    name: 'Inpainting · Retouche Ciblée',
    description: 'Applique un masque sur une zone précise pour la régénérer selon le prompt',
    badge: 'Inpaint',
    nodes: [
      {
        id: 'node-img-1',
        type: 'creativeNode',
        position: { x: 30, y: 40 },
        data: {
          kind: 'image-input',
          label: 'Base Image',
          imageTitle: 'Image source',
        },
      },
      {
        id: 'node-mask-1',
        type: 'creativeNode',
        position: { x: 380, y: 30 },
        data: {
          kind: 'inpaint-mask',
          label: 'Inpaint Brush Mask',
        },
      },
      {
        id: 'node-prompt-1',
        type: 'creativeNode',
        position: { x: 30, y: 260 },
        data: {
          kind: 'prompt',
          label: 'Inpaint Region Prompt',
          prompt: 'glowing holographic glass sculpture, subtle reflection',
          negativePrompt: INITIAL_STUDIO_FORM.negativePrompt,
        },
      },
      {
        id: 'node-preset-1',
        type: 'creativeNode',
        position: { x: 30, y: 480 },
        data: {
          kind: 'preset',
          label: 'Model Preset',
          checkpoint: DEFAULT_CHECKPOINT,
          lora: DEFAULT_LCM_LORA,
          loraStrength: 0.85,
          width: 512,
          height: 512,
          steps: 8,
          cfg: 2.0,
          sampler: 'lcm',
          scheduler: 'sgm_uniform',
        },
      },
      {
        id: 'node-gen-1',
        type: 'creativeNode',
        position: { x: 720, y: 200 },
        data: {
          kind: 'generator',
          label: 'Inpaint Generator',
          seed: 991042,
          lockSeed: false,
          denoise: 0.82,
          status: 'idle',
        },
      },
      {
        id: 'node-out-1',
        type: 'creativeNode',
        position: { x: 1080, y: 200 },
        data: {
          kind: 'canva-output',
          label: 'Canva Library Output',
        },
      },
    ],
    edges: [
      {
        id: 'e-img-mask',
        source: 'node-img-1',
        sourceHandle: 'out-IMAGE',
        target: 'node-mask-1',
        targetHandle: 'in-IMAGE',
      },
      {
        id: 'e-img-gen',
        source: 'node-img-1',
        sourceHandle: 'out-IMAGE',
        target: 'node-gen-1',
        targetHandle: 'in-IMAGE',
      },
      {
        id: 'e-mask-gen',
        source: 'node-mask-1',
        sourceHandle: 'out-MASK',
        target: 'node-gen-1',
        targetHandle: 'in-MASK',
      },
      {
        id: 'e-prompt-gen',
        source: 'node-prompt-1',
        sourceHandle: 'out-PROMPT',
        target: 'node-gen-1',
        targetHandle: 'in-PROMPT',
        animated: true,
      },
      {
        id: 'e-preset-gen',
        source: 'node-preset-1',
        sourceHandle: 'out-PRESET',
        target: 'node-gen-1',
        targetHandle: 'in-PRESET',
      },
      {
        id: 'e-gen-out',
        source: 'node-gen-1',
        sourceHandle: 'out-IMAGE',
        target: 'node-out-1',
        targetHandle: 'in-IMAGE',
        animated: true,
      },
    ],
  },
];

export function createNodeByKind(
  kind: StudioFlowNode['data']['kind'],
  index: number
): StudioFlowNode {
  const id = `node-${kind}-${Date.now()}-${index}`;
  const offset = (index % 5) * 35;
  switch (kind) {
    case 'prompt':
      return {
        id,
        type: 'creativeNode',
        position: { x: 80 + offset, y: 80 + offset },
        data: {
          kind: 'prompt',
          label: 'Creative Prompt',
          prompt: INITIAL_STUDIO_FORM.prompt,
          negativePrompt: INITIAL_STUDIO_FORM.negativePrompt,
        },
      };
    case 'preset':
      return {
        id,
        type: 'creativeNode',
        position: { x: 80 + offset, y: 300 + offset },
        data: {
          kind: 'preset',
          label: 'Model & LoRA Preset',
          checkpoint: DEFAULT_CHECKPOINT,
          lora: DEFAULT_LCM_LORA,
          loraStrength: 0.85,
          width: 512,
          height: 512,
          steps: 6,
          cfg: 1.8,
          sampler: 'lcm',
          scheduler: 'sgm_uniform',
        },
      };
    case 'image-input':
      return {
        id,
        type: 'creativeNode',
        position: { x: 80 + offset, y: 60 + offset },
        data: {
          kind: 'image-input',
          label: 'Canva Image Reference',
          imageTitle: 'Choisir une image…',
        },
      };
    case 'inpaint-mask':
      return {
        id,
        type: 'creativeNode',
        position: { x: 380 + offset, y: 80 + offset },
        data: {
          kind: 'inpaint-mask',
          label: 'Inpaint Mask',
        },
      };
    case 'generator':
      return {
        id,
        type: 'creativeNode',
        position: { x: 460 + offset, y: 160 + offset },
        data: {
          kind: 'generator',
          label: 'Diffusion Generator',
          seed: Math.floor(Math.random() * 900000) + 100000,
          lockSeed: false,
          denoise: 0.8,
          status: 'idle',
        },
      };
    case 'canva-output':
      return {
        id,
        type: 'creativeNode',
        position: { x: 820 + offset, y: 160 + offset },
        data: {
          kind: 'canva-output',
          label: 'Canva Library Output',
        },
      };
  }
}
