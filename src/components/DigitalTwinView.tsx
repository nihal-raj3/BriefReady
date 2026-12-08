import { useEffect, useMemo, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { ProjectAnalysis, TwinNode } from '../types';

interface TwinCardData extends Record<string, unknown> {
  twinNode: TwinNode;
  isSelected: boolean;
  isImpactHighlighted: boolean;
}

function TwinFlowNode({ data }: NodeProps<Node<TwinCardData>>) {
  const { twinNode, isSelected, isImpactHighlighted } = data;

  const statusBorder =
    twinNode.status === 'Confirmed'
      ? 'border-light-secondary dark:border-dark-secondary'
      : twinNode.status === 'Unclear'
        ? 'border-warning dark:border-dark-primary'
        : 'border-light-error dark:border-dark-error';

  const statusText =
    twinNode.status === 'Confirmed'
      ? 'text-light-secondary dark:text-dark-secondary'
      : twinNode.status === 'Unclear'
        ? 'text-warning dark:text-dark-primary'
        : 'text-light-error dark:text-dark-error';

  return (
    <div
      className={`min-w-[210px] max-w-[240px] rounded-md px-3.5 py-2.5 bg-light-surface-container-lowest dark:bg-dark-surface-container border transition-all shadow-sm ${statusBorder} ${
        isSelected ? 'ring-2 ring-light-primary dark:ring-dark-primary' : ''
      } ${isImpactHighlighted ? 'ring-2 ring-cyan-400' : ''}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !bg-light-outline dark:!bg-dark-outline"
      />
      <div className="flex items-center justify-between gap-2">
        <span className={`font-label text-label-sm ${statusText}`}>
          {twinNode.reqId} · {twinNode.nodeType}
        </span>
        {isImpactHighlighted && (
          <span className="font-label text-label-sm text-cyan-400">Impacted</span>
        )}
      </div>
      <div className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mt-0.5 leading-snug">
        {twinNode.label}
      </div>
      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
        {twinNode.status}
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !bg-light-outline dark:!bg-dark-outline"
      />
    </div>
  );
}

const nodeTypes = { twinCard: TwinFlowNode };

interface DigitalTwinViewProps {
  analysis: ProjectAnalysis;
  impactedNodeLabels?: string[];
  onClearImpactHighlight?: () => void;
}

export function DigitalTwinView({
  analysis,
  impactedNodeLabels = [],
  onClearImpactHighlight,
}: DigitalTwinViewProps) {
  // Derive live graph nodes combining explicit twinNodes with any newly added requirements
  const graphItems = useMemo<TwinNode[]>(() => {
    const base = [...analysis.twinNodes];
    const existingIds = new Set(base.map((n) => n.reqId));

    for (const c of analysis.confirmed) {
      if (!existingIds.has(c.id)) {
        base.push({
          key: `dyn-${c.id}`,
          reqId: c.id,
          nodeType: c.category === 'Objective' ? 'Objective' : c.category === 'Responsibility' ? 'Responsibility' : 'Feature',
          label: c.title,
          status: 'Confirmed',
          edgeLabel: 'confirmed scope',
          quote: c.quote,
          description: c.note,
          dependencies: base[0] ? [base[0].reqId] : [],
        });
        existingIds.add(c.id);
      }
    }
    for (const u of analysis.unclear) {
      if (!existingIds.has(u.id)) {
        base.push({
          key: `dyn-${u.id}`,
          reqId: u.id,
          nodeType: 'Deliverable',
          label: u.title,
          status: 'Unclear',
          edgeLabel: 'needs clarification',
          quote: u.quote,
          description: u.note,
          dependencies: base[0] ? [base[0].reqId] : [],
        });
        existingIds.add(u.id);
      }
    }
    for (const m of analysis.missing) {
      if (!existingIds.has(m.id)) {
        base.push({
          key: `dyn-${m.id}`,
          reqId: m.id,
          nodeType: 'Dependency',
          label: m.title,
          status: 'Proposed / Missing',
          edgeLabel: 'proposed / missing',
          quote: '',
          description: m.note,
          dependencies: base[0] ? [base[0].reqId] : [],
        });
        existingIds.add(m.id);
      }
    }
    return base;
  }, [analysis.twinNodes, analysis.confirmed, analysis.unclear, analysis.missing]);

  const [selectedKey, setSelectedKey] = useState<string>(graphItems[0]?.key || '');

  useEffect(() => {
    if (!graphItems.some((n) => n.key === selectedKey) && graphItems[0]) {
      setSelectedKey(graphItems[0].key);
    }
  }, [graphItems, selectedKey]);

  const activeNode = graphItems.find((n) => n.key === selectedKey) || graphItems[0];

  const isImpacted = (node: TwinNode) => {
    if (!impactedNodeLabels.length) return false;
    const lowerLabel = node.label.toLowerCase();
    const lowerId = node.reqId.toLowerCase();
    return impactedNodeLabels.some((lbl) => {
      const q = lbl.toLowerCase();
      return lowerLabel.includes(q) || q.includes(lowerLabel) || q.includes(lowerId);
    });
  };

  const { flowNodes, flowEdges } = useMemo(() => {
    const root = graphItems[0];
    const children = graphItems.slice(1);
    const cols = Math.min(3, Math.max(1, children.length));
    const spacingX = 270;
    const rowSpacingY = 165;

    const nodes: Node<TwinCardData>[] = [];
    const edges: Edge[] = [];

    if (root) {
      const rootX = ((cols - 1) * spacingX) / 2;
      nodes.push({
        id: root.key,
        type: 'twinCard',
        position: { x: rootX, y: 20 },
        data: {
          twinNode: root,
          isSelected: activeNode?.key === root.key,
          isImpactHighlighted: isImpacted(root),
        },
      });
    }

    children.forEach((child, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const itemsInRow = Math.min(cols, children.length - row * cols);
      const rowWidth = (itemsInRow - 1) * spacingX;
      const centerOffset = (((cols - 1) * spacingX) - rowWidth) / 2;

      const x = centerOffset + col * spacingX;
      const y = 180 + row * rowSpacingY;

      const impacted = isImpacted(child);

      nodes.push({
        id: child.key,
        type: 'twinCard',
        position: { x, y },
        data: {
          twinNode: child,
          isSelected: activeNode?.key === child.key,
          isImpactHighlighted: impacted,
        },
      });

      if (root) {
        edges.push({
          id: `e-${root.key}-${child.key}`,
          source: root.key,
          target: child.key,
          label: child.edgeLabel,
          animated: child.status !== 'Confirmed' || impacted,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: {
            stroke: impacted
              ? '#22d3ee'
              : child.status === 'Confirmed'
                ? '#6BD8CB'
                : child.status === 'Unclear'
                  ? '#FFB59F'
                  : '#FFB4AB',
            strokeWidth: impacted ? 2.2 : 1.5,
          },
          labelStyle: {
            fontSize: 11,
            fontFamily: '"Spline Sans Mono", monospace',
            fill: '#DEC0B7',
          },
          labelBgStyle: {
            fill: '#1C1B1A',
            fillOpacity: 0.9,
          },
        });
      }
    });

    return { flowNodes: nodes, flowEdges: edges };
  }, [graphItems, activeNode?.key, impactedNodeLabels]);

  return (
    <div className="flex flex-col gap-gutter-md">
      {impactedNodeLabels.length > 0 && (
        <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-cyan-500/60 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            Highlighting Scope Change Impact nodes: {impactedNodeLabels.join(', ')}
          </span>
          {onClearImpactHighlight && (
            <button
              type="button"
              onClick={onClearImpactHighlight}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary underline cursor-pointer"
            >
              Clear highlight
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <div className="lg:col-span-8 glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-1">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Project Digital Twin (Interactive React Flow)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Pan, zoom, or click any node to inspect evidence, dependencies, and confirmed vs. proposed status.
              </p>
            </div>
            <div className="flex items-center gap-3 font-label text-label-sm">
              <span className="text-light-secondary dark:text-dark-secondary">Confirmed</span>
              <span aria-hidden="true">·</span>
              <span className="text-warning dark:text-dark-primary">Unclear</span>
              <span aria-hidden="true">·</span>
              <span className="text-light-error dark:text-dark-error">Proposed / Missing</span>
            </div>
          </div>

          <div className="w-full h-[500px] rounded border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={nodeTypes}
              onNodeClick={(_event, node) => setSelectedKey(node.id)}
              fitView
              fitViewOptions={{ padding: 0.24 }}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} size={1} color="rgba(166, 139, 131, 0.2)" />
              <Controls />
              <MiniMap
                nodeStrokeWidth={2}
                maskColor="rgba(15, 14, 13, 0.55)"
                style={{ backgroundColor: '#1C1B1A' }}
              />
            </ReactFlow>
          </div>
        </div>

        <aside className="lg:col-span-4 glass-panel rounded-md border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Node Inspector
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Evidence-backed specification for the selected graph node.
            </p>
          </div>

          {activeNode ? (
            <div className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                  {activeNode.reqId} · {activeNode.nodeType}
                </span>
                <span
                  className={`font-label text-label-sm ${
                    activeNode.status === 'Confirmed'
                      ? 'text-light-secondary dark:text-dark-secondary'
                      : activeNode.status === 'Unclear'
                        ? 'text-warning dark:text-dark-primary'
                        : 'text-light-error dark:text-dark-error'
                  }`}
                >
                  {activeNode.status}
                </span>
              </div>

              <h4 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                {activeNode.label}
              </h4>

              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Source evidence
                </span>
                {activeNode.quote ? (
                  <p className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
                    &ldquo;{activeNode.quote}&rdquo;
                  </p>
                ) : (
                  <p className="font-label text-label-md text-light-error dark:text-dark-error">
                    No source quote — marked Proposed / Missing
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Description
                </span>
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {activeNode.description}
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Relationship &amp; Dependencies
                </span>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Edge: {activeNode.edgeLabel}
                  {activeNode.dependencies.length > 0
                    ? ` · Linked IDs: ${activeNode.dependencies.join(', ')}`
                    : ''}
                </p>
              </div>
            </div>
          ) : (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Select a node to inspect its details.
            </p>
          )}

          <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Graph Integrity Rule
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Unconfirmed components are never presented as confirmed scope. Editing or reclassifying requirements updates this graph live.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
