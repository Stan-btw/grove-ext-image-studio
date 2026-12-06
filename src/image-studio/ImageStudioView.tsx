import React, { useCallback, useEffect, useState } from 'react';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import { useApplyTheme } from '../ui/useApplyTheme';
import { CanvaAssetPickerModal } from './components/CanvaAssetPickerModal';
import { ImageStudioTopBar } from './components/ImageStudioTopBar';
import { StudioWorkspace } from './components/studio/StudioWorkspace';
import { WorkflowWorkspace } from './components/workflow/WorkflowWorkspace';
import {
  createNodeByKind,
  INITIAL_STUDIO_FORM,
  WORKFLOW_TEMPLATES,
} from './model/defaultWorkflows';
import {
  applyStudioFormToNodes,
  compileWorkflowGraph,
  enhancePromptText,
  extractStudioFormFromNodes,
} from './model/graphCompiler';
import type {
  CreativeNodeData,
  CreativeNodeKind,
  ImageStudioEngineStatus,
  ImageStudioHistoryItem,
  ImageStudioRunnerKind,
  ImageStudioViewMode,
  StudioFlowEdge,
  StudioFlowNode,
  StudioFormState,
} from './model/types';

export const ImageStudioView: React.FC = () => {
  useApplyTheme();

  const [viewMode, setViewMode] = useState<ImageStudioViewMode>('studio');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(WORKFLOW_TEMPLATES[0].id);
  const [runner, setRunner] = useState<ImageStudioRunnerKind>('auto');
  const [engineStatus, setEngineStatus] = useState<ImageStudioEngineStatus | null>(null);
  const [startingComfy, setStartingComfy] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [form, setForm] = useState<StudioFormState>(INITIAL_STUDIO_FORM);
  const [nodes, setNodes] = useState<StudioFlowNode[]>(WORKFLOW_TEMPLATES[0].nodes);
  const [edges, setEdges] = useState<StudioFlowEdge[]>(WORKFLOW_TEMPLATES[0].edges);

  const [history, setHistory] = useState<ImageStudioHistoryItem[]>([]);
  const [activeGeneration, setActiveGeneration] = useState<ImageStudioHistoryItem | null>(null);
  const [lastComfyWorkflowJson, setLastComfyWorkflowJson] = useState<Record<
    string,
    unknown
  > | null>(null);

  const [canvaPickerOpen, setCanvaPickerOpen] = useState(false);
  const [canvaPickerTargetNodeId, setCanvaPickerTargetNodeId] = useState<string | null>(null);
  const [livePreviewDataUrl, setLivePreviewDataUrl] = useState<string | null>(null);
  const [progressInfo, setProgressInfo] = useState<string | null>(null);
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const refreshEngineStatus = useCallback(async () => {
    const status = await window.grove?.imageStudio?.getStatus?.();
    if (status) {
      setEngineStatus(status);
    }
  }, []);

  useEffect(() => {
    void refreshEngineStatus();
    const timer = setInterval(() => {
      void refreshEngineStatus();
    }, 10000);
    return () => clearInterval(timer);
  }, [refreshEngineStatus]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      const api = window.grove?.imageStudio;
      if (!api?.onProgress) return;
      try {
        const off = await api.onProgress((payload: any) => {
          if (cancelled) return;
          if (payload.kind === 'preview' && payload.data?.data_url) {
            setLivePreviewDataUrl(payload.data.data_url);
          } else if (payload.kind === 'progress_state') {
            const nodes = payload.data?.nodes;
            if (!nodes) return;
            const running = Object.values(nodes as Record<string, any>).filter(
              (node: any) => node.state === 'running' && Number(node.max) > 0
            );
            const active = running.sort((a: any, b: any) => b.value / b.max - a.value / a.max)[0];
            if (active) {
              const pct = Math.round((active.value / active.max) * 100);
              setProgressPercent(pct);
              setProgressInfo(
                `Étape ${Math.round(active.value)}/${Math.round(active.max)} · ${pct}%`
              );
            }
          } else if (payload.kind === 'progress') {
            const { value, max } = payload.data;
            if (Number(max) > 0) {
              const pct = Math.round((value / max) * 100);
              setProgressPercent(pct);
              setProgressInfo(`Étape ${Math.round(value)}/${Math.round(max)} · ${pct}%`);
            }
          } else if (payload.kind === 'executing' && payload.data?.node) {
            setProgressInfo(`Exécution du nœud ${payload.data.node}…`);
          }
        });
        if (cancelled) {
          off();
        } else {
          unlisten = off;
        }
      } catch {
        // ignore: preview events are best-effort
      }
    })();

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const handleUpdateForm = useCallback((patch: Partial<StudioFormState>) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      setNodes((currNodes) => applyStudioFormToNodes(currNodes, next));
      return next;
    });
  }, []);

  const handleViewModeChange = useCallback(
    (nextMode: ImageStudioViewMode) => {
      if (nextMode === 'studio') {
        setForm((prev) => extractStudioFormFromNodes(nodes, prev));
      } else {
        setNodes((curr) => applyStudioFormToNodes(curr, form));
      }
      setViewMode(nextMode);
    },
    [nodes, form]
  );

  const handleSelectTemplate = useCallback((templateId: string) => {
    const tpl = WORKFLOW_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setActiveTemplateId(tpl.id);
    setNodes(tpl.nodes);
    setEdges(tpl.edges);
    setForm((prev) => extractStudioFormFromNodes(tpl.nodes, prev));
  }, []);

  const handleUpdateNodeData = useCallback((nodeId: string, patch: Partial<CreativeNodeData>) => {
    setNodes((curr) => {
      const next = curr.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n));
      setForm((prevForm) => extractStudioFormFromNodes(next, prevForm));
      return next;
    });
  }, []);

  const handleNodesChange = useCallback((changes: NodeChange<StudioFlowNode>[]) => {
    setNodes((nds) => applyNodeChanges(changes, nds));
  }, []);

  const handleEdgesChange = useCallback((changes: EdgeChange<StudioFlowEdge>[]) => {
    setEdges((eds) => applyEdgeChanges(changes, eds));
  }, []);

  const handleConnect = useCallback((connection: Connection) => {
    setEdges((eds) => addEdge({ ...connection, animated: true }, eds));
  }, []);

  const handleAddNode = useCallback((kind: CreativeNodeKind) => {
    setNodes((curr) => [...curr, createNodeByKind(kind, curr.length)]);
  }, []);

  const handleToggleComfyServer = useCallback(async () => {
    if (!window.grove?.imageStudio) return;
    setStartingComfy(true);
    try {
      const status = engineStatus?.comfyOnline
        ? await window.grove.imageStudio.stopComfy()
        : await window.grove.imageStudio.startComfy();
      if (status) setEngineStatus(status);
    } catch (err) {
      setStatusBanner(err instanceof Error ? err.message : String(err));
    } finally {
      setStartingComfy(false);
    }
  }, [engineStatus?.comfyOnline]);

  const persistImageToCanva = useCallback(
    async (dataUrl: string, promptText: string, itemId?: string) => {
      try {
        const filename = `image-studio-${Date.now()}.png`;
        const asset = await window.grove?.canva?.importBytes?.(dataUrl, filename, 'image/png');
        if (!asset) return;

        const rawLib = (await window.grove?.canva?.loadLibrary?.()) as {
          version?: number;
          items?: unknown[];
          folders?: unknown[];
          smartFolders?: unknown[];
          boards?: unknown[];
        } | null;

        const now = Date.now();
        const newItem = {
          id: `item_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'image',
          title: promptText.slice(0, 56) || 'Image Studio Render',
          notes: `Generated in Grove Image Studio\nPrompt: ${promptText}`,
          assetPath: asset.assetPath,
          thumbPath: asset.thumbPath ?? undefined,
          filename: asset.filename,
          ext: asset.ext,
          mimeType: asset.mimeType,
          fileSize: asset.fileSize,
          width: asset.width ?? 512,
          height: asset.height ?? 512,
          sha256: asset.sha256,
          dominantColor: asset.dominantColor ?? '#27272a',
          palette: asset.palette?.length ? asset.palette : ['#27272a'],
          tags: ['image-studio', 'ai-generated'],
          folderIds: [],
          favorite: false,
          createdAt: now,
          updatedAt: now,
        };

        await window.grove?.canva?.saveLibrary?.({
          version: rawLib?.version ?? 2,
          items: [newItem, ...(rawLib?.items ?? [])],
          folders: rawLib?.folders ?? [],
          smartFolders: rawLib?.smartFolders ?? [],
          boards: rawLib?.boards ?? [],
        });

        if (itemId) {
          setHistory((prev) =>
            prev.map((h) => (h.id === itemId ? { ...h, savedToCanva: true } : h))
          );
          setActiveGeneration((prev) =>
            prev?.id === itemId ? { ...prev, savedToCanva: true } : prev
          );
        }
        setStatusBanner('Image enregistrée dans ta bibliothèque Canva (~/.grove/canva)');
        setTimeout(() => setStatusBanner(null), 3200);
      } catch (err) {
        setStatusBanner(
          `Erreur sauvegarde Canva : ${err instanceof Error ? err.message : String(err)}`
        );
      }
    },
    []
  );

  const runCompiledJobs = useCallback(
    async (targetGeneratorNodeId?: string) => {
      if (!window.grove?.imageStudio?.generate) return;
      setIsGenerating(true);
      setStatusBanner(null);
      setLivePreviewDataUrl(null);
      setProgressInfo('Démarrage de la génération…');
      setProgressPercent(null);

      let activeGeneratorNodeId: string | null = null;

      try {
        const syncedNodes = viewMode === 'studio' ? applyStudioFormToNodes(nodes, form) : nodes;
        const jobs = compileWorkflowGraph(syncedNodes, edges, runner, targetGeneratorNodeId);

        for (const job of jobs) {
          activeGeneratorNodeId = job.generatorNodeId;
          setNodes((curr) =>
            curr.map((n) =>
              n.id === job.generatorNodeId ? { ...n, data: { ...n.data, status: 'running' } } : n
            )
          );

          const res = await window.grove.imageStudio.generate(job.request);
          setLastComfyWorkflowJson(res.comfyWorkflow);

          const historyEntry: ImageStudioHistoryItem = {
            ...res,
            createdAt: Date.now(),
            prompt: job.request.prompt,
            negativePrompt: job.request.negativePrompt,
            checkpoint: job.request.checkpoint || form.checkpoint,
            lora: job.request.lora,
            steps: job.request.steps,
            cfg: job.request.cfg,
          };

          setHistory((prev) => [historyEntry, ...prev]);
          setActiveGeneration(historyEntry);
          setForm((prev) => ({ ...prev, seed: res.seed }));
          setLivePreviewDataUrl(null);
          setProgressInfo(null);
          setProgressPercent(null);

          setNodes((curr) =>
            curr.map((n) => {
              if (n.id === job.generatorNodeId) {
                return {
                  ...n,
                  data: {
                    ...n.data,
                    status: 'done',
                    seed: res.seed,
                    previewDataUrl: res.dataUrl,
                    lastDurationMs: res.durationMs,
                    lastRunnerUsed: res.runnerUsed,
                  },
                };
              }
              if (job.downstreamOutputNodeIds.includes(n.id)) {
                return {
                  ...n,
                  data: {
                    ...n.data,
                    previewDataUrl: res.dataUrl,
                    prompt: job.request.prompt,
                  },
                };
              }
              return n;
            })
          );
        }
      } catch (err) {
        setStatusBanner(err instanceof Error ? err.message : String(err));
        if (activeGeneratorNodeId) {
          const failedNodeId = activeGeneratorNodeId;
          setNodes((curr) =>
            curr.map((n) =>
              n.id === failedNodeId ? { ...n, data: { ...n.data, status: 'error' } } : n
            )
          );
        }
      } finally {
        setIsGenerating(false);
        setProgressPercent(null);
      }
    },
    [viewMode, nodes, form, edges, runner]
  );

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-hidden">
      <ImageStudioTopBar
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        activeTemplateId={activeTemplateId}
        onSelectTemplate={handleSelectTemplate}
        runner={runner}
        onRunnerChange={setRunner}
        engineStatus={engineStatus}
        startingComfy={startingComfy}
        onToggleComfyServer={handleToggleComfyServer}
        isGenerating={isGenerating}
        onRunGeneration={() => void runCompiledJobs()}
        onOpenCanvaPicker={() => {
          setCanvaPickerTargetNodeId(null);
          setCanvaPickerOpen(true);
        }}
      />

      {statusBanner && (
        <div className="px-4 py-1.5 bg-muted border-b border-border text-xs text-foreground flex items-center justify-between">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-muted-foreground hover:text-foreground text-[11px]"
          >
            Fermer
          </button>
        </div>
      )}

      {viewMode === 'studio' ? (
        <StudioWorkspace
          form={form}
          onUpdateForm={handleUpdateForm}
          onEnhancePrompt={() => handleUpdateForm({ prompt: enhancePromptText(form.prompt) })}
          onOpenCanvaPicker={() => {
            setCanvaPickerTargetNodeId(null);
            setCanvaPickerOpen(true);
          }}
          checkpoints={engineStatus?.checkpoints ?? []}
          loras={engineStatus?.loras ?? []}
          spectrumAvailable={Boolean(engineStatus?.spectrumAvailable)}
          history={history}
          activeGeneration={activeGeneration}
          livePreviewDataUrl={livePreviewDataUrl}
          progressInfo={progressInfo}
          progressPercent={progressPercent}
          isGenerating={isGenerating}
          onSelectHistoryItem={setActiveGeneration}
          onSendToCanva={(item) => void persistImageToCanva(item.dataUrl, item.prompt, item.id)}
          onSwitchToWorkflow={() => handleViewModeChange('workflow')}
        />
      ) : (
        <WorkflowWorkspace
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={handleConnect}
          onAddNode={handleAddNode}
          onUpdateNodeData={handleUpdateNodeData}
          onRunSingleGenerator={(nodeId) => void runCompiledJobs(nodeId)}
          onPickCanvaImageForNode={(nodeId) => {
            setCanvaPickerTargetNodeId(nodeId);
            setCanvaPickerOpen(true);
          }}
          onSendDataUrlToCanva={(dataUrl, promptText) =>
            void persistImageToCanva(dataUrl, promptText)
          }
          checkpoints={engineStatus?.checkpoints ?? []}
          loras={engineStatus?.loras ?? []}
          lastComfyWorkflowJson={lastComfyWorkflowJson}
        />
      )}

      <CanvaAssetPickerModal
        open={canvaPickerOpen}
        onClose={() => setCanvaPickerOpen(false)}
        onSelectImage={(imageSrc, title) => {
          if (canvaPickerTargetNodeId) {
            handleUpdateNodeData(canvaPickerTargetNodeId, {
              imageSrc,
              imageTitle: title,
            });
          } else {
            handleUpdateForm({
              inputImage: imageSrc,
              inputImageTitle: title,
            });
          }
        }}
      />
    </div>
  );
};

export default ImageStudioView;
