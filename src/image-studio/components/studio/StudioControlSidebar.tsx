import React from 'react';
import { Dices, FolderOpen, Lock, Sparkles, Trash2, Unlock } from 'lucide-react';
import {
  ASPECT_RATIO_PRESETS,
  COMMUNITY_RESOLUTION_PRESETS,
  MEGAPIXEL_PRESETS,
  findClosestAspectPreset,
  findClosestMegapixelPreset,
  formatMegapixels,
  resolutionFor,
} from '../../model/resolutionPresets';
import type { LocalModelEntry, LoraEntry, StudioFormState } from '../../model/types';
import { GenerationOptionsControl } from './GenerationOptionsControl';
import { LoraStackControl } from './LoraStackControl';

interface StudioControlSidebarProps {
  form: StudioFormState;
  onUpdateForm: (patch: Partial<StudioFormState>) => void;
  onEnhancePrompt: () => void;
  onOpenCanvaPicker: () => void;
  checkpoints: LocalModelEntry[];
  loras: LocalModelEntry[];
  spectrumAvailable?: boolean;
}

export const StudioControlSidebar: React.FC<StudioControlSidebarProps> = ({
  form,
  onUpdateForm,
  onEnhancePrompt,
  onOpenCanvaPicker,
  checkpoints,
  loras,
  spectrumAvailable = false,
}) => {
  const handleChangeLoras = (nextLoras: LoraEntry[]) => {
    onUpdateForm({
      loras: nextLoras,
      lora: nextLoras[0]?.name ?? 'none',
      loraStrength: nextLoras[0]?.strength ?? form.loraStrength,
    });
  };

  const handleAspectRatio = (ratio: number) => {
    const target = findClosestMegapixelPreset(form.width, form.height);
    onUpdateForm(resolutionFor(ratio, target.megapixels));
  };

  const handleMegapixels = (megapixels: number) => {
    const target = findClosestAspectPreset(form.width, form.height);
    onUpdateForm(resolutionFor(target.ratio, megapixels));
  };

  return (
    <aside className="w-80 shrink-0 border-r border-border bg-card/50 flex flex-col overflow-y-auto p-3.5 space-y-4">
      {/* Prompt Box */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Prompt Créatif
          </label>
          <button
            type="button"
            onClick={onEnhancePrompt}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted hover:bg-muted/80 border border-border text-[11px] text-foreground transition-colors"
            title="Enrichir le prompt avec des détails photographiques"
          >
            <Sparkles className="w-3 h-3" />
            <span>Enhance</span>
          </button>
        </div>
        <textarea
          rows={4}
          value={form.prompt}
          onChange={(e) => onUpdateForm({ prompt: e.target.value })}
          placeholder="Décris l'image à générer…"
          className="w-full rounded-lg bg-muted/60 border border-border p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
        />
        <input
          type="text"
          value={form.negativePrompt}
          onChange={(e) => onUpdateForm({ negativePrompt: e.target.value })}
          placeholder="Prompt négatif (blurry, watermark…)"
          className="w-full h-7 rounded-lg bg-muted/40 border border-border px-2.5 text-[11px] text-muted-foreground focus:text-foreground focus:outline-none"
        />
      </div>

      {/* Generation Profiles, Hires Pass & Spectrum */}
      <GenerationOptionsControl
        form={form}
        spectrumAvailable={spectrumAvailable}
        onUpdateForm={onUpdateForm}
      />

      {/* Model Checkpoint & Multi-LoRA Stack */}
      <div className="space-y-2.5 pt-1 border-t border-border">
        <div>
          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
            Modèle Local (Checkpoint)
          </label>
          <select
            value={form.checkpoint}
            onChange={(e) => onUpdateForm({ checkpoint: e.target.value })}
            className="w-full h-8 rounded-lg bg-muted border border-border px-2 text-xs text-foreground"
          >
            {checkpoints.length === 0 ? (
              <option value={form.checkpoint}>{form.checkpoint}</option>
            ) : (
              checkpoints.map((c) => (
                <option key={c.id} value={c.filename}>
                  {c.name} ({(c.sizeBytes / 1e9).toFixed(1)} GB · {c.family.toUpperCase()})
                </option>
              ))
            )}
          </select>
        </div>

        <LoraStackControl
          loras={form.loras}
          availableLoras={loras}
          checkpoint={form.checkpoint}
          checkpoints={checkpoints}
          onChange={handleChangeLoras}
        />
      </div>

      {/* Format: ratio + megapixels (ComfyUI ResolutionSelector equivalent) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium text-muted-foreground">Format</label>
          <span className="text-[10px] font-mono text-muted-foreground">
            {form.width} × {form.height} · {formatMegapixels(form.width, form.height)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {ASPECT_RATIO_PRESETS.map((preset) => {
            const active = findClosestAspectPreset(form.width, form.height).label === preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleAspectRatio(preset.ratio)}
                className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {MEGAPIXEL_PRESETS.map((preset) => {
            const active =
              findClosestMegapixelPreset(form.width, form.height).megapixels === preset.megapixels;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleMegapixels(preset.megapixels)}
                className={`py-1 px-1 rounded-md border text-[10px] font-medium transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {COMMUNITY_RESOLUTION_PRESETS.map((preset) => {
            const active = form.width === preset.width && form.height === preset.height;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateForm({ width: preset.width, height: preset.height })}
                className={`py-1 px-2 rounded-md border text-[10px] font-mono transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-muted-foreground">Plage native MOSS : 1–2 Mpx</p>
      </div>

      {/* Reference Image (Img2Img / Inpaint) */}
      <div className="space-y-1.5 pt-1 border-t border-border">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium text-muted-foreground">
            Image de référence (Img2Img / Inpaint)
          </label>
          {form.inputImage && (
            <button
              type="button"
              onClick={() =>
                onUpdateForm({
                  inputImage: undefined,
                  inputImageTitle: undefined,
                  maskDataUrl: undefined,
                })
              }
              className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-0.5"
            >
              <Trash2 className="w-3 h-3" />
              <span>Retirer</span>
            </button>
          )}
        </div>

        {form.inputImage ? (
          <div className="space-y-2 p-2 rounded-lg bg-muted/50 border border-border">
            <div className="flex items-center gap-2">
              <img
                src={form.inputImage}
                alt="Reference"
                className="w-12 h-12 rounded object-cover border border-border"
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-foreground truncate">
                  {form.inputImageTitle || 'Image active'}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  Denoise : {Math.round(form.denoise * 100)}%
                </div>
              </div>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={form.denoise}
              onChange={(e) => onUpdateForm({ denoise: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenCanvaPicker}
            className="w-full py-2 px-3 rounded-lg border border-dashed border-border bg-muted/30 hover:bg-muted/60 text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-2 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Choisir depuis Canva ou le Mac…</span>
          </button>
        )}
      </div>

      {/* Steps, CFG & Seed */}
      <div className="space-y-2.5 pt-1 border-t border-border">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
              <span>Steps</span>
              <span className="text-foreground font-mono">{form.steps}</span>
            </div>
            <input
              type="range"
              min={1}
              max={40}
              value={form.steps}
              onChange={(e) => onUpdateForm({ steps: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
              <span>CFG Scale</span>
              <span className="text-foreground font-mono">{form.cfg.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={15.0}
              step={0.2}
              value={form.cfg}
              onChange={(e) => onUpdateForm({ cfg: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex-1">
            <input
              type="number"
              value={form.seed}
              onChange={(e) => onUpdateForm({ seed: Number(e.target.value) || 0 })}
              className="w-full h-7 rounded-lg bg-muted border border-border px-2 text-xs font-mono text-foreground"
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateForm({ lockSeed: !form.lockSeed })}
            className={`h-7 px-2 rounded-lg border text-xs flex items-center gap-1 ${
              form.lockSeed
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-muted text-muted-foreground border-border'
            }`}
            title={form.lockSeed ? 'Seed verrouillée' : 'Verrouiller la seed'}
          >
            {form.lockSeed ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => onUpdateForm({ seed: Math.floor(Math.random() * 900000) + 100000 })}
            className="h-7 px-2 rounded-lg bg-muted hover:bg-muted/80 border border-border text-muted-foreground hover:text-foreground"
            title="Nouvelle seed aléatoire"
          >
            <Dices className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
