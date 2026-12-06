import type { Edge, Node } from '@xyflow/react';

export type ImageStudioViewMode = 'studio' | 'workflow';

export type ImageStudioRunnerKind = 'auto' | 'comfy' | 'procedural';

export type GenerationProfile = 'turbo-4step' | 'turbo-8step-dmd' | 'quality' | 'custom';

export interface LoraEntry {
  name: string;
  strength: number;
}

export interface HiresPassConfig {
  enabled: boolean;
  scale: number;
  steps: number;
  denoise: number;
  upscaleMethod: 'lanczos' | 'bicubic' | 'bilinear' | 'nearest-exact' | 'area';
}

export type SemanticPortType = 'PROMPT' | 'PRESET' | 'IMAGE' | 'MASK';

export type CreativeNodeKind =
  | 'prompt'
  | 'preset'
  | 'image-input'
  | 'inpaint-mask'
  | 'generator'
  | 'canva-output';

export interface LocalModelEntry {
  id: string;
  name: string;
  filename: string;
  path: string;
  kind: 'checkpoint' | 'lora' | string;
  family: 'sd15' | 'sdxl' | 'flux' | string;
  sizeBytes: number;
}

export interface ImageStudioEngineStatus {
  comfyOnline: boolean;
  comfyUrl: string;
  comfyInstallPath?: string | null;
  comfyManagedPid?: number | null;
  invokeOnline: boolean;
  invokeUrl: string;
  checkpoints: LocalModelEntry[];
  loras: LocalModelEntry[];
  spectrumAvailable?: boolean;
  appleSiliconOptimized?: boolean;
}

export interface ImageStudioGenerateRequest {
  prompt: string;
  negativePrompt: string;
  checkpoint?: string;
  lora?: string;
  loraStrength: number;
  loras?: LoraEntry[];
  width: number;
  height: number;
  steps: number;
  cfg: number;
  seed?: number;
  sampler: string;
  scheduler: string;
  denoise: number;
  generationProfile?: GenerationProfile;
  hires?: HiresPassConfig;
  useSpectrum?: boolean;
  inputImage?: string;
  maskDataUrl?: string;
  runner: ImageStudioRunnerKind;
}

export interface ImageStudioGenerationResult {
  id: string;
  filePath: string;
  dataUrl: string;
  width: number;
  height: number;
  seed: number;
  runnerUsed: string;
  durationMs: number;
  comfyWorkflow: Record<string, unknown>;
  note?: string | null;
}

export interface ImageStudioHistoryItem extends ImageStudioGenerationResult {
  createdAt: number;
  prompt: string;
  negativePrompt: string;
  checkpoint: string;
  lora?: string;
  steps: number;
  cfg: number;
  savedToCanva?: boolean;
}

export interface ImageStudioProgressNode {
  state: 'pending' | 'running' | 'finished' | 'error' | string;
  value: number;
  max: number;
  node_id?: string;
  prompt_id?: string;
  display_node_id?: string | null;
  parent_node_id?: string | null;
  real_node_id?: string;
}

export type ImageStudioProgressEvent =
  | {
      kind: 'preview';
      data: {
        prompt_id: string;
        data_url: string;
        metadata?: Record<string, unknown> | null;
      };
    }
  | {
      kind: 'progress_state';
      data: {
        prompt_id: string;
        nodes: Record<string, ImageStudioProgressNode>;
      };
    }
  | {
      kind: 'progress';
      data: {
        value: number;
        max: number;
        prompt_id?: string | null;
        node?: string | null;
      };
    }
  | {
      kind: 'executing';
      data: { node: string | null; prompt_id?: string | null } | null;
    };

export interface CreativeNodeData extends Record<string, unknown> {
  kind: CreativeNodeKind;
  label: string;
  // Prompt node
  prompt?: string;
  negativePrompt?: string;
  // Preset node
  checkpoint?: string;
  lora?: string;
  loraStrength?: number;
  loras?: LoraEntry[];
  width?: number;
  height?: number;
  steps?: number;
  cfg?: number;
  sampler?: string;
  scheduler?: string;
  generationProfile?: GenerationProfile;
  hires?: HiresPassConfig;
  useSpectrum?: boolean;
  // Image Input / Inpaint Mask node
  imageSrc?: string;
  imageTitle?: string;
  maskDataUrl?: string;
  // Generator node
  seed?: number;
  lockSeed?: boolean;
  denoise?: number;
  status?: 'idle' | 'running' | 'done' | 'error';
  previewDataUrl?: string;
  lastDurationMs?: number;
  lastRunnerUsed?: string;
  // Runtime callbacks injected by WorkflowWorkspace
  onUpdateNodeData?: (nodeId: string, patch: Partial<CreativeNodeData>) => void;
  onRunSingleGenerator?: (nodeId: string) => void;
  onPickCanvaImage?: (nodeId: string) => void;
  onSendToCanva?: (dataUrl: string, prompt: string) => void;
  availableCheckpoints?: LocalModelEntry[];
  availableLoras?: LocalModelEntry[];
}

export type StudioFlowNode = Node<CreativeNodeData>;
export type StudioFlowEdge = Edge;

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  badge: string;
  nodes: StudioFlowNode[];
  edges: StudioFlowEdge[];
}

export interface StudioFormState {
  prompt: string;
  negativePrompt: string;
  checkpoint: string;
  lora: string;
  loraStrength: number;
  loras: LoraEntry[];
  width: number;
  height: number;
  steps: number;
  cfg: number;
  seed: number;
  lockSeed: boolean;
  sampler: string;
  scheduler: string;
  denoise: number;
  generationProfile: GenerationProfile;
  hires: HiresPassConfig;
  useSpectrum: boolean;
  inputImage?: string;
  inputImageTitle?: string;
  maskDataUrl?: string;
  lcmTurbo: boolean;
}
