import { describe, expect, it } from 'vitest';
import {
  createNodeByKind,
  DEFAULT_CHECKPOINT,
  DEFAULT_LCM_LORA,
  INITIAL_STUDIO_FORM,
  WORKFLOW_TEMPLATES,
} from '../model/defaultWorkflows';
import {
  applyStudioFormToNodes,
  compileWorkflowGraph,
  enhancePromptText,
  extractStudioFormFromNodes,
} from '../model/graphCompiler';

describe('Image Studio — Dual-view (InvokeAI Studio + ComfyUI Workflow) model', () => {
  it('compiles the default Txt2Img LCM workflow into an executable generation job', () => {
    const tpl = WORKFLOW_TEMPLATES[0];
    const jobs = compileWorkflowGraph(tpl.nodes, tpl.edges, 'auto');

    expect(jobs).toHaveLength(1);
    const [job] = jobs;
    expect(job.generatorNodeId).toBe('node-gen-1');
    expect(job.downstreamOutputNodeIds).toEqual(['node-out-1']);
    expect(job.request.checkpoint).toBe(DEFAULT_CHECKPOINT);
    expect(job.request.lora).toBe(DEFAULT_LCM_LORA);
    expect(job.request.steps).toBe(6);
    expect(job.request.width).toBe(512);
    expect(job.request.height).toBe(512);
    expect(job.request.denoise).toBe(1.0);
  });

  it('compiles an Inpainting workflow and forwards base image and mask to the generator', () => {
    const tpl = WORKFLOW_TEMPLATES.find((t) => t.id === 'inpaint-retouch');
    expect(tpl).toBeDefined();
    if (!tpl) return;

    const updatedNodes = tpl.nodes.map((node) => {
      if (node.data.kind === 'image-input') {
        return { ...node, data: { ...node.data, imageSrc: 'data:image/png;base64,AAA' } };
      }
      if (node.data.kind === 'inpaint-mask') {
        return { ...node, data: { ...node.data, maskDataUrl: 'data:image/png;base64,MMM' } };
      }
      return node;
    });

    const jobs = compileWorkflowGraph(updatedNodes, tpl.edges, 'procedural');
    expect(jobs).toHaveLength(1);
    expect(jobs[0].request.inputImage).toBe('data:image/png;base64,AAA');
    expect(jobs[0].request.maskDataUrl).toBe('data:image/png;base64,MMM');
    expect(jobs[0].request.denoise).toBeCloseTo(0.82);
  });

  it('keeps StudioFormState and Workflow nodes bi-directionally synchronized', () => {
    const tpl = WORKFLOW_TEMPLATES[0];
    const modifiedForm = {
      ...INITIAL_STUDIO_FORM,
      prompt: 'brutalist monolith in alpine fog',
      steps: 8,
      cfg: 2.2,
      width: 768,
      height: 432,
      seed: 999111,
      lockSeed: true,
    };

    const syncedNodes = applyStudioFormToNodes(tpl.nodes, modifiedForm);
    const extracted = extractStudioFormFromNodes(syncedNodes, INITIAL_STUDIO_FORM);

    expect(extracted.prompt).toBe('brutalist monolith in alpine fog');
    expect(extracted.steps).toBe(8);
    expect(extracted.cfg).toBe(2.2);
    expect(extracted.width).toBe(768);
    expect(extracted.height).toBe(432);
    expect(extracted.seed).toBe(999111);
    expect(extracted.lockSeed).toBe(true);
  });

  it('creates all 6 semantic node kinds and enhances prompts cleanly', () => {
    const kinds = [
      'prompt',
      'preset',
      'image-input',
      'inpaint-mask',
      'generator',
      'canva-output',
    ] as const;

    for (const [idx, kind] of kinds.entries()) {
      const node = createNodeByKind(kind, idx);
      expect(node.data.kind).toBe(kind);
    }

    const enhanced = enhancePromptText('minimalist cabin');
    expect(enhanced).toContain('minimalist cabin');
    expect(enhanced).toContain('volumetric lighting');
  });

  it('propagates multi-LoRA stacks, generation profiles, Hires pass, and Spectrum through Studio <-> Workflow', () => {
    const tpl = WORKFLOW_TEMPLATES[0];
    const modifiedForm = {
      ...INITIAL_STUDIO_FORM,
      generationProfile: 'turbo-8step-dmd' as const,
      steps: 8,
      cfg: 1.0,
      sampler: 'er_sde',
      scheduler: 'simple',
      loras: [
        { name: 'DirtyMoss-v2_r32.safetensors', strength: 1.0 },
        { name: 'realism_slider_v1.safetensors', strength: 0.7 },
      ],
      hires: {
        enabled: true,
        scale: 1.5,
        steps: 8,
        denoise: 0.15,
        upscaleMethod: 'lanczos' as const,
      },
      useSpectrum: true,
    };

    const syncedNodes = applyStudioFormToNodes(tpl.nodes, modifiedForm);
    const jobs = compileWorkflowGraph(syncedNodes, tpl.edges, 'comfy');
    expect(jobs).toHaveLength(1);
    expect(jobs[0].request.loras).toEqual(modifiedForm.loras);
    expect(jobs[0].request.lora).toBe('DirtyMoss-v2_r32.safetensors');
    expect(jobs[0].request.sampler).toBe('er_sde');
    expect(jobs[0].request.scheduler).toBe('simple');
    expect(jobs[0].request.hires?.enabled).toBe(true);
    expect(jobs[0].request.hires?.scale).toBe(1.5);
    expect(jobs[0].request.useSpectrum).toBe(true);

    const extracted = extractStudioFormFromNodes(syncedNodes, INITIAL_STUDIO_FORM);
    expect(extracted.loras).toEqual(modifiedForm.loras);
    expect(extracted.generationProfile).toBe('turbo-8step-dmd');
    expect(extracted.hires.enabled).toBe(true);
    expect(extracted.useSpectrum).toBe(true);
  });
});
