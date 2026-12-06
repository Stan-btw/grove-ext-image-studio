import { DEFAULT_CHECKPOINT, DEFAULT_LCM_LORA, INITIAL_STUDIO_FORM } from './defaultWorkflows';
import { DEFAULT_HIRES_CONFIG, normalizeLoraStack } from './generationProfiles';
import type {
  ImageStudioGenerateRequest,
  ImageStudioRunnerKind,
  StudioFlowEdge,
  StudioFlowNode,
  StudioFormState,
} from './types';

export interface CompiledGeneratorJob {
  generatorNodeId: string;
  downstreamOutputNodeIds: string[];
  request: ImageStudioGenerateRequest;
}

/**
 * Compiles the semantic node graph into executable generation jobs.
 * Traces incoming PROMPT, PRESET, IMAGE, and MASK connections for each Generator node.
 */
export function compileWorkflowGraph(
  nodes: StudioFlowNode[],
  edges: StudioFlowEdge[],
  runner: ImageStudioRunnerKind,
  targetGeneratorId?: string
): CompiledGeneratorJob[] {
  const nodeMap = new Map<string, StudioFlowNode>(nodes.map((n) => [n.id, n]));
  const generators = nodes.filter(
    (n) => n.data.kind === 'generator' && (!targetGeneratorId || n.id === targetGeneratorId)
  );

  // Fallback defaults from the first prompt/preset nodes if not explicitly wired
  const fallbackPromptNode = nodes.find((n) => n.data.kind === 'prompt');
  const fallbackPresetNode = nodes.find((n) => n.data.kind === 'preset');

  return generators.map((genNode) => {
    const incomingEdges = edges.filter((e) => e.target === genNode.id);

    const findUpstreamByKind = (
      kind: StudioFlowNode['data']['kind']
    ): StudioFlowNode | undefined => {
      for (const edge of incomingEdges) {
        const src = nodeMap.get(edge.source);
        if (src && src.data.kind === kind) return src;
      }
      return undefined;
    };

    const promptNode = findUpstreamByKind('prompt') ?? fallbackPromptNode;
    const presetNode = findUpstreamByKind('preset') ?? fallbackPresetNode;
    const imageNode = findUpstreamByKind('image-input');
    const maskNode = findUpstreamByKind('inpaint-mask');

    // If mask node has an upstream image-input and generator doesn't have direct image-input
    const maskUpstreamImage = maskNode
      ? edges
          .filter((e) => e.target === maskNode.id)
          .map((e) => nodeMap.get(e.source))
          .find((n) => n?.data.kind === 'image-input')
      : undefined;

    const effectiveImageNode = imageNode ?? maskUpstreamImage;

    const downstreamOutputNodeIds = edges
      .filter((e) => e.source === genNode.id)
      .map((e) => nodeMap.get(e.target))
      .filter((n): n is StudioFlowNode => Boolean(n && n.data.kind === 'canva-output'))
      .map((n) => n.id);

    const lockSeed = Boolean(genNode.data.lockSeed);
    const seed = lockSeed
      ? (genNode.data.seed ?? INITIAL_STUDIO_FORM.seed)
      : Math.floor(Math.random() * 900000) + 100000;

    const effectiveLoras = normalizeLoraStack(
      presetNode?.data.loras,
      presetNode?.data.lora ?? DEFAULT_LCM_LORA,
      presetNode?.data.loraStrength ?? 0.85
    );
    const primaryLora = effectiveLoras[0];

    const request: ImageStudioGenerateRequest = {
      prompt: promptNode?.data.prompt?.trim() || INITIAL_STUDIO_FORM.prompt,
      negativePrompt: promptNode?.data.negativePrompt?.trim() ?? INITIAL_STUDIO_FORM.negativePrompt,
      checkpoint: presetNode?.data.checkpoint || DEFAULT_CHECKPOINT,
      lora: primaryLora?.name ?? 'none',
      loraStrength: primaryLora?.strength ?? presetNode?.data.loraStrength ?? 0.85,
      loras: effectiveLoras,
      width: presetNode?.data.width ?? 512,
      height: presetNode?.data.height ?? 512,
      steps: presetNode?.data.steps ?? 6,
      cfg: presetNode?.data.cfg ?? 1.8,
      seed,
      sampler: presetNode?.data.sampler || 'lcm',
      scheduler: presetNode?.data.scheduler || 'sgm_uniform',
      denoise: effectiveImageNode ? (genNode.data.denoise ?? 0.75) : 1.0,
      generationProfile: presetNode?.data.generationProfile,
      hires: presetNode?.data.hires,
      useSpectrum: presetNode?.data.useSpectrum ?? false,
      inputImage: effectiveImageNode?.data.imageSrc,
      maskDataUrl: maskNode?.data.maskDataUrl ?? effectiveImageNode?.data.maskDataUrl,
      runner,
    };

    return {
      generatorNodeId: genNode.id,
      downstreamOutputNodeIds,
      request,
    };
  });
}

/**
 * Extracts a StudioFormState from the current workflow nodes so switching from
 * Workflow -> Studio preserves all parameters seamlessly.
 */
export function extractStudioFormFromNodes(
  nodes: StudioFlowNode[],
  current: StudioFormState
): StudioFormState {
  const promptNode = nodes.find((n) => n.data.kind === 'prompt');
  const presetNode = nodes.find((n) => n.data.kind === 'preset');
  const imageNode = nodes.find((n) => n.data.kind === 'image-input');
  const maskNode = nodes.find((n) => n.data.kind === 'inpaint-mask');
  const genNode = nodes.find((n) => n.data.kind === 'generator');

  const sampler = presetNode?.data.sampler ?? current.sampler;
  const effectiveLoras =
    presetNode?.data.loras !== undefined
      ? normalizeLoraStack(presetNode.data.loras)
      : presetNode?.data.lora !== undefined
        ? normalizeLoraStack(
            undefined,
            presetNode.data.lora,
            presetNode.data.loraStrength ?? current.loraStrength
          )
        : current.loras;
  const lora = effectiveLoras[0]?.name ?? 'none';
  const loraStrength = effectiveLoras[0]?.strength ?? current.loraStrength;
  const generationProfile = presetNode?.data.generationProfile ?? current.generationProfile;

  return {
    ...current,
    prompt: promptNode?.data.prompt ?? current.prompt,
    negativePrompt: promptNode?.data.negativePrompt ?? current.negativePrompt,
    checkpoint: presetNode?.data.checkpoint ?? current.checkpoint,
    lora,
    loraStrength,
    loras: effectiveLoras,
    width: presetNode?.data.width ?? current.width,
    height: presetNode?.data.height ?? current.height,
    steps: presetNode?.data.steps ?? current.steps,
    cfg: presetNode?.data.cfg ?? current.cfg,
    sampler,
    scheduler: presetNode?.data.scheduler ?? current.scheduler,
    seed: genNode?.data.seed ?? current.seed,
    lockSeed: genNode?.data.lockSeed ?? current.lockSeed,
    denoise: genNode?.data.denoise ?? current.denoise,
    generationProfile,
    hires: presetNode?.data.hires ?? current.hires ?? { ...DEFAULT_HIRES_CONFIG },
    useSpectrum: presetNode?.data.useSpectrum ?? current.useSpectrum,
    inputImage: imageNode?.data.imageSrc ?? current.inputImage,
    inputImageTitle: imageNode?.data.imageTitle ?? current.inputImageTitle,
    maskDataUrl: maskNode?.data.maskDataUrl ?? current.maskDataUrl,
    lcmTurbo:
      generationProfile === 'turbo-4step' ||
      generationProfile === 'turbo-8step-dmd' ||
      sampler === 'lcm' ||
      lora.toLowerCase().includes('lcm'),
  };
}

/**
 * Propagates edits made in the Studio (InvokeAI) form into the primary nodes
 * of the Workflow (ComfyUI) graph so both views stay 100% synchronized.
 */
export function applyStudioFormToNodes(
  nodes: StudioFlowNode[],
  form: StudioFormState
): StudioFlowNode[] {
  return nodes.map((node) => {
    switch (node.data.kind) {
      case 'prompt':
        return {
          ...node,
          data: {
            ...node.data,
            prompt: form.prompt,
            negativePrompt: form.negativePrompt,
          },
        };
      case 'preset': {
        const effectiveLoras = normalizeLoraStack(form.loras, form.lora, form.loraStrength);
        return {
          ...node,
          data: {
            ...node.data,
            checkpoint: form.checkpoint,
            lora: effectiveLoras[0]?.name ?? 'none',
            loraStrength: effectiveLoras[0]?.strength ?? form.loraStrength,
            loras: effectiveLoras,
            width: form.width,
            height: form.height,
            steps: form.steps,
            cfg: form.cfg,
            sampler: form.sampler,
            scheduler: form.scheduler,
            generationProfile: form.generationProfile,
            hires: form.hires,
            useSpectrum: form.useSpectrum,
          },
        };
      }
      case 'image-input':
        return {
          ...node,
          data: {
            ...node.data,
            imageSrc: form.inputImage,
            imageTitle: form.inputImageTitle || 'Image source',
          },
        };
      case 'inpaint-mask':
        return {
          ...node,
          data: {
            ...node.data,
            maskDataUrl: form.maskDataUrl,
          },
        };
      case 'generator':
        return {
          ...node,
          data: {
            ...node.data,
            seed: form.seed,
            lockSeed: form.lockSeed,
            denoise: form.denoise,
          },
        };
      default:
        return node;
    }
  });
}

/**
 * Enhances a user prompt locally with photographic/cinematic descriptors
 * (used as instant fallback or complement to local LLM Mambo).
 */
export function enhancePromptText(raw: string): string {
  const base = raw.trim() || INITIAL_STUDIO_FORM.prompt;
  if (base.toLowerCase().includes('volumetric lighting') && base.toLowerCase().includes('8k')) {
    return base;
  }
  return `${base}, highly detailed composition, dramatic volumetric lighting, crisp micro-textures, shallow depth of field, medium format photography`;
}
