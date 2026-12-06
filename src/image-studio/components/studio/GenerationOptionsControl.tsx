import React from 'react';
import { Gauge, Layers, Zap } from 'lucide-react';
import {
  GENERATION_PROFILE_PRESETS,
  getGenerationProfilePreset,
} from '../../model/generationProfiles';
import type { GenerationProfile, StudioFormState } from '../../model/types';

interface GenerationOptionsControlProps {
  form: StudioFormState;
  spectrumAvailable: boolean;
  onUpdateForm: (patch: Partial<StudioFormState>) => void;
}

export const GenerationOptionsControl: React.FC<GenerationOptionsControlProps> = ({
  form,
  spectrumAvailable,
  onUpdateForm,
}) => {
  const handleSelectProfile = (profileId: Exclude<GenerationProfile, 'custom'>) => {
    const preset = getGenerationProfilePreset(profileId);
    const nextLoras =
      profileId === 'turbo-4step' && preset.defaultLora
        ? [{ name: preset.defaultLora, strength: 1.0 }]
        : form.loras.filter((l) => !l.name.toLowerCase().includes('4step'));

    onUpdateForm({
      generationProfile: profileId,
      lcmTurbo: profileId !== 'quality',
      steps: preset.steps,
      cfg: preset.cfg,
      sampler: preset.sampler,
      scheduler: preset.scheduler,
      loras: nextLoras,
      lora: nextLoras[0]?.name ?? 'none',
      loraStrength: nextLoras[0]?.strength ?? 1.0,
      useSpectrum: preset.steps < 8 ? false : form.useSpectrum,
    });
  };

  const activePreset = GENERATION_PROFILE_PRESETS.find((p) => p.id === form.generationProfile);
  const spectrumEligible = form.steps >= 8;

  return (
    <div className="space-y-3">
      {/* P1: Generation Profile Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Zap className="w-3 h-3" />
            <span>Profil de génération</span>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground">
            {form.sampler} / {form.scheduler}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {GENERATION_PROFILE_PRESETS.map((preset) => {
            const active = form.generationProfile === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectProfile(preset.id)}
                className={`py-1.5 px-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                }`}
                title={preset.description}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>
        {activePreset && (
          <p className="text-[10px] text-muted-foreground">{activePreset.description}</p>
        )}
      </div>

      {/* P2: Hires Pass */}
      <div className="p-2.5 rounded-lg bg-muted/40 border border-border space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Layers className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Hires Pass</span>
          </div>
          <input
            type="checkbox"
            checked={form.hires.enabled}
            onChange={(e) =>
              onUpdateForm({
                hires: { ...form.hires, enabled: e.target.checked },
              })
            }
            className="h-4 w-4 accent-primary rounded"
          />
        </div>
        {form.hires.enabled && (
          <div className="space-y-2 pt-1 border-t border-border/70">
            <div className="grid grid-cols-3 gap-1.5">
              {[1.25, 1.5, 2.0].map((scale) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => onUpdateForm({ hires: { ...form.hires, scale } })}
                  className={`py-1 rounded border text-[10px] font-mono transition-colors ${
                    Math.abs(form.hires.scale - scale) < 0.01
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/60 text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {scale}×
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex justify-between text-[10px] text-muted-foreground mb-0.5">
                  <span>Steps</span>
                  <span className="font-mono text-foreground">{form.hires.steps}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={20}
                  value={form.hires.steps}
                  onChange={(e) =>
                    onUpdateForm({
                      hires: { ...form.hires, steps: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-primary"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-muted-foreground mb-0.5">
                  <span>Denoise</span>
                  <span className="font-mono text-foreground">{form.hires.denoise.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.05}
                  value={form.hires.denoise}
                  onChange={(e) =>
                    onUpdateForm({
                      hires: { ...form.hires, denoise: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-primary"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* P4: Spectrum MOSS acceleration */}
      <div className="p-2.5 rounded-lg bg-muted/40 border border-border flex items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Gauge className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Spectrum MOSS</span>
          </div>
          <p className="text-[10px] text-muted-foreground">
            {!spectrumEligible
              ? 'Actif à partir de 8 steps (inutile en 4-step)'
              : spectrumAvailable
                ? 'Accélération ~2× · SLG étendu 0–1'
                : 'Custom node ComfyUI-Spectrum-MOSS absent (fallback auto)'}
          </p>
        </div>
        <input
          type="checkbox"
          checked={form.useSpectrum && spectrumEligible}
          disabled={!spectrumEligible}
          onChange={(e) => onUpdateForm({ useSpectrum: e.target.checked })}
          className="h-4 w-4 accent-primary rounded disabled:opacity-40"
        />
      </div>
    </div>
  );
};
