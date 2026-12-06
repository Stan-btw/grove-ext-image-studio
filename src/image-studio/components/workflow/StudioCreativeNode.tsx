import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  BookmarkPlus,
  Cpu,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Paintbrush,
  Play,
  Plus,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { normalizeLoraStack } from '../../model/generationProfiles';
import { enhancePromptText } from '../../model/graphCompiler';
import type { CreativeNodeData, LoraEntry, StudioFlowNode } from '../../model/types';

export const StudioCreativeNode: React.FC<NodeProps<StudioFlowNode>> = ({ id, data, selected }) => {
  const update = (patch: Partial<CreativeNodeData>) => {
    data.onUpdateNodeData?.(id, patch);
  };

  const renderBadgeIcon = () => {
    switch (data.kind) {
      case 'prompt':
        return <Sparkles className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'preset':
        return <Cpu className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'image-input':
        return <ImageIcon className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'inpaint-mask':
        return <Paintbrush className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'generator':
        return <Wand2 className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'canva-output':
        return <BookmarkPlus className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  return (
    <div
      className={`w-72 rounded-xl border bg-card/95 text-foreground shadow-xl backdrop-blur-md transition-all ${
        selected ? 'border-foreground ring-2 ring-ring/50' : 'border-border'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/40 rounded-t-xl">
        <div className="flex items-center gap-1.5">
          {renderBadgeIcon()}
          <span className="text-xs font-semibold tracking-tight">{data.label}</span>
        </div>
        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">
          {data.kind}
        </span>
      </div>

      {/* Body per Semantic Node Kind */}
      <div className="p-3 space-y-2.5 text-xs">
        {data.kind === 'prompt' && (
          <>
            <textarea
              rows={3}
              value={data.prompt ?? ''}
              onChange={(e) => update({ prompt: e.target.value })}
              placeholder="Prompt positif…"
              className="nodrag w-full rounded-lg bg-muted/70 border border-border p-2 text-xs text-foreground focus:outline-none resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={data.negativePrompt ?? ''}
                onChange={(e) => update({ negativePrompt: e.target.value })}
                placeholder="Négatif…"
                className="nodrag flex-1 h-7 rounded-md bg-muted/40 border border-border px-2 text-[11px] text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => update({ prompt: enhancePromptText(data.prompt ?? '') })}
                className="nodrag px-2 h-7 rounded-md bg-muted hover:bg-muted/80 border border-border text-[11px] text-foreground flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>Enhance</span>
              </button>
            </div>
            <Handle
              type="source"
              position={Position.Right}
              id="out-PROMPT"
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
          </>
        )}

        {data.kind === 'preset' && (
          <>
            <div>
              <label className="block text-[10px] text-muted-foreground mb-0.5">Checkpoint</label>
              <select
                value={data.checkpoint ?? ''}
                onChange={(e) => update({ checkpoint: e.target.value })}
                className="nodrag w-full h-7 rounded-md bg-muted border border-border px-2 text-[11px] text-foreground"
              >
                {(data.availableCheckpoints ?? []).length === 0 ? (
                  <option value={data.checkpoint}>{data.checkpoint}</option>
                ) : (
                  (data.availableCheckpoints ?? []).map((c) => (
                    <option key={c.id} value={c.filename}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            {(() => {
              const activeLoras = normalizeLoraStack(data.loras, data.lora, data.loraStrength);
              const available = data.availableLoras ?? [];
              const syncLoras = (next: LoraEntry[]) =>
                update({
                  loras: next,
                  lora: next[0]?.name ?? 'none',
                  loraStrength: next[0]?.strength ?? 1.0,
                });
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] text-muted-foreground">
                      LoRAs ({activeLoras.length})
                    </label>
                    <button
                      type="button"
                      disabled={available.length === 0}
                      onClick={() => {
                        const used = new Set(activeLoras.map((l) => l.name));
                        const next = available.find((l) => !used.has(l.filename)) ?? available[0];
                        if (next)
                          syncLoras([...activeLoras, { name: next.filename, strength: 1.0 }]);
                      }}
                      className="nodrag flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 border border-border text-[10px] text-foreground disabled:opacity-40"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      <span>LoRA</span>
                    </button>
                  </div>
                  {activeLoras.length === 0 ? (
                    <div className="text-[10px] text-muted-foreground italic">Aucun LoRA</div>
                  ) : (
                    activeLoras.map((entry, idx) => (
                      <div key={`${entry.name}-${idx}`} className="flex items-center gap-1">
                        <select
                          value={entry.name}
                          onChange={(e) =>
                            syncLoras(
                              activeLoras.map((l, i) =>
                                i === idx ? { ...l, name: e.target.value } : l
                              )
                            )
                          }
                          className="nodrag flex-1 min-w-0 h-6 rounded bg-muted border border-border px-1.5 text-[10px] text-foreground"
                        >
                          {!available.some((l) => l.filename === entry.name) && (
                            <option value={entry.name}>{entry.name}</option>
                          )}
                          {available.map((l) => (
                            <option key={l.id} value={l.filename}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                        <span className="text-[10px] font-mono text-muted-foreground w-7 text-right">
                          {entry.strength.toFixed(1)}
                        </span>
                        <button
                          type="button"
                          onClick={() => syncLoras(activeLoras.filter((_, i) => i !== idx))}
                          className="nodrag h-6 w-6 shrink-0 rounded bg-muted hover:bg-muted/80 border border-border flex items-center justify-center text-muted-foreground"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              );
            })()}
            {(data.hires?.enabled || data.useSpectrum) && (
              <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                {data.hires?.enabled && (
                  <span className="px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
                    Hires {data.hires.scale}× · d{data.hires.denoise.toFixed(2)}
                  </span>
                )}
                {data.useSpectrum && (
                  <span className="px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
                    Spectrum
                  </span>
                )}
              </div>
            )}
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="p-1.5 rounded bg-muted/50 border border-border text-center">
                <div className="text-[9px] text-muted-foreground">Taille</div>
                <div className="font-mono">
                  {data.width ?? 512}×{data.height ?? 512}
                </div>
              </div>
              <div className="p-1.5 rounded bg-muted/50 border border-border text-center">
                <div className="text-[9px] text-muted-foreground">Steps</div>
                <div className="font-mono">{data.steps ?? 6}</div>
              </div>
              <div className="p-1.5 rounded bg-muted/50 border border-border text-center">
                <div className="text-[9px] text-muted-foreground">CFG</div>
                <div className="font-mono">{(data.cfg ?? 1.8).toFixed(1)}</div>
              </div>
            </div>
            <Handle
              type="source"
              position={Position.Right}
              id="out-PRESET"
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
          </>
        )}

        {data.kind === 'image-input' && (
          <>
            {data.imageSrc ? (
              <div className="relative rounded-lg overflow-hidden border border-border bg-muted aspect-video">
                <img
                  src={data.imageSrc}
                  alt={data.imageTitle || 'Input'}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="py-6 rounded-lg border border-dashed border-border bg-muted/30 text-center text-[11px] text-muted-foreground">
                Aucune image sélectionnée
              </div>
            )}
            <button
              type="button"
              onClick={() => data.onPickCanvaImage?.(id)}
              className="nodrag w-full py-1.5 px-2.5 rounded-lg bg-muted hover:bg-muted/80 border border-border text-xs text-foreground flex items-center justify-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{data.imageTitle || 'Choisir depuis Canva…'}</span>
            </button>
            <Handle
              type="source"
              position={Position.Right}
              id="out-IMAGE"
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
          </>
        )}

        {data.kind === 'inpaint-mask' && (
          <>
            <Handle
              type="target"
              position={Position.Left}
              id="in-IMAGE"
              className="!w-3 !h-3 !bg-muted-foreground !border-2 !border-background"
            />
            <div className="p-2.5 rounded-lg bg-muted/50 border border-border text-[11px] text-muted-foreground">
              {data.maskDataUrl ? (
                <div className="space-y-1.5">
                  <span className="text-foreground font-medium">Masque Inpaint prêt</span>
                  <img
                    src={data.maskDataUrl}
                    alt="Inpaint Mask"
                    className="w-full h-24 object-contain rounded bg-background border border-border"
                  />
                </div>
              ) : (
                <span>
                  Dessine un masque avec l&apos;outil <strong>Inpaint Brush</strong> dans la vue
                  Studio pour cibler une zone.
                </span>
              )}
            </div>
            <Handle
              type="source"
              position={Position.Right}
              id="out-MASK"
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
          </>
        )}

        {data.kind === 'generator' && (
          <>
            <Handle
              type="target"
              position={Position.Left}
              id="in-PROMPT"
              style={{ top: '28%' }}
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
            <Handle
              type="target"
              position={Position.Left}
              id="in-PRESET"
              style={{ top: '50%' }}
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
            <Handle
              type="target"
              position={Position.Left}
              id="in-IMAGE"
              style={{ top: '70%' }}
              className="!w-3 !h-3 !bg-muted-foreground !border-2 !border-background"
            />
            <Handle
              type="target"
              position={Position.Left}
              id="in-MASK"
              style={{ top: '86%' }}
              className="!w-3 !h-3 !bg-muted-foreground !border-2 !border-background"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] text-muted-foreground font-mono">
                Seed: {data.seed ?? 428104}
              </div>
              <button
                type="button"
                onClick={() => data.onRunSingleGenerator?.(id)}
                disabled={data.status === 'running'}
                className="nodrag flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-[11px] font-medium hover:opacity-90 disabled:opacity-50"
              >
                {data.status === 'running' ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Run…</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>Run Node</span>
                  </>
                )}
              </button>
            </div>

            {data.previewDataUrl ? (
              <div className="rounded-lg overflow-hidden border border-border bg-muted aspect-square">
                <img
                  src={data.previewDataUrl}
                  alt="Generator preview"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="py-8 rounded-lg border border-dashed border-border bg-muted/30 text-center text-[11px] text-muted-foreground">
                Prêt à générer (PROMPT + PRESET)
              </div>
            )}

            {data.lastDurationMs && (
              <div className="text-[10px] text-muted-foreground font-mono flex justify-between">
                <span>{data.lastRunnerUsed}</span>
                <span>{(data.lastDurationMs / 1000).toFixed(1)}s</span>
              </div>
            )}

            <Handle
              type="source"
              position={Position.Right}
              id="out-IMAGE"
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
          </>
        )}

        {data.kind === 'canva-output' && (
          <>
            <Handle
              type="target"
              position={Position.Left}
              id="in-IMAGE"
              className="!w-3 !h-3 !bg-foreground !border-2 !border-background"
            />
            {data.previewDataUrl ? (
              <div className="space-y-2">
                <div className="rounded-lg overflow-hidden border border-border bg-muted aspect-square">
                  <img
                    src={data.previewDataUrl}
                    alt="Canva Output"
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    data.previewDataUrl &&
                    data.onSendToCanva?.(data.previewDataUrl, data.prompt || 'Image Studio Output')
                  }
                  className="nodrag w-full py-1.5 px-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium flex items-center justify-center gap-1.5 hover:opacity-90"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save to Canva Library</span>
                </button>
              </div>
            ) : (
              <div className="py-8 rounded-lg border border-dashed border-border bg-muted/30 text-center text-[11px] text-muted-foreground">
                En attente de sortie IMAGE…
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
