import React, { useEffect, useState } from 'react';
import { FolderOpen, Image as ImageIcon, Upload, X } from 'lucide-react';

export interface CanvaLibraryImageOption {
  id: string;
  title: string;
  assetPath?: string;
  thumbPath?: string;
  previewUrl?: string;
}

interface CanvaAssetPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelectImage: (imageSrc: string, title: string) => void;
}

export const CanvaAssetPickerModal: React.FC<CanvaAssetPickerModalProps> = ({
  open,
  onClose,
  onSelectImage,
}) => {
  const [items, setItems] = useState<CanvaLibraryImageOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);

    async function loadCanvaImages() {
      try {
        const raw = (await window.grove?.canva?.loadLibrary?.()) as {
          items?: Array<{
            id: string;
            kind?: string;
            title?: string;
            assetPath?: string;
            thumbPath?: string;
            imageData?: string;
          }>;
        } | null;

        const list = (raw?.items ?? []).filter(
          (it) => it.kind === 'image' && (it.assetPath || it.imageData)
        );

        const resolved: CanvaLibraryImageOption[] = [];
        for (const item of list.slice(0, 24)) {
          let previewUrl = item.imageData;
          if (!previewUrl && (item.thumbPath || item.assetPath)) {
            const target = item.thumbPath || item.assetPath || '';
            previewUrl =
              (await window.grove?.readImageDataUrl?.(target).catch(() => null)) ?? undefined;
          }
          resolved.push({
            id: item.id,
            title: item.title || 'Canva Image',
            assetPath: item.assetPath,
            thumbPath: item.thumbPath,
            previewUrl,
          });
        }
        if (!cancelled) setItems(resolved);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadCanvaImages();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const handlePickDiskFile = async () => {
    const paths = (await window.grove?.canva?.pickFiles?.()) ?? [];
    if (paths.length > 0) {
      const firstPath = paths[0];
      const name = firstPath.split('/').pop() || 'Image locale';
      const dataUrl = await window.grove?.readImageDataUrl?.(firstPath).catch(() => null);
      onSelectImage(dataUrl || firstPath, name);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-6">
      <div className="w-full max-w-2xl rounded-xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">
              Choisir une image de référence (Canva ou Disque)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePickDiskFile}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Parcourir le Mac…</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              Chargement de la bibliothèque Canva…
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <FolderOpen className="w-8 h-8 text-muted-foreground mx-auto opacity-60" />
              <p className="text-xs text-muted-foreground">
                Aucune image trouvée dans ta bibliothèque Canva (~/.grove/canva).
              </p>
              <button
                type="button"
                onClick={handlePickDiskFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted border border-border text-xs text-foreground hover:bg-muted/80"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importer un fichier image depuis le Finder</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectImage(item.previewUrl || item.assetPath || '', item.title);
                    onClose();
                  }}
                  className="group flex flex-col rounded-lg border border-border bg-muted/40 overflow-hidden hover:border-foreground/50 transition-all text-left"
                >
                  <div className="aspect-square w-full bg-muted flex items-center justify-center overflow-hidden">
                    {item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="px-2 py-1.5 text-[11px] text-foreground truncate">
                    {item.title}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
