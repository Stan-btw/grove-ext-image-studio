import React, { useEffect, useRef, useState } from 'react';
import { Paintbrush, RotateCcw } from 'lucide-react';

interface InpaintMaskCanvasProps {
  width: number;
  height: number;
  maskDataUrl?: string;
  onChangeMask: (maskDataUrl: string | undefined) => void;
}

export const InpaintMaskCanvas: React.FC<InpaintMaskCanvasProps> = ({
  width,
  height,
  maskDataUrl,
  onChangeMask,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(32);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!maskDataUrl) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [maskDataUrl]);

  const paintAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(rect.width, 1);
    const scaleY = canvas.height / Math.max(rect.height, 1);
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const commitMask = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChangeMask(canvas.toDataURL('image/png'));
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChangeMask(undefined);
  };

  return (
    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
      <div className="flex items-center justify-between px-3 py-2 m-2 rounded-lg bg-card/90 border border-border backdrop-blur-md pointer-events-auto shadow-lg">
        <div className="flex items-center gap-2 text-xs text-foreground">
          <Paintbrush className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="font-medium">Pinceau Inpainting</span>
          <input
            type="range"
            min={8}
            max={96}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24 accent-primary"
          />
          <span className="text-[11px] text-muted-foreground">{brushSize}px</span>
        </div>
        <button
          type="button"
          onClick={handleClear}
          className="flex items-center gap-1 px-2 py-1 rounded bg-muted hover:bg-muted/80 text-[11px] text-foreground border border-border"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Effacer masque</span>
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseDown={(e) => {
          setIsDrawing(true);
          paintAt(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (!isDrawing) return;
          paintAt(e.clientX, e.clientY);
        }}
        onMouseUp={() => {
          if (!isDrawing) return;
          setIsDrawing(false);
          commitMask();
        }}
        onMouseLeave={() => {
          if (!isDrawing) return;
          setIsDrawing(false);
          commitMask();
        }}
        className="w-full h-full cursor-crosshair pointer-events-auto opacity-65"
      />
    </div>
  );
};
