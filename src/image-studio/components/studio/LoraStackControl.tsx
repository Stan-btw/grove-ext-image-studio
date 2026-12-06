import React from 'react';
import { Plus, X } from 'lucide-react';
import { inferCheckpointFamily, isLoraCompatibleWithFamily } from '../../model/generationProfiles';
import type { LocalModelEntry, LoraEntry } from '../../model/types';

interface LoraStackControlProps {
  loras: LoraEntry[];
  availableLoras: LocalModelEntry[];
  checkpoint: string;
  checkpoints: LocalModelEntry[];
  onChange: (next: LoraEntry[]) => void;
}

export const LoraStackControl: React.FC<LoraStackControlProps> = ({
  loras,
  availableLoras,
  checkpoint,
  checkpoints,
  onChange,
}) => {
  const ckptFamily = inferCheckpointFamily(checkpoint, checkpoints);
  const compatibleLoras = availableLoras.filter((l) => isLoraCompatibleWithFamily(l, ckptFamily));
  const otherLoras = availableLoras.filter((l) => !isLoraCompatibleWithFamily(l, ckptFamily));

  const handleAdd = () => {
    const used = new Set(loras.map((l) => l.name));
    const candidate =
      compatibleLoras.find((l) => !used.has(l.filename)) ??
      availableLoras.find((l) => !used.has(l.filename)) ??
      availableLoras[0];
    if (!candidate) return;
    onChange([...loras, { name: candidate.filename, strength: 1.0 }]);
  };

  const handleUpdate = (index: number, patch: Partial<LoraEntry>) => {
    onChange(loras.map((entry, idx) => (idx === index ? { ...entry, ...patch } : entry)));
  };

  const handleRemove = (index: number) => {
    onChange(loras.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-medium text-muted-foreground">
          LoRAs ({loras.length})
        </label>
        <button
          type="button"
          onClick={handleAdd}
          disabled={availableLoras.length === 0}
          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted hover:bg-muted/80 border border-border text-[10px] text-foreground disabled:opacity-40 transition-colors"
        >
          <Plus className="w-3 h-3" />
          <span>Ajouter</span>
        </button>
      </div>

      {loras.length === 0 ? (
        <div className="py-2 px-2.5 rounded-lg border border-dashed border-border bg-muted/20 text-[11px] text-muted-foreground">
          Aucun LoRA actif · clique sur « Ajouter » pour empiler styles ou sliders.
        </div>
      ) : (
        <div className="space-y-2">
          {loras.map((entry, index) => (
            <div
              key={`${entry.name}-${index}`}
              className="p-2 rounded-lg bg-muted/40 border border-border space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <select
                  value={entry.name}
                  onChange={(e) => handleUpdate(index, { name: e.target.value })}
                  className="flex-1 min-w-0 h-7 rounded-md bg-muted border border-border px-2 text-[11px] text-foreground"
                >
                  {!availableLoras.some((l) => l.filename === entry.name) && (
                    <option value={entry.name}>{entry.name}</option>
                  )}
                  {compatibleLoras.length > 0 && (
                    <optgroup label={`Compatibles (${ckptFamily.toUpperCase()})`}>
                      {compatibleLoras.map((l) => (
                        <option key={l.id} value={l.filename}>
                          {l.name} ({l.family.toUpperCase()})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherLoras.length > 0 && (
                    <optgroup label="Autres familles">
                      {otherLoras.map((l) => (
                        <option key={l.id} value={l.filename}>
                          {l.name} ({l.family.toUpperCase()})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="h-7 w-7 shrink-0 rounded-md bg-muted hover:bg-muted/80 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                  title="Retirer ce LoRA"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0.05}
                  max={1.5}
                  step={0.05}
                  value={entry.strength}
                  onChange={(e) => handleUpdate(index, { strength: Number(e.target.value) })}
                  className="flex-1 accent-primary"
                />
                <span className="w-8 text-right text-[10px] font-mono text-muted-foreground">
                  {entry.strength.toFixed(2)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
