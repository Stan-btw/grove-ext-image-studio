import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Clock,
  Columns,
  GitBranch,
  ImagePlus,
  Loader2,
  Paintbrush,
  Sparkles,
} from 'lucide-react';
import type { ImageStudioHistoryItem, LocalModelEntry, StudioFormState } from '../../model/types';
import { InpaintMaskCanvas } from './InpaintMaskCanvas';
import { StudioControlSidebar } from './StudioControlSidebar';

interface StudioWorkspaceProps {
  form: StudioFormState;
  onUpdateForm: (patch: Partial<StudioFormState>) => void;
  onEnhancePrompt: () => void;
  onOpenCanvaPicker: () => void;
  checkpoints: LocalModelEntry[];
  loras: LocalModelEntry[];
  spectrumAvailable?: boolean;
  history: ImageStudioHistoryItem[];
  activeGeneration: ImageStudioHistoryItem | null;
  livePreviewDataUrl?: string | null;
  progressInfo?: string | null;
  progressPercent?: number | null;
  isGenerating?: boolean;
  onSelectHistoryItem: (item: ImageStudioHistoryItem) => void;
  onSendToCanva: (item: ImageStudioHistoryItem) => void;
  onSwitchToWorkflow: () => void;
}

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  form,
  onUpdateForm,
  onEnhancePrompt,
  onOpenCanvaPicker,
  checkpoints,
  loras,
  spectrumAvailable = false,
  history,
  activeGeneration,
  livePreviewDataUrl,
  progressInfo,
  progressPercent,
  isGenerating,
  onSelectHistoryItem,
  onSendToCanva,
  onSwitchToWorkflow,
}) => {
  const [inpaintMode, setInpaintMode] = useState(false);
  const [compareReference, setCompareReference] = useState(false);

  const displayedImage =
    compareReference && form.inputImage
      ? form.inputImage
      : activeGeneration?.dataUrl || form.inputImage;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left InvokeAI Control Panel */}
      <StudioControlSidebar
        form={form}
        onUpdateForm={onUpdateForm}
        onEnhancePrompt={onEnhancePrompt}
        onOpenCanvaPicker={onOpenCanvaPicker}
        checkpoints={checkpoints}
        loras={loras}
        spectrumAvailable={spectrumAvailable}
      />

      {/* Center Interactive Viewport + Bottom History Strip */}
      <div className="flex-1 flex flex-col min-w-0 bg-background">
        {/* Viewport Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-border bg-card/30 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInpaintMode((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors ${
                inpaintMode
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/60 text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Inpaint Brush</span>
              {form.maskDataUrl && (
                <span className="ml-1 px-1.5 py-0.2 rounded bg-background/30 text-[10px]">
                  Actif
                </span>
              )}
            </button>

            {form.inputImage && activeGeneration && (
              <button
                type="button"
                onMouseDown={() => setCompareReference(true)}
                onMouseUp={() => setCompareReference(false)}
                onMouseLeave={() => setCompareReference(false)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/60 hover:bg-muted border border-border text-muted-foreground hover:text-foreground"
                title="Maintenir pour comparer avec l'image de référence"
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Maintenir : Avant / Après</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {progressInfo && isGenerating && (
              <div className="flex items-center gap-2 px-3 py-1 rounded-md bg-primary/10 border border-primary/30 text-xs text-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{progressInfo}</span>
                {typeof progressPercent === 'number' && (
                  <span className="w-24 h-1.5 rounded-full bg-muted overflow-hidden">
                    <span
                      className="block h-full bg-primary transition-[width] duration-200"
                      style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
                    />
                  </span>
                )}
              </div>
            )}
            {activeGeneration && (
              <>
                <span className="text-[11px] text-muted-foreground font-mono">
                  {activeGeneration.width}×{activeGeneration.height} · seed {activeGeneration.seed}{' '}
                  · {(activeGeneration.durationMs / 1000).toFixed(1)}s (
                  {activeGeneration.runnerUsed})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateForm({
                      inputImage: activeGeneration.dataUrl,
                      inputImageTitle: `Gen #${activeGeneration.seed}`,
                    })
                  }
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-muted hover:bg-muted/80 border border-border text-foreground"
                  title="Utiliser cette génération comme base Img2Img / Inpaint"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Use as Input</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendToCanva(activeGeneration)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 font-medium"
                >
                  {activeGeneration.savedToCanva ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Dans Canva</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Save to Canva</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Main Canvas Viewport */}
        <div className="flex-1 relative flex items-center justify-center p-6 overflow-hidden bg-muted/20">
          {displayedImage || livePreviewDataUrl ? (
            <div className="relative max-w-full max-h-full flex items-center justify-center rounded-xl overflow-hidden border border-border shadow-2xl bg-card">
              <img
                src={livePreviewDataUrl || displayedImage}
                alt="Studio Viewport"
                className="max-h-[56vh] max-w-full object-contain select-none"
              />
              {livePreviewDataUrl && (
                <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-card/90 border border-border text-[10px] text-muted-foreground backdrop-blur-md">
                  Aperçu live ComfyUI
                </div>
              )}
              {inpaintMode && (
                <InpaintMaskCanvas
                  width={form.width}
                  height={form.height}
                  maskDataUrl={form.maskDataUrl}
                  onChangeMask={(maskDataUrl) =>
                    onUpdateForm({
                      maskDataUrl,
                      inputImage: form.inputImage || activeGeneration?.dataUrl,
                    })
                  }
                />
              )}
            </div>
          ) : (
            <div className="max-w-md text-center space-y-3 p-6 rounded-xl border border-border bg-card/60">
              <Sparkles className="w-8 h-8 text-muted-foreground mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">
                  Image Studio · Mode InvokeAI
                </h3>
                <p className="text-xs text-muted-foreground">
                  Ajuste ton prompt à gauche et clique sur <strong>Generate</strong>, ou bascule sur
                  la vue <strong>Workflow (Nodes)</strong> pour chaîner des nœuds façon ComfyUI.
                </p>
              </div>
              <button
                type="button"
                onClick={onSwitchToWorkflow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted hover:bg-muted/80 border border-border text-xs text-foreground"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>Explorer le graphe de nœuds</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Session History Strip */}
        <div className="h-28 border-t border-border bg-card/60 px-4 py-2 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>Historique de session ({history.length})</span>
            </div>
            {activeGeneration?.note && (
              <span className="text-[10px] text-muted-foreground">{activeGeneration.note}</span>
            )}
          </div>
          {history.length === 0 ? (
            <div className="text-[11px] text-muted-foreground">
              Aucune génération pour l&apos;instant. Les rendus apparaîtront ici avec leur seed et
              leur workflow.
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {history.map((item) => {
                const selected = activeGeneration?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectHistoryItem(item)}
                    className={`relative group shrink-0 w-16 h-16 rounded-lg overflow-hidden border transition-all ${
                      selected
                        ? 'border-foreground ring-2 ring-ring'
                        : 'border-border opacity-80 hover:opacity-100'
                    }`}
                    title={`${item.prompt}\nSeed: ${item.seed} (${item.runnerUsed})`}
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.prompt}
                      className="w-full h-full object-cover"
                    />
                    {item.savedToCanva && (
                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
