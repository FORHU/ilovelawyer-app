import React, { useState, useCallback, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import ReactDOM from 'react-dom';
import { useTheme } from 'next-themes';
import ReactFlow, {
  useNodesState,
  useEdgesState,
  Background,
  Edge,
  Node,
  ReactFlowProvider,
  useReactFlow,
  useNodesInitialized,
  useStoreApi,
  getRectOfNodes,
  getTransformForBounds
} from 'reactflow';
import 'reactflow/dist/style.css';
import { motion, AnimatePresence } from 'framer-motion';
import { Layout, Maximize, Check, Save, RotateCcw, Trash2, Plus, Minus, Target, X, Box, Monitor, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MindMapProps, MindMapItem } from './types';
import { MIND_MAP_CHROME, MIND_MAP_LIMITS, MIND_MAP_THEME, mindMapGridColor, fixedNodeDescription } from './constants';
import ReactMarkdown from 'react-markdown';
import { CustomNode } from './custom-node';
import { reconcileCollapsedIds, countDescendants, collapseBelowLevel, treeDepth, treeHasChecks } from './collapse';
import { buildMindMapGraph, MIND_MAP_PERF_THRESHOLD, type MindMapLayout } from './layout';
import { NodeEditor } from './node-editor';
import { NodeEvidence } from './node-evidence';
import type { MindMapEditRequest } from './types';
import type { MindMap3DHandle, MindMap3DProps } from './mind-map-3d';
import { Toaster } from '@workspace/ui/components/sonner';

const MindMap3D = dynamic(() => import('./mind-map-3d').then(m => m.MindMap3D), {
  ssr: false,
  loading: () => (
    <div className={MIND_MAP_CHROME.loading3d}>
      Loading mind map...
    </div>
  ),
}) as React.ForwardRefExoticComponent<MindMap3DProps & React.RefAttributes<MindMap3DHandle>>;

/** Levels open when a map is first shown (root = 0) — `'all'` shows every node; the user folds
 * from there. Saved with the collapse state (`collapseDefault`), so a map whose fold was seeded
 * under a different default is re-seeded once when this changes. */
const DEFAULT_VISIBLE_LEVELS: number | 'all' = 'all';

/** Lowest zoom an automatic fit may land on: below it node labels can't be read. A full case map
 * (60+ points) fitted into a normal Terminal pane went far under it (R v Doyle QA). */
const READABLE_FIT_ZOOM = 0.45;
const FIT_PADDING = 0.05;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 1.5;

const nodeTypes = {
  custom: CustomNode,
};

const getInitialNodes = (): Node[] => {
  return [
    {
      id: 'root',
      type: 'custom',
      data: {
        label: 'Case Analysis',
        description: fixedNodeDescription({ isRoot: true }),
        isRoot: true,
        color: '#722f37',
        className: MIND_MAP_THEME.rootClass,
      },
      position: { x: 0, y: 0 },
    },
  ];
};

/** Where a node sits in the tree `data` — for the detail panel's "Generate more" button, which has
 * to work the same for a 2D and a 3D click (3D nodes aren't React Flow nodes). */
function locateTreeNode(root: MindMapItem, id: string | null): { item: MindMapItem; depth: number } | null {
  if (!root || !id) return null;
  const walk = (item: MindMapItem, depth: number): { item: MindMapItem; depth: number } | null => {
    if (item?.id === id) return { item, depth };
    for (const child of item?.children || item?.items || item?.nodes || item?.subnodes || item?.branches || item?.subitems || []) {
      const hit = walk(child, depth + 1);
      if (hit) return hit;
    }
    return null;
  };
  return walk(root, 0);
}

function MindMapInner({ rootTitle: rootTitleProp, data, consultationId, isStale, staleDetail, regenerating, regeneratingLabel: regeneratingLabelProp, onRegenerate, expansion, documentNames }: MindMapProps) {
  const { t } = useTranslation('case-portfolio');
  const rootTitle = rootTitleProp ?? t('mindMapControls.defaultRootTitle');
  const regeneratingLabel = regeneratingLabelProp ?? t('mindMapControls.regenerating');
  // React Flow's default edge label ("Edge from <id> to <id>") reads out internal node ids; name
  // the two nodes instead, in the display language.
  const labelEdges = useCallback((graphNodes: Node[], graphEdges: Edge[]): Edge[] => {
    const labelOf = (id: string) => {
      const label = graphNodes.find((n) => n.id === id)?.data?.label;
      return typeof label === 'string' && label.trim() ? label : id;
    };
    return graphEdges.map((e) => ({ ...e, ariaLabel: t('mindMapControls.edgeLabel', { from: labelOf(e.source), to: labelOf(e.target) }) }));
  }, [t]);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === 'dark';

  const [layout, setLayout] = useState<MindMapLayout>('horizontal');
  const [nodes, setNodes, onNodesChange] = useNodesState(getInitialNodes());
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [is3D, setIs3D] = useState(false);
  const mindMap3DRef = useRef<MindMap3DHandle>(null);
  const [isLayoutMenuOpen, setIsLayoutMenuOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [playingAudio, setPlayingAudio] = useState<any>(null);
  // Holds enriched data from 3D click (description, media) since 3D is outside React Flow
  const [selected3DNodeData, setSelected3DNodeData] = useState<any>(null);

  const { fitView, zoomIn, zoomOut, getNodes, setViewport } = useReactFlow();
  const flowStore = useStoreApi();
  const nodesInitialized = useNodesInitialized();

  // The automatic fit (first show, resize, reset): the whole map when it fits at a readable zoom,
  // else the root and its headings — readable, with the points running off to be panned to. The
  // toolbar's fit button stays a full overview.
  const fitReadable = useCallback(() => {
    const all = getNodes();
    const { width, height } = flowStore.getState();
    if (all.length && width && height) {
      const [, , zoom] = getTransformForBounds(getRectOfNodes(all), width, height, MIN_ZOOM, MAX_ZOOM, FIT_PADDING);
      if (zoom < READABLE_FIT_ZOOM) {
        const top = all.filter((n) => (n.data?.depth ?? 0) <= 1);
        fitView({ nodes: top.map((n) => ({ id: n.id })), padding: 0.15, maxZoom: 1, duration: 800 });
        return;
      }
    }
    fitView({ padding: FIT_PADDING, duration: 800 });
  }, [getNodes, flowStore, fitView]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [slots, setSlots] = useState<({ nodes: Node[], edges: Edge[] } | null)[]>(Array(3).fill(null));

  const localStorageKey = `mind_map:${consultationId ?? 'unscoped'}`;

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  // True until this map's collapse state is settled — either the user's own, restored from the
  // cache, or the default below. Only a settled state is written back, so an empty set persisted
  // before the default lands can't later pass for "the user expanded everything".
  const [collapseDefaultPending, setCollapseDefaultPending] = useState(false);

  // True once the user has changed part of the map in place (fold/unfold a node, Expand with AI,
  // add a point). While set, the auto-fit effect below doesn't refit when the node count changes,
  // so their zoom and position stay put — only their own zoom/fit actions move the view. Cleared
  // when the map is a new picture that should be fitted: another case, a new layout, "Show
  // levels", or a regenerate. A ref, not state: it must not itself trigger a re-render or a fit.
  const keepViewportRef = useRef(false);

  // Re-seeds from the *new* key's cache whenever localStorageKey changes — not just on mount —
  // since this component isn't remounted when the caller swaps consultationId (e.g. Studio's
  // thread switch), so a lazy useState initializer alone would leave stale collapse state
  // hanging around from the previous consultation.
  useEffect(() => {
    keepViewportRef.current = false;
    try {
      const cached = localStorage.getItem(localStorageKey);
      const parsed = cached ? JSON.parse(cached) : null;
      if (
        parsed?.collapseSettled &&
        Array.isArray(parsed.collapsedIds) &&
        (parsed.collapseDefault ?? 2) === DEFAULT_VISIBLE_LEVELS
      ) {
        setCollapsedIds(new Set(parsed.collapsedIds));
        setCollapseDefaultPending(false);
        return;
      }
    } catch {
      // fall through to the default
    }
    setCollapsedIds(new Set());
    setCollapseDefaultPending(true);
  }, [localStorageKey]);

  // First time this map is shown here: open with every node visible. The Structure menu's
  // "Show levels" and each node's toggle fold it down.
  useEffect(() => {
    if (!collapseDefaultPending || !data || typeof data !== 'object') return;
    // Has to wait for `data`, which can arrive after the cache check above — same one-shot
    // seeding as that effect, not a render loop (it clears its own trigger).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsedIds(DEFAULT_VISIBLE_LEVELS === 'all' ? new Set() : collapseBelowLevel(data, DEFAULT_VISIBLE_LEVELS));
    setCollapseDefaultPending(false);
  }, [collapseDefaultPending, data]);

  // A regenerate replaces the whole map: fit the new one when it lands.
  useEffect(() => {
    if (regenerating) keepViewportRef.current = false;
  }, [regenerating]);

  const mapDepth = useMemo(() => treeDepth(data), [data]);
  const showLevels = useCallback((level: number | null) => {
    // A whole-map fold from the Structure menu, not a single node: fit the result.
    keepViewportRef.current = false;
    setCollapsedIds(level === null ? new Set() : collapseBelowLevel(data, level));
    setCollapseDefaultPending(false);
    setIsLayoutMenuOpen(false);
  }, [data]);

  // Folding or unfolding a node re-lays out the map, so an open details card would float over
  // a node that has moved (or is now hidden) — close it. No refit, unlike handleCloseDetails:
  // the user is working on this part of the map, so the view stays where it is.
  const handleToggleCollapse = useCallback((id: string) => {
    keepViewportRef.current = true;
    setSelectedNodeId(null);
    setSelected3DNodeData(null);
    setPlayingAudio(null);
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  // "Expand with AI" (see MindMapExpansion). Limits per the Map expansion limits decision: no
  // button on the root (its five branches are fixed) or on a node at the last level; disabled
  // for the whole map once it holds MIND_MAP_LIMITS.maxNodes nodes.
  const totalNodes = useMemo(() => (data && typeof data === 'object' ? 1 + countDescendants(data) : 0), [data]);
  const expandState = useCallback(
    (node: { id: string; isRoot?: boolean; depth: number }) => {
      if (!expansion || node.isRoot || node.depth >= MIND_MAP_LIMITS.maxDepth) return null;
      const busy = expansion.expandingNodeIds.has(node.id);
      const atNodeCap = totalNodes >= MIND_MAP_LIMITS.maxNodes;
      const hint = atNodeCap
        ? t('mindMapExpand.limitNodes', { max: MIND_MAP_LIMITS.maxNodes })
        : expansion.disabledReason;
      return { busy, disabled: busy || Boolean(hint), hint };
    },
    [expansion, totalNodes, t],
  );

  // After a successful expand: open the node (it may have been collapsed) and bring its new
  // children into view once they've been laid out.
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const handleExpandNode = useCallback(async (id: string) => {
    if (!expansion) return;
    const ok = await expansion.expand(id);
    if (!ok) return;
    // Only the focus on the new children below moves the view, not a whole-map refit.
    keepViewportRef.current = true;
    setCollapsedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setPendingFocusId(id);
  }, [expansion]);

  // Regenerate replaces the whole map, expansions included — say so first. Inline (not a
  // dialog) so it still shows when the map is in the browser's native fullscreen.
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const requestRegenerate = useCallback(() => {
    if (!onRegenerate) return;
    if (expansion && expansion.expandedCount > 0) setConfirmRegenerate(true);
    else onRegenerate();
  }, [expansion, onRegenerate]);

  const toggleFullScreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err: any) => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelectedNodeId(null);
    setSelected3DNodeData(null);
    setPlayingAudio(null);
    if (is3D) {
      mindMap3DRef.current?.recenter();
    } else {
      fitReadable();
    }
  }, [is3D, fitReadable]);

  // Esc closes the details card. Left alone while typing in one of its fields (the editor's
  // inputs handle their own Esc), and while the regenerate warning is up.
  useEffect(() => {
    if (!selectedNodeId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || confirmRegenerate) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      handleCloseDetails();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, confirmRegenerate, handleCloseDetails]);

  // In native fullscreen the browser takes Esc to exit fullscreen and the page never sees it. While
  // the card is open, Keyboard Lock (Chromium only) hands a tap of Esc to the page instead, so it
  // closes the card first; holding Esc still exits fullscreen. Other browsers ignore this and keep
  // their default.
  useEffect(() => {
    const keyboard = (navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
    if (!isFullScreen || !selectedNodeId || !keyboard?.lock) return;
    keyboard.lock(['Escape']).catch(() => {});
    return () => keyboard.unlock?.();
  }, [isFullScreen, selectedNodeId]);

  // The details card's CSS max-height is a share of the map's own box, but that box can run past
  // what's actually on screen — Studio gives the map a 320px minimum height, so in a short window
  // its bottom sits below the window, and a long card got cut off there with no scrollbar (it
  // still "fit" the box). This caps the card at whatever is visible below its top: the window, or
  // any clipping ancestor, whichever ends first. Only for the top-anchored card (md up); the
  // bottom sheet below md grows upward from the map's bottom edge instead.
  const [detailMaxHeight, setDetailMaxHeight] = useState<number | null>(null);
  const fitDetailCard = useCallback(() => {
    const container = containerRef.current;
    const card = container?.querySelector<HTMLElement>('[data-mind-map-detail]');
    if (!container || !card || getComputedStyle(card).top === 'auto') {
      setDetailMaxHeight(null);
      return;
    }
    // In native fullscreen the map is the whole screen; its page ancestors no longer clip it.
    const stopAt = document.fullscreenElement;
    let bottom = window.innerHeight;
    for (let el: HTMLElement | null = container; el; el = el.parentElement) {
      if (getComputedStyle(el).overflowY !== 'visible') bottom = Math.min(bottom, el.getBoundingClientRect().bottom);
      if (el === stopAt) break;
    }
    // offsetTop, not the card's own rect: its entrance animation moves it with a transform.
    const top = container.getBoundingClientRect().top + card.offsetTop;
    const margin = 16;
    const next = Math.max(160, Math.floor(bottom - top - margin));
    setDetailMaxHeight((prev) => (prev === next ? prev : next));
  }, []);
  useLayoutEffect(() => {
    if (!selectedNodeId) return;
    fitDetailCard();
    window.addEventListener('resize', fitDetailCard);
    // Capture: a scrolling ancestor (the page, a workspace pane) moves the visible bottom too.
    window.addEventListener('scroll', fitDetailCard, true);
    const observer = new ResizeObserver(fitDetailCard);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => {
      window.removeEventListener('resize', fitDetailCard);
      window.removeEventListener('scroll', fitDetailCard, true);
      observer.disconnect();
    };
  }, [selectedNodeId, isFullScreen, fitDetailCard]);

  // Frames a clicked 2D node beside the details card, in the part of the canvas the card doesn't
  // cover (same idea as MindMap3D's focusCameraOn) — not the centre of the whole canvas, which put
  // it under the card in a narrow pane.
  const flowWrapperRef = useRef<HTMLDivElement>(null);
  const focusNode = useCallback((node: Node) => {
    // Waits a frame so the card (rendered by this same click) can be measured.
    requestAnimationFrame(() => {
      const wrapper = flowWrapperRef.current;
      const width = node.width ?? 0;
      const height = node.height ?? 0;
      if (!wrapper || !width || !height) {
        fitView({ nodes: [node], duration: 1000, padding: 0.6 });
        return;
      }
      const w = wrapper.getBoundingClientRect();
      const card = containerRef.current?.querySelector('[data-mind-map-detail]')?.getBoundingClientRect();
      const margin = 24;
      let coveredX = 0;
      let coveredY = 0;
      if (card) {
        if (card.width < w.width * 0.8) coveredX = Math.max(0, w.right - card.left + margin);
        else coveredY = Math.max(0, w.bottom - card.top + margin);
      }
      // Card covers nearly everything (very narrow canvas) — nowhere beside it to frame the node.
      if (w.width - coveredX < 160) coveredX = 0;
      if (w.height - coveredY < 120) coveredY = 0;
      const freeW = w.width - coveredX;
      const freeH = w.height - coveredY;
      // Same zoom fitView's padding 0.6 gives, worked out against the free area.
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(freeW / (width * 1.6), freeH / (height * 1.6))));
      const pos = node.positionAbsolute ?? node.position;
      const cx = pos.x + width / 2;
      const cy = pos.y + height / 2;
      // Where the node's centre lands on screen: centred in the free area by default, but with the
      // card on the right it's pulled over to sit just left of the card and level with it, so the
      // two read as a pair rather than with half the canvas between them.
      let screenX = freeW / 2;
      let screenY = freeH / 2;
      if (card && coveredX > 0) {
        const halfW = (width * zoom) / 2;
        const halfH = (height * zoom) / 2;
        screenX = Math.max(freeW / 2, freeW - margin - halfW);
        const cardMidY = (card.top + card.bottom) / 2 - w.top;
        screenY = Math.min(Math.max(cardMidY, halfH + margin), w.height - halfH - margin);
      }
      setViewport({ x: screenX - cx * zoom, y: screenY - cy * zoom, zoom }, { duration: 1000 });
    });
  }, [fitView, setViewport]);


  // Reconciles collapse state against a freshly-generated tree: node ids that persisted keep
  // their collapsed/expanded state, ids no longer present (including brand-new ones from a
  // regenerate) drop out and default to expanded. Deliberately scoped to `data` alone — must
  // not re-run on a layout switch or a collapse toggle, only on an actual new/regenerated tree.
  useEffect(() => {
    if (!data) return;
    setCollapsedIds((prev) => reconcileCollapsedIds(prev, data));
  }, [data]);

  useEffect(() => {
    if (data && typeof data === 'object' && Object.keys(data).length > 0) {
      const { nodes: newNodes, edges: builtEdges } = buildMindMapGraph(data, layout, collapsedIds, rootTitle);
      const newEdges = labelEdges(newNodes, builtEdges);
      setNodes(newNodes);
      setEdges(newEdges);

      // Persist the state to survive refreshes
      try {
        localStorage.setItem(
          localStorageKey,
          JSON.stringify({
            nodes: newNodes,
            edges: newEdges,
            data,
            collapsedIds: [...collapsedIds],
            collapseSettled: !collapseDefaultPending,
            collapseDefault: DEFAULT_VISIBLE_LEVELS,
          }),
        );
      } catch (e) {
        console.error('Failed to persist map data:', e);
      }
    } else {
      // Re-access data from persistence if prop is missing on refresh
      try {
        const cached = localStorage.getItem(localStorageKey);
        if (cached) {
          const { nodes: oldNodes, edges: oldEdges } = JSON.parse(cached);
          if (oldNodes?.length > 0) {
            setNodes(oldNodes);
            setEdges(oldEdges);
          }
        }
      } catch (e) {
        console.error('Failed to recover map data:', e);
      }
    }
  }, [data, layout, collapsedIds, collapseDefaultPending, rootTitle, setNodes, setEdges, localStorageKey, labelEdges]);

  const handleLayoutChange = (newLayout: MindMapLayout) => {
    // A new layout is a new picture of the map: always refit it.
    keepViewportRef.current = false;
    setLayout(newLayout);
    setIsLayoutMenuOpen(false);
  };

  const resetLayout = useCallback(() => {
    setSelectedNodeId(null);
    if (is3D) {
      mindMap3DRef.current?.recenter();
      return;
    }
    if (data && typeof data === 'object' && Object.keys(data).length > 0) {
      const { nodes: newNodes, edges: builtEdges } = buildMindMapGraph(data, layout, collapsedIds, rootTitle);
      setNodes(newNodes);
      setEdges(labelEdges(newNodes, builtEdges));
      setTimeout(fitReadable, 100);
    }
  }, [data, layout, collapsedIds, rootTitle, setNodes, setEdges, fitReadable, is3D, labelEdges]);

  const saveToSlot = (idx: number) => {
    setSlots(prev => {
      const next = [...prev];
      next[idx] = {
        nodes: JSON.parse(JSON.stringify(nodes)),
        edges: JSON.parse(JSON.stringify(edges))
      };
      return next;
    });
  };

  const loadFromSlot = (idx: number) => {
    const slot = slots[idx];
    if (slot) {
      setNodes(slot.nodes);
      setEdges(slot.edges);
      setTimeout(fitReadable, 100);
    }
  };

  const deleteSlot = (idx: number) => {
    setSlots(prev => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
  };

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const applyFitView = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(fitReadable, 100);
    };

    if (nodesInitialized && nodes.length > 0) {
      // Not cleared here: React Flow takes in the new nodes a render later and measures them after
      // that, so one change can run this effect several times.
      if (!keepViewportRef.current) {
        // Initial fit with slightly larger delay to ensure DOM is ready
        timeoutId = setTimeout(fitReadable, 150);
      }

      // Listen to window resizes and any changes to layout wrappers
      window.addEventListener('resize', applyFitView);
    }

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', applyFitView);
    };
  }, [nodesInitialized, nodes.length, layout, fitReadable]);

  useEffect(() => {
    if (!pendingFocusId || is3D) return;
    const ids = [pendingFocusId, ...edges.filter((e) => e.source === pendingFocusId).map((e) => e.target)];
    if (ids.length < 2) return;
    const timer = setTimeout(() => {
      fitView({ nodes: ids.map((id) => ({ id })), padding: 0.3, duration: 800 });
      setPendingFocusId(null);
    }, 150);
    return () => clearTimeout(timer);
  }, [edges, pendingFocusId, is3D, fitView]);


  // "Highlight points to review": everything Jev didn't flag fades back. Offered only once
  // something on this map has been checked.
  const [highlightReview, setHighlightReview] = useState(false);
  const hasChecks = useMemo(() => treeHasChecks(data), [data]);

  // A flagged point names the document it cites ("Not found in Termination letter, p. 2"), not
  // "the case data" — on the case map every point below the headings cites one. The generic
  // case-data wording is left only for a point with no citation at all (a chat map).
  const reviewLabelFor = useCallback(
    (d: { reviewVerdict?: string | null; reviewByCase?: boolean; reviewDocumentId?: string | null; reviewPage?: number | null }) => {
      const name = d.reviewDocumentId ? documentNames?.[d.reviewDocumentId] : undefined
      const source = name ? [name, d.reviewPage ? t('mindMapCheck.page', { page: d.reviewPage }) : ''].filter(Boolean).join(', ') : null
      if (d.reviewVerdict === 'CONTRADICTED') {
        return source ? t('mindMapCheck.contradictedBy', { source }) : t(d.reviewByCase ? 'mindMapCheck.contradictedByCase' : 'mindMapCheck.contradicted')
      }
      return d.reviewVerdict === 'SOURCE_REMOVED' ? t('mindMapCheck.sourceRemoved') : undefined
    },
    [documentNames, t],
  )

  const nodesWithCallbacks = useMemo(() => {
    return nodes.map(node => {
      // On the canvas the button only sits on nodes that are leaves or that the AI flagged as
      // having more — any other node can still be expanded from its detail panel.
      const state = expandState({ id: node.id, isRoot: node.data.isRoot, depth: node.data.depth ?? 0 });
      const expand = state && (node.data.childCount === 0 || node.data.hasMore)
        ? { ...state, label: t('mindMapExpand.button') }
        : null;
      return {
        ...node,
        data: {
          ...node.data,
          id: node.id,
          onToggleCollapse: handleToggleCollapse,
          onExpand: handleExpandNode,
          expand,
          isSelected: node.id === selectedNodeId,
          reviewLabel: reviewLabelFor(node.data),
          dimmed: highlightReview && hasChecks && !node.data.isRoot && !node.data.reviewVerdict,
        }
      };
    });
  }, [nodes, handleToggleCollapse, handleExpandNode, expandState, selectedNodeId, highlightReview, hasChecks, t, reviewLabelFor]);

  const selectedTreeNode = useMemo(() => locateTreeNode(data, selectedNodeId), [data, selectedNodeId]);

  // Saved edits come back as a new `data`; move the panel/canvas to the node the edit is about.
  const handleEditSaved = useCallback((edit: MindMapEditRequest) => {
    if (edit.op === 'delete') {
      handleCloseDetails();
      return;
    }
    if (edit.op === 'rename') {
      setSelected3DNodeData((prev: any) => (prev ? { ...prev, label: edit.label, description: edit.description ?? prev.description } : prev));
      return;
    }
    // add: open the parent (it may be collapsed) and bring the new point into view.
    keepViewportRef.current = true;
    setCollapsedIds((prev) => {
      if (!prev.has(edit.nodeId)) return prev;
      const next = new Set(prev);
      next.delete(edit.nodeId);
      return next;
    });
    setPendingFocusId(edit.nodeId);
  }, [handleCloseDetails]);
  const selectedExpandState = selectedTreeNode
    ? expandState({
        id: selectedTreeNode.item.id,
        isRoot: selectedTreeNode.depth === 0,
        depth: typeof selectedTreeNode.item.depth === 'number' ? selectedTreeNode.item.depth : selectedTreeNode.depth,
      })
    : null;

  // In 3D mode, use the data stored from the 3D click; in 2D use React Flow
  const selectedNodeData = useMemo(() => {
    if (selected3DNodeData) return selected3DNodeData;
    return getNodes().find(n => n.id === selectedNodeId)?.data;
  }, [selectedNodeId, getNodes, selected3DNodeData]);

  // Check if selected node has audio media
  const hasAudioMedia = selectedNodeData?.media && selectedNodeData.media.some((m: any) => m.type === 'audio');

  // Auto-open audio player when node with audio is selected
  useEffect(() => {
    if (selectedNodeData?.media && selectedNodeData.media.length > 0) {
      const audioItem = selectedNodeData.media.find((m: any) => m.type === 'audio');
      if (audioItem) {
        setPlayingAudio(audioItem);
      }
    }
  }, [selectedNodeData]);

  // Ensure clicking away closes audio modal as well
  useEffect(() => {
    if (!selectedNodeId) {
      setPlayingAudio(null);
    }
  }, [selectedNodeId]);

  return (
    // `isolate`: the canvas controls use z-(--z-canvas-overlay) (9999) to sit above React Flow —
    // this keeps that local to the map, so they can't paint over a neighbouring or maximized
    // Terminal pane. Every overlay (menus, portals via containerRef) renders inside this box.
    <div
      ref={containerRef}
      className={`w-full h-full min-h-[320px] max-h-[1200px] rounded-2xl border-2 overflow-hidden relative isolate transition-colors duration-500 scrollbar-hide flex flex-col ${MIND_MAP_CHROME.canvas} ${isFullScreen ? 'h-screen max-h-none border-none rounded-none' : ''}`}
    >
      {/* Native fullscreen shows only this element's subtree, so the app's Toaster (mounted at the
          root) is hidden — this one shows the same toasts (sonner fans each out to every Toaster). */}
      {isFullScreen && <Toaster />}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none !important; }
        .scrollbar-hide { -ms-overflow-style: none !important; scrollbar-width: none !important; overflow: hidden !important; }
        .react-flow__viewport { transition: transform 0.6s cubic-bezier(0.25, 1, 0.5, 1); }
        .react-flow__node { transition: transform 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.4s ease !important; }
      `}</style>

      <div className="flex-1 relative overflow-hidden">
        {/* Both layers start below the overlay controls (2D/3D, Structure, Regenerate, Full sit at
         * top-4 and end above top-14), so a fitted map never draws its nodes underneath them. */}
        {/* 3D Model Layer */}
        {is3D && data && (
          <div className="absolute inset-x-0 bottom-0 top-14 overflow-hidden z-10">
            <MindMap3D
              ref={mindMap3DRef}
              root={data}
              rootTitle={rootTitle}
              isDark={isDark}
              focusedNodeId={selectedNodeId}
              onNodeClick={(node: any) => {
                setSelectedNodeId(node.id);
                // Store full enriched data so detail panel works in 3D mode
                setSelected3DNodeData({
                  label: node.label,
                  description: node.description,
                  media: node.media,
                  color: node.color
                });
              }}
              onBackgroundClick={handleCloseDetails}
            />
          </div>
        )}

        <div ref={flowWrapperRef} className={`absolute inset-x-0 bottom-0 top-14 transition-opacity duration-700 ${is3D ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <ReactFlow
            nodes={nodesWithCallbacks}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_: React.MouseEvent, node: Node) => {
              setSelectedNodeId(node.id);
              setSelected3DNodeData({
                label: node.data.label,
                description: node.data.description,
                media: node.data.media,
                color: node.data.color
              });
              focusNode(node);
            }}
            onPaneClick={handleCloseDetails}
            nodeTypes={nodeTypes}
            nodesDraggable={true}
            // Dragging a new edge between nodes only ever changed this browser's copy of the map
            // and vanished on reload — structure changes go through the detail panel's editor.
            nodesConnectable={false}
            onlyRenderVisibleElements={nodes.length > MIND_MAP_PERF_THRESHOLD}
            elementsSelectable={true}
            panOnDrag={true}
            panOnScroll={false}
            panOnScrollSpeed={0.8}
            zoomOnScroll={true}
            zoomOnPinch={true}
            zoomOnDoubleClick={false}
            defaultViewport={{ x: 0, y: 0, zoom: 0.5 }}
            // No `fitView` prop: its full fit would flash zoomed-out before fitReadable (the
            // nodesInitialized effect above) lands.
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            style={{ background: 'transparent', transition: 'all 0.24s ease' }}
            proOptions={{ hideAttribution: true }}
          >
            <Background color={mindMapGridColor(isDark)} gap={24} />
          </ReactFlow>
        </div>
      </div>

      {/* Perspective Toggle - Top Left (2D/3D Switch) */}
      <div className="absolute top-4 left-4 z-(--z-canvas-overlay) flex items-center gap-2">
        <button
          onClick={() => {
            setIs3D(!is3D);
            setIsLayoutMenuOpen(false);
          }}
          className={is3D ? MIND_MAP_CHROME.toggleOn : MIND_MAP_CHROME.toggleOff}
        >
          {is3D ? <Monitor size={14} /> : <Box size={14} />}
          <span className="text-[8px] md:text-[9px] uppercase tracking-widest leading-none">{is3D ? t('mindMapControls.view2d') : t('mindMapControls.view3d')}</span>
        </button>

        {/* MINIMIZED Structure Selector — 2D only: its layouts, levels and highlight all act on
         * the 2D canvas, and the 3D graph lays itself out. */}
        {!is3D && (
        <div className="relative">
          <button
            onClick={() => setIsLayoutMenuOpen(!isLayoutMenuOpen)}
            className={MIND_MAP_CHROME.accentBtn}
          >
            <Layout size={12} />
            <span className="text-[9px] uppercase tracking-wider leading-none">{t('mindMapControls.structure')}</span>
          </button>

          {isLayoutMenuOpen && (
            <div className={MIND_MAP_CHROME.menu}>
              <div className={MIND_MAP_CHROME.menuHeader}>
                <span className={MIND_MAP_CHROME.menuHeaderLabel}>{t('mindMapControls.layoutModels')}</span>
              </div>
              <div className="p-1 grid grid-cols-1">
                {[
                  { id: 'horizontal', name: t('mindMapControls.layoutHorizontal'), icon: '→' },
                  { id: 'vertical', name: t('mindMapControls.layoutVertical'), icon: '↓' },
                  { id: 'dual', name: t('mindMapControls.layoutDual'), icon: '↔' },
                  { id: 'radial', name: t('mindMapControls.layoutRadial'), icon: '○' },
                  { id: 'compact', name: t('mindMapControls.layoutCompact'), icon: '▩' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleLayoutChange(item.id as any)}
                    className={layout === item.id ? MIND_MAP_CHROME.menuItemActive : MIND_MAP_CHROME.menuItem}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-4 text-center opacity-50">{item.icon}</span>
                      {item.name}
                    </div>
                    {layout === item.id && <Check size={10} strokeWidth={4} />}
                  </button>
                ))}
              </div>
              {mapDepth > 1 && (
                <>
                  <div className={MIND_MAP_CHROME.menuHeader}>
                    <span className={MIND_MAP_CHROME.menuHeaderLabel}>{t('mindMapStructure.showLevels')}</span>
                  </div>
                  <div className="p-1 grid grid-cols-1">
                    {Array.from({ length: Math.min(mapDepth - 1, MIND_MAP_LIMITS.maxDepth - 1) }, (_, i) => i + 1).map((level) => (
                      <button key={level} onClick={() => showLevels(level)} className={MIND_MAP_CHROME.menuItem}>
                        {t('mindMapStructure.upToLevel', { level })}
                      </button>
                    ))}
                    <button onClick={() => showLevels(null)} className={MIND_MAP_CHROME.menuItem}>
                      {t('mindMapStructure.expandAll')}
                    </button>
                  </div>
                </>
              )}
              {hasChecks && (
                <div className="p-1 border-t border-border">
                  <button
                    onClick={() => setHighlightReview((v) => !v)}
                    className={highlightReview ? MIND_MAP_CHROME.menuItemActive : MIND_MAP_CHROME.menuItem}
                    aria-pressed={highlightReview}
                  >
                    {t('mindMapCheck.highlight')}
                    {highlightReview && <Check size={10} strokeWidth={4} />}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      <div className="absolute top-4 right-4 z-(--z-canvas-overlay) pointer-events-auto flex items-center gap-2">
        {/* The map's only Regenerate control (Studio's panel header no longer has one), and the
         * only chrome still visible once "Full" takes the map into the browser's native
         * fullscreen. Reachable regardless of staleness; the stale badge below is just a louder, more urgent
         * version of the same action for when the case has moved on since this map generated. */}
        {onRegenerate && !isStale && (
          <button
            type="button"
            onClick={requestRegenerate}
            disabled={regenerating}
            title={regenerating ? regeneratingLabel : t('mindMapControls.regenerate')}
            aria-label={regenerating ? regeneratingLabel : t('mindMapControls.regenerate')}
            className={MIND_MAP_CHROME.regenerateIconBtn}
          >
            {regenerating ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          </button>
        )}
        {/* No onRegenerate (the Terminal's case map, which only the case analysis rebuilds): no
         * button at all, just the spinner while that rebuild runs. */}
        {!onRegenerate && regenerating && (
          <span role="status" title={regeneratingLabel} aria-label={regeneratingLabel} className={MIND_MAP_CHROME.regenerateIconBtn}>
            <Loader2 size={16} className="animate-spin" />
          </span>
        )}
        {onRegenerate && isStale && (
          <button
            type="button"
            onClick={requestRegenerate}
            disabled={regenerating}
            title={regenerating ? regeneratingLabel : t('mindMapControls.staleTitle', { detail: staleDetail ?? t('mindMapControls.staleDefault') })}
            aria-label={regenerating ? regeneratingLabel : t('mindMapControls.staleAria', { detail: staleDetail ?? t('mindMapControls.staleDefault') })}
            className={MIND_MAP_CHROME.staleIconBtn}
          >
            {regenerating ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          </button>
        )}
        <button
          onClick={toggleFullScreen}
          className={MIND_MAP_CHROME.fullBtn}
        >
          <Maximize size={12} />
          <span className="hidden sm:inline text-[9px] uppercase tracking-wider">{isFullScreen ? t('mindMapControls.exitFull') : t('mindMapControls.full')}</span>
        </button>
      </div>

      {confirmRegenerate && expansion && (
        <div
          role="alertdialog"
          aria-labelledby="mind-map-regenerate-warning"
          className="absolute top-16 right-4 z-(--z-canvas-overlay) w-[min(20rem,calc(100%-2rem))] rounded-xl border border-amber-500/40 bg-card/95 p-3 shadow-lg backdrop-blur-md"
        >
          <p id="mind-map-regenerate-warning" className="text-[13px] leading-snug text-foreground">
            {t('mindMapExpand.regenerateWarning', { count: expansion.expandedCount })}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmRegenerate(false)}
              className="rounded-lg px-3 py-1.5 text-[12px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {t('mindMapExpand.cancel')}
            </button>
            <button
              type="button"
              onClick={() => { setConfirmRegenerate(false); onRegenerate?.(); }}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-amber-700"
            >
              {t('mindMapExpand.regenerateConfirm')}
            </button>
          </div>
        </div>
      )}

      {/* Ultra-Compact Vertical Hub - Snug Corner */}
      <div className={MIND_MAP_CHROME.hub}>

        {/* Navigation Group - Minimalist */}
        <div className={MIND_MAP_CHROME.hubGroup}>
          <button
            onClick={() => is3D ? mindMap3DRef.current?.zoomIn() : zoomIn()}
            className={MIND_MAP_CHROME.hubBtn}
            title={t('mindMapControls.zoomIn')}
            aria-label={t('mindMapControls.zoomIn')}
          >
            <Plus size={14} />
          </button>
          <button
            onClick={() => is3D ? mindMap3DRef.current?.zoomOut() : zoomOut()}
            className={MIND_MAP_CHROME.hubBtn}
            title={t('mindMapControls.zoomOut')}
            aria-label={t('mindMapControls.zoomOut')}
          >
            <Minus size={14} />
          </button>
          <button
            onClick={() => is3D ? mindMap3DRef.current?.recenter() : fitView({ padding: FIT_PADDING, duration: 800 })}
            className={MIND_MAP_CHROME.hubBtnSm}
            title={t('mindMapControls.recenter')}
            aria-label={t('mindMapControls.recenter')}
          >
            <Target size={14} />
          </button>
        </div>

        {/* Memory Trigger - Ultra Tight */}
        <div className="relative group/mem">
          <button
            onClick={() => setIsMemoryOpen(!isMemoryOpen)}
            className={isMemoryOpen ? MIND_MAP_CHROME.hubBtnActive : MIND_MAP_CHROME.hubBtnIdle}
            title={t('mindMapControls.snapshots')}
            aria-label={t('mindMapControls.snapshots')}
          >
            <Save size={14} />
          </button>

          {/* Pop-out Dropdown - Snug position */}
          {isMemoryOpen && (
            <div className={MIND_MAP_CHROME.memory}>
              <div className={MIND_MAP_CHROME.memoryTitle}>{t('mindMapControls.savedStructures')}</div>
              <div className="flex flex-col gap-2">
                {[0, 1, 2].map(idx => (
                  <div key={idx} className={MIND_MAP_CHROME.memoryRow}>
                    <div className={MIND_MAP_CHROME.memoryIndex}>
                      {idx + 1}
                    </div>

                    <div className="flex items-center gap-1.5 ml-4">
                      <button
                        onClick={() => { saveToSlot(idx); setIsMemoryOpen(false); }}
                        className={MIND_MAP_CHROME.memorySave}
                      >
                        {t('mindMapControls.save')}
                      </button>
                      {slots[idx] && (
                        <>
                          <div className="w-[1px] h-3 bg-border" />
                          <button
                            onClick={() => { loadFromSlot(idx); setIsMemoryOpen(false); }}
                            className={MIND_MAP_CHROME.memoryLoad}
                          >
                            {t('mindMapControls.load')}
                          </button>
                          <button
                            onClick={() => deleteSlot(idx)}
                            aria-label={t('mindMapControls.deleteSnapshot', { index: idx + 1 })}
                            className="p-1 px-1.5 text-muted-foreground hover:text-red-400 rounded-md transition-colors"
                          >
                            <Trash2 size={10} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className={MIND_MAP_CHROME.hubDivider} />

        {/* Reset - Flush Bottom */}
        <button
          onClick={resetLayout}
          className="p-1.5 text-muted-foreground hover:text-red-500 transition-all group active:scale-95"
          title={t('mindMapControls.reset')}
          aria-label={t('mindMapControls.reset')}
        >
          <RotateCcw size={14} className="group-hover:rotate-[-45deg] transition-transform" />
        </button>
      </div>

      {containerRef.current && ReactDOM.createPortal(
        <AnimatePresence mode="wait">
          {selectedNodeId && selectedNodeData && !hasAudioMedia && (
            <motion.div
              key={selectedNodeId}
              initial={{ opacity: 0, scale: 0.98, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 20 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className={MIND_MAP_CHROME.detail}
              // Overrides the class's max-height with the on-screen space (fitDetailCard) — never
              // taller than the class allows, since the map's own box is one of the limits measured.
              style={detailMaxHeight !== null ? { maxHeight: detailMaxHeight } : undefined}
              // Measured by MindMap3D to frame the clicked node beside this card, not under it.
              data-mind-map-detail=""
            >
              {/* Elegant Header Accent */}
              <div
                className="h-1 w-full opacity-90"
                style={{
                  background: selectedNodeData.color?.startsWith('#')
                    ? selectedNodeData.color
                    : (selectedNodeData.color?.replace('bg-', '') || '#e9c176')
                }}
              />

              <div
                className="min-h-0 overflow-y-auto p-5 md:p-7"
                style={{
                  borderTop: `2px solid ${selectedNodeData.color?.startsWith('#') ? selectedNodeData.color : (selectedNodeData.color?.replace('bg-', '') || '#e9c176')}`,
                  boxShadow: `0 18px 45px ${selectedNodeData.color?.startsWith('#') ? selectedNodeData.color : (selectedNodeData.color?.replace('bg-', '') || '#e9c176')}40`,
                }}
              >
                <div className="flex items-start justify-between mb-4 gap-3 min-w-0">
                  <h3 className={MIND_MAP_CHROME.detailTitle}>
                    {selectedNodeData.label}
                  </h3>
                  <button
                    onClick={handleCloseDetails}
                    className={MIND_MAP_CHROME.detailClose}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="space-y-4">
                  {(() => {
                    const desc = selectedNodeData.description || "";

                    if (!desc.trim()) {
                      return (
                        <p className={`${MIND_MAP_CHROME.detailBody} text-muted-foreground italic`}>
                          No additional details for this node.
                        </p>
                      );
                    }

                    const isList = desc.includes('\n-') || desc.includes('\n*') || desc.startsWith('-') || desc.startsWith('*');
                    const isShort = desc.length < 50 && !desc.includes('.');

                    if (isList || isShort) {
                      const lines = desc.split('\n').map((l: string) => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean);
                      return (
                        <div className="flex flex-col gap-3">
                          <span className={MIND_MAP_CHROME.detailLabel}>{t('mindMapControls.keyEvidence')}</span>
                          <ul className="space-y-2">
                            {lines.map((line: string, i: number) => (
                              <li key={i} className="text-[14px] text-muted-foreground flex items-start gap-2 leading-tight">
                                <span className="w-1.5 h-1.5 rounded-full bg-brand-gold/40 mt-1 shrink-0" />
                                <ReactMarkdown
                                  components={{
                                    p: ({ children }) => <span className="inline-block">{children}</span>,
                                    strong: ({ children }) => <strong className={MIND_MAP_CHROME.detailStrong}>{children}</strong>
                                  }}
                                >
                                  {line}
                                </ReactMarkdown>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    }

                    return (
                      <div className={MIND_MAP_CHROME.detailBody}>
                        <ReactMarkdown
                          components={{
                            p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                            strong: ({ children }) => <strong className={MIND_MAP_CHROME.detailStrong}>{children}</strong>
                          }}
                        >
                          {desc}
                        </ReactMarkdown>
                      </div>
                    );
                  })()}

                  {selectedTreeNode && (selectedTreeNode.item.sources?.length || selectedTreeNode.item.check || selectedTreeNode.item.sourceRemoved) && (
                    <NodeEvidence item={selectedTreeNode.item} documentNames={documentNames} />
                  )}

                  {selectedExpandState && (
                    <div className="border-t border-border pt-4">
                      <button
                        type="button"
                        onClick={() => void handleExpandNode(selectedTreeNode!.item.id)}
                        disabled={selectedExpandState.disabled}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-4 py-2.5 text-[12px] font-bold uppercase tracking-wider text-brand-gold-foreground transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {selectedExpandState.busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                        {selectedExpandState.busy ? t('mindMapExpand.expanding') : t('mindMapExpand.generateMore')}
                      </button>
                      {selectedExpandState.hint && !selectedExpandState.busy && (
                        <p className="mt-2 text-center text-[12px] text-muted-foreground">{selectedExpandState.hint}</p>
                      )}
                    </div>
                  )}

                  {expansion && selectedTreeNode && selectedTreeNode.depth > 0 && (
                    <div className="border-t border-border pt-3">
                      <NodeEditor
                        key={selectedTreeNode.item.id}
                        node={{
                          id: selectedTreeNode.item.id,
                          label: selectedTreeNode.item.label ?? '',
                          description: selectedTreeNode.item.description,
                          depth: typeof selectedTreeNode.item.depth === 'number' ? selectedTreeNode.item.depth : selectedTreeNode.depth,
                          childCount: (selectedTreeNode.item.children ?? []).length,
                          descendantCount: countDescendants(selectedTreeNode.item),
                        }}
                        onEdit={expansion.edit}
                        onSaved={handleEditSaved}
                        disabledReason={expansion.disabledReason}
                        atNodeCap={totalNodes >= MIND_MAP_LIMITS.maxNodes}
                      />
                    </div>
                  )}

                  {/* Attached evidence (shared between 2D/3D). MindMapItem has a `media` field,
                      but this app's AI pipeline doesn't populate it today — rendered here so
                      nodes light this up automatically once it does. */}
                  {selectedNodeData.media && selectedNodeData.media.length > 0 && (
                    <div className="mt-8 border-t border-border pt-6 space-y-4">
                      <span className={MIND_MAP_CHROME.detailLabel}>Attached Files ({selectedNodeData.media.length})</span>
                      <div className="flex flex-col gap-3">
                        {selectedNodeData.media.map((item: any, idx: number) => {
                          if (item.type === 'image') return (
                            <div key={idx} className="relative group/media overflow-hidden rounded-xl border border-white/10 shadow-lg">
                              {(() => {
                                const url = item.url;
                                const isBlobUrl = typeof url === 'string' && url.startsWith('blob:');
                                const isMissingUrl = !url || url === '#' || isBlobUrl;
                                if (isMissingUrl) {
                                  return (
                                    <div className="w-full h-full min-h-[140px] bg-muted border border-dashed border-border flex flex-col items-center justify-center text-center p-4">
                                      <span className="text-4xl mb-2 grayscale opacity-50">🖼️</span>
                                      <span className="text-muted-foreground text-xs font-semibold">{item.name || 'Image'} Preview Not Available</span>
                                    </div>
                                  );
                                }
                                return (
                                  <img
                                    src={url}
                                    alt={item.name}
                                    className="w-full h-auto max-h-[160px] object-cover transition-transform group-hover/media:scale-[1.02]"
                                  />
                                );
                              })()}
                              {(() => {
                                const url = item.url;
                                const isBlobUrl = typeof url === 'string' && url.startsWith('blob:');
                                const isMissingUrl = !url || url === '#' || isBlobUrl;
                                if (isMissingUrl) return null;
                                return (
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/media:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                                    <a href={url} target="_blank" rel="noreferrer" className="px-4 py-2 bg-white text-black dark:bg-card dark:text-foreground text-[11px] font-black rounded-lg uppercase tracking-wider shadow-xl hover:scale-105 transition-transform">
                                      Expand File
                                    </a>
                                  </div>
                                );
                              })()}
                            </div>
                          );
                          if (item.type === 'audio') return null;
                          if (item.type === 'file') {
                            const isBlobUrl = typeof item.url === 'string' && item.url.startsWith('blob:');
                            const isMissingUrl = !item.url || item.url === '#' || isBlobUrl;

                            // Deliberately not routed through a third-party Office viewer embed
                            // (unlike law-ph) — matches this app's file-preview-modal.tsx policy
                            // of never sending a document's URL to a third party.
                            return (
                              <div key={idx} className="flex items-center gap-3 bg-muted p-2.5 rounded-xl border border-border shadow-lg">
                                <div className="bg-brand-gold text-brand-gold-foreground w-8 h-8 flex items-center justify-center rounded-lg font-bold text-lg shrink-0">📄</div>
                                <div className="flex flex-col min-w-0 flex-1">
                                  <span className="text-sm font-medium truncate text-foreground">{item.name}</span>
                                  {isMissingUrl ? (
                                    <span className="text-[10px] text-muted-foreground">{t('mindMapControls.previewUnavailable')}</span>
                                  ) : (
                                    <a href={item.url} target="_blank" rel="noreferrer" className="text-[10px] text-brand-gold hover:text-foreground uppercase tracking-[0.15em] font-bold transition-all w-fit">
                                      Open Original Source ↗
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
          {/* Audio Player Bottom Modal */}
          {playingAudio && (
            <motion.div
              key="audio-player"
              initial={{ opacity: 0, scale: 0.98, x: 20 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.98, x: 20 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className={MIND_MAP_CHROME.audioBar}
              onClick={(e: React.MouseEvent) => {
                // Close modal when clicking on the background (not on the content)
                if (e.target === e.currentTarget) {
                  handleCloseDetails();
                }
              }}
            >
              <div className="max-w-4xl mx-auto flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="text-3xl">🎵</div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-foreground font-bold truncate">{playingAudio.name}</h4>
                      <p className="text-muted-foreground text-sm">{t('mindMapControls.nowPlaying')}</p>
                    </div>
                  </div>
                  <button
                    onClick={handleCloseDetails}
                    className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-overlay-hover rounded-full transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>

                {(() => {
                  const url = playingAudio.url;
                  const isBlobUrl = typeof url === 'string' && url.startsWith('blob:');
                  const isMissingUrl = !url || url === '#' || isBlobUrl;

                  if (isMissingUrl) {
                    return (
                      <div className="w-full py-8 rounded-lg bg-muted border border-dashed border-border flex flex-col items-center justify-center text-center">
                        <span className="text-2xl mb-2 grayscale opacity-50">🔇</span>
                        <span className="text-muted-foreground text-sm font-semibold">{t('mindMapControls.previewUnavailable')}</span>
                        <span className="text-muted-foreground/80 text-xs mt-1">This audio file was uploaded offline or its URL has expired.</span>
                      </div>
                    );
                  }

                  return (
                    <audio
                      autoPlay
                      controls
                      className="w-full accent-[#00E5FF]"
                      style={{
                        filter: 'brightness(1.1)',
                      }}
                    >
                      <source src={url} />
                    </audio>
                  );
                })()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        containerRef.current
      )}
    </div>
  );
}

export function MindMap(props: MindMapProps) {
  return (
    <ReactFlowProvider>
      <MindMapInner {...props} />
    </ReactFlowProvider>
  );
}
