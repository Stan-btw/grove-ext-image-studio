import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Code2, Copy, Plus, Check } from 'lucide-react';
import type {
  CreativeNodeData,
  CreativeNodeKind,
  LocalModelEntry,
  StudioFlowEdge,
  StudioFlowNode,
} from '../../model/types';
import { StudioCreativeNode } from './StudioCreativeNode';

interface WorkflowWorkspaceProps {
  nodes: StudioFlowNode[];
  edges: StudioFlowEdge[];
  onNodesChange: (changes: NodeChange<StudioFlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<StudioFlowEdge>[]) => void;
  onConnect: (connection: Connection) => void;
  onAddNode: (kind: CreativeNodeKind) => void;
  onUpdateNodeData: (nodeId: string, patch: Partial<CreativeNodeData>) => void;
  onRunSingleGenerator: (nodeId: string) => void;
  onPickCanvaImageForNode: (nodeId: string) => void;
  onSendDataUrlToCanva: (dataUrl: string, prompt: string) => void;
  checkpoints: LocalModelEntry[];
  loras: LocalModelEntry[];
  lastComfyWorkflowJson: Record<string, unknown> | null;
}

const NODE_PALETTE: Array<{ kind: CreativeNodeKind; label: string }> = [
  { kind: 'prompt', label: 'Prompt' },
  { kind: 'preset', label: 'Model Preset' },
  { kind: 'image-input', label: 'Canva Image' },
  { kind: 'inpaint-mask', label: 'Inpaint Mask' },
  { kind: 'generator', label: 'Generator' },
  { kind: 'canva-output', label: 'Canva Output' },
];

export const WorkflowWorkspace: React.FC<WorkflowWorkspaceProps> = ({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onAddNode,
  onUpdateNodeData,
  onRunSingleGenerator,
  onPickCanvaImageForNode,
  onSendDataUrlToCanva,
  checkpoints,
  loras,
  lastComfyWorkflowJson,
}) => {
  const [showJsonDrawer, setShowJsonDrawer] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const nodeTypes = useMemo(() => ({ creativeNode: StudioCreativeNode }), []);

  const enrichedNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          onUpdateNodeData,
          onRunSingleGenerator,
          onPickCanvaImage: onPickCanvaImageForNode,
          onSendToCanva: onSendDataUrlToCanva,
          availableCheckpoints: checkpoints,
          availableLoras: loras,
        },
      })),
    [
      nodes,
      onUpdateNodeData,
      onRunSingleGenerator,
      onPickCanvaImageForNode,
      onSendDataUrlToCanva,
      checkpoints,
      loras,
    ]
  );

  const handleCopyJson = () => {
    if (!lastComfyWorkflowJson) return;
    void navigator.clipboard?.writeText(JSON.stringify(lastComfyWorkflowJson, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1600);
  };

  return (
    <div className="relative flex-1 min-h-0 flex overflow-hidden bg-background">
      {/* Floating Semantic Node Palette Bar */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 p-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-md shadow-lg">
        <span className="px-2 text-[11px] font-medium text-muted-foreground">Ajouter nœud :</span>
        {NODE_PALETTE.map((item) => (
          <button
            key={item.kind}
            type="button"
            onClick={() => onAddNode(item.kind)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted/70 hover:bg-muted border border-border text-xs text-foreground transition-colors"
          >
            <Plus className="w-3 h-3 text-muted-foreground" />
            <span>{item.label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowJsonDrawer((v) => !v)}
          className={`ml-2 flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs transition-colors ${
            showJsonDrawer
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
          }`}
          title="Inspecter le graphe JSON compilé pour l'API ComfyUI"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Comfy API JSON</span>
        </button>
      </div>

      {/* React Flow Canvas */}
      <div className="flex-1 h-full">
        <ReactFlow
          nodes={enrichedNodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={22} size={1} />
          <Controls className="!bg-card !border-border !text-foreground" />
          <MiniMap
            className="!bg-card/90 !border !border-border !rounded-lg"
            maskColor="rgba(0, 0, 0, 0.45)"
          />
        </ReactFlow>
      </div>

      {/* Collapsible Compiled ComfyUI API JSON Inspector */}
      {showJsonDrawer && (
        <aside className="w-80 border-l border-border bg-card flex flex-col z-20">
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
            <span className="text-xs font-semibold text-foreground">
              ComfyUI Compiled API Graph
            </span>
            <button
              type="button"
              onClick={handleCopyJson}
              className="flex items-center gap-1 px-2 py-1 rounded bg-muted hover:bg-muted/80 border border-border text-[11px] text-foreground"
            >
              {copiedJson ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedJson ? 'Copié' : 'Copier'}</span>
            </button>
          </div>
          <pre className="flex-1 p-3 overflow-auto text-[11px] font-mono text-muted-foreground leading-relaxed">
            {lastComfyWorkflowJson
              ? JSON.stringify(lastComfyWorkflowJson, null, 2)
              : '// Lance une génération pour inspecter le payload JSON ComfyUI compilé.'}
          </pre>
        </aside>
      )}
    </div>
  );
};
