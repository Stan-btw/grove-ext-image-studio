import React from 'react';
import {
  Cpu,
  FolderOpen,
  GitBranch,
  Loader2,
  Play,
  Power,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { WORKFLOW_TEMPLATES } from '../model/defaultWorkflows';
import type {
  ImageStudioEngineStatus,
  ImageStudioRunnerKind,
  ImageStudioViewMode,
} from '../model/types';

interface ImageStudioTopBarProps {
  viewMode: ImageStudioViewMode;
  onViewModeChange: (mode: ImageStudioViewMode) => void;
  activeTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  runner: ImageStudioRunnerKind;
  onRunnerChange: (runner: ImageStudioRunnerKind) => void;
  engineStatus: ImageStudioEngineStatus | null;
  startingComfy: boolean;
  onToggleComfyServer: () => void;
  isGenerating: boolean;
  onRunGeneration: () => void;
  onOpenCanvaPicker: () => void;
}

export const ImageStudioTopBar: React.FC<ImageStudioTopBarProps> = ({
  viewMode,
  onViewModeChange,
  activeTemplateId,
  onSelectTemplate,
  runner,
  onRunnerChange,
  engineStatus,
  startingComfy,
  onToggleComfyServer,
  isGenerating,
  onRunGeneration,
  onOpenCanvaPicker,
}) => {
  const comfyOnline = Boolean(engineStatus?.comfyOnline);
  const appleSiliconOpt = Boolean(engineStatus?.appleSiliconOptimized);
  const ckptCount = engineStatus?.checkpoints.length ?? 0;
  const loraCount = engineStatus?.loras.length ?? 0;

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border bg-card/70 backdrop-blur-md select-none">
      {/* Left: Dual View Switcher (Studio InvokeAI vs Workflow ComfyUI) */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center p-0.5 rounded-lg bg-muted border border-border">
          <button
            type="button"
            onClick={() => onViewModeChange('studio')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewMode === 'studio'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
              }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('workflow')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewMode === 'workflow'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
              }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Workflow</span>
          </button>
        </div>

        {/* Workflow Preset Selector */}
        {/* <select
          value={activeTemplateId}
          onChange={(e) => onSelectTemplate(e.target.value)}
          aria-label="Workflow Template"
          className="h-8 px-2.5 rounded-lg bg-muted border border-border text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        >
          {WORKFLOW_TEMPLATES.map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              Preset : {tpl.name}
            </option>
          ))}
        </select> */}

        {/* <button
          type="button"
          onClick={onOpenCanvaPicker}
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-muted/70 hover:bg-muted border border-border text-xs text-foreground transition-colors"
          title="Importer une image de référence depuis Canva"
        >
          <FolderOpen className="w-3.5 h-3.5 text-muted-foreground" />
          <span>Canva Ref</span>
        </button> */}
      </div>

      {/* Right: Local Engine Status, Runner Picker & Generate CTA */}
      <div className="flex items-center gap-2">
        {appleSiliconOpt && (
          <span
            className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-muted/60 border border-border text-[11px] font-medium text-muted-foreground"
            title="ComfyUI-AppleSilicon-Optimized détecté (kernels Metal 4.1)"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Metal Opt</span>
          </span>
        )}

        <button
          type="button"
          onClick={onToggleComfyServer}
          disabled={startingComfy}
          className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors ${comfyOnline
            ? 'bg-primary/15 border-primary/40 text-foreground'
            : 'bg-muted/60 border-border text-muted-foreground hover:text-foreground'
            }`}
          title={
            comfyOnline
              ? 'Serveur local ComfyUI actif sur 127.0.0.1:8188 (cliquer pour arrêter)'
              : 'Démarrer le serveur local ComfyUI (Apple Silicon MPS)'
          }
        >
          {startingComfy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Power className="w-3.5 h-3.5" />
          )}
          <span>{comfyOnline ? 'ComfyUI :8188 Actif' : 'Start ComfyUI Local'}</span>
        </button>

        <select
          value={runner}
          onChange={(e) => onRunnerChange(e.target.value as ImageStudioRunnerKind)}
          aria-label="Runner Engine"
          className="h-8 px-2.5 rounded-lg bg-muted border border-border text-xs text-foreground focus:outline-none"
        >
          <option value="auto">Runner : Auto (Local)</option>
          <option value="comfy">Runner : ComfyUI :8188</option>
          <option value="procedural">Runner : Local Canvas (0 VRAM)</option>
        </select>

        <button
          type="button"
          onClick={onRunGeneration}
          disabled={isGenerating}
          className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 text-xs font-semibold shadow-sm transition-opacity"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Génération…</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Generate</span>
              <Sparkles className="w-3 h-3 opacity-75" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
