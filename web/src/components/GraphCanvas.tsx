import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  type Node as FlowNode,
  type Edge as FlowEdge,
  type NodeTypes,
  type OnNodeDrag,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { Graph, Node as GraphNode } from '../types/graph'
import { getNodeColor, getEdgeColor } from '../types/graph'
import RoundNode from './nodes/RoundNode'
import Legend from './Legend'

const nodeTypes: NodeTypes = {
  project: RoundNode,
  controller: RoundNode,
  service: RoundNode,
  repository: RoundNode,
  entity: RoundNode,
}

const LAYER: Record<string, number> = {
  PROJECT: 0,
  CONTROLLER: 1,
  SERVICE: 2,
  REPOSITORY: 3,
  ENTITY: 4,
}

const LAYER_OFFSETS = [-700, -350, 0, 350, 700]
const NODE_GAP = 110
const PERIPHERY_GAP = 120
const CX = 960
const CY = 500

function getLayer(type: string): number {
  return LAYER[type] ?? -1
}

function getLayerCenterX(layer: number): number {
  return CX + LAYER_OFFSETS[layer]
}

function getLayerCenterY(layer: number): number {
  return CY + LAYER_OFFSETS[layer]
}

function buildLayeredLayout(
  graph: Graph,
  direction: 'LR' | 'TB'
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  const layers: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] }

  const connectedIds = new Set<string>()
  for (const edge of graph.edges) {
    connectedIds.add(edge.from)
    connectedIds.add(edge.to)
  }
  connectedIds.add('__project__')

  const connected: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] }
  const isolated: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] }

  for (const node of graph.nodes) {
    const layer = getLayer(node.type)
    if (layer < 0) continue
    ;(connectedIds.has(node.id) ? connected : isolated)[layer].push(node.id)
  }

  ;[0, 1, 2, 3, 4].forEach(l => {
    layers[l] = connected[l].concat(isolated[l])
  })
  layers[0].unshift('__project__')

  if (direction === 'LR') {
    ;[0, 1, 2, 3, 4].forEach((layer, li) => {
      const ids = layers[layer]
      const x = getLayerCenterX(li)
      const totalH = ids.length * NODE_GAP
      const startY = CY - totalH / 2 + NODE_GAP / 2
      ids.forEach((id, i) => {
        positions.set(id, { x, y: startY + i * NODE_GAP })
      })
    })
  } else {
    ;[0, 1, 2, 3, 4].forEach((layer, li) => {
      const ids = layers[layer]
      const y = getLayerCenterY(li)
      const totalW = ids.length * NODE_GAP
      const startX = CX - totalW / 2 + NODE_GAP / 2
      ids.forEach((id, i) => {
        positions.set(id, { x: startX + i * NODE_GAP, y })
      })
    })
  }

  return positions
}

function buildFocusedLayout(
  graph: Graph,
  direction: 'LR' | 'TB',
  focusedIds: Set<string>
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()

  const connected: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] }
  const unconnected: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] }

  for (const node of graph.nodes) {
    const layer = getLayer(node.type)
    if (layer < 0) continue
    ;(focusedIds.has(node.id) ? connected : unconnected)[layer].push(node.id)
  }
  connected[0].unshift('__project__')

  const GAP = NODE_GAP

  if (direction === 'LR') {
    function layoutGroup(ids: string[], yCenter: number, x: number) {
      if (ids.length === 0) return
      const startY = yCenter - (ids.length - 1) * GAP / 2
      ids.forEach((id, i) => positions.set(id, { x, y: startY + i * GAP }))
    }

    ;[0, 1, 2, 3, 4].forEach(li => {
      const baseX = getLayerCenterX(li)
      const conn = connected[li]
      const uncon = unconnected[li]

      if (uncon.length === 0) {
        layoutGroup(conn, CY, baseX)
        return
      }

      const connSpan = (conn.length - 1) * GAP
      const connTop = CY - connSpan / 2
      const connBottom = CY + connSpan / 2

      const half = Math.ceil(uncon.length / 2)
      const upIds = uncon.slice(0, half)
      const downIds = uncon.slice(half)

      if (upIds.length > 0) {
        const upSpan = (upIds.length - 1) * GAP
        layoutGroup(upIds, connTop - PERIPHERY_GAP - upSpan / 2, baseX)
      }

      layoutGroup(conn, CY, baseX)

      if (downIds.length > 0) {
        const downSpan = (downIds.length - 1) * GAP
        layoutGroup(downIds, connBottom + PERIPHERY_GAP + downSpan / 2, baseX)
      }
    })
  } else {
    function layoutGroup(ids: string[], xCenter: number, y: number) {
      if (ids.length === 0) return
      const startX = xCenter - (ids.length - 1) * GAP / 2
      ids.forEach((id, i) => positions.set(id, { x: startX + i * GAP, y }))
    }

    ;[0, 1, 2, 3, 4].forEach(li => {
      const baseY = getLayerCenterY(li)
      const conn = connected[li]
      const uncon = unconnected[li]

      if (uncon.length === 0) {
        layoutGroup(conn, CX, baseY)
        return
      }

      const connSpan = (conn.length - 1) * GAP
      const connLeft = CX - connSpan / 2
      const connRight = CX + connSpan / 2

      const half = Math.ceil(uncon.length / 2)
      const leftIds = uncon.slice(0, half)
      const rightIds = uncon.slice(half)

      if (leftIds.length > 0) {
        const leftSpan = (leftIds.length - 1) * GAP
        layoutGroup(leftIds, connLeft - PERIPHERY_GAP - leftSpan / 2, baseY)
      }

      layoutGroup(conn, CX, baseY)

      if (rightIds.length > 0) {
        const rightSpan = (rightIds.length - 1) * GAP
        layoutGroup(rightIds, connRight + PERIPHERY_GAP + rightSpan / 2, baseY)
      }
    })
  }

  return positions
}

function getFocusSet(edges: { from: string; to: string }[], startId: string, graph: Graph, backwardOneHop: boolean): Set<string> {
  const focus = new Set<string>([startId])
  const startNode = graph.nodes.find(n => n.id === startId)
  if (!startNode) return focus

  const startLayer = getLayer(startNode.type)

  const queue: string[] = []

  // First pass: direct neighbors
  for (const edge of edges) {
    if (edge.from === startId) {
      focus.add(edge.to)
      const toNode = graph.nodes.find(n => n.id === edge.to)
      if (toNode && getLayer(toNode.type) !== startLayer) {
        queue.push(edge.to)
      }
    }
    if (edge.to === startId) {
      focus.add(edge.from)
      const fromNode = graph.nodes.find(n => n.id === edge.from)
      if (fromNode && getLayer(fromNode.type) !== startLayer) {
        if (!backwardOneHop) {
          queue.push(edge.from)
        }
      }
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!
    const currentLayer = getLayer(graph.nodes.find(n => n.id === current)?.type || '')

    for (const edge of edges) {
      if (edge.from === current && !focus.has(edge.to)) {
        const toNode = graph.nodes.find(n => n.id === edge.to)
        if (toNode && getLayer(toNode.type) !== currentLayer) {
          focus.add(edge.to)
          queue.push(edge.to)
        }
      }
      if (edge.to === current && !focus.has(edge.from)) {
        const fromNode = graph.nodes.find(n => n.id === edge.from)
        if (fromNode && getLayer(fromNode.type) !== currentLayer) {
          focus.add(edge.from)
          if (!backwardOneHop) {
            queue.push(edge.from)
          }
        }
      }
    }
  }

  return focus
}

export type FocusMode = 'unlimited' | 'backward-1hop'

export interface EdgeInfo {
  id: string
  type: string
  method: string
}

interface GraphCanvasProps {
  graph: Graph
  searchQuery: string
  direction: 'LR' | 'TB'
  focusMode: FocusMode
  zincirMode: boolean
  onNodeSelect: (node: GraphNode | null) => void
  onEdgeInfo: (incoming: EdgeInfo[], outgoing: EdgeInfo[]) => void
}

export default function GraphCanvas({ graph, searchQuery, direction, focusMode, zincirMode, onNodeSelect, onEdgeInfo }: GraphCanvasProps) {
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null)

  const backwardOneHop = focusMode === 'backward-1hop'

  const connectedIds = useMemo(() => {
    if (!focusedNodeId) return null
    return getFocusSet(graph.edges, focusedNodeId, graph, backwardOneHop)
  }, [focusedNodeId, graph, backwardOneHop])

  const positions = useMemo(() => {
    if (zincirMode && connectedIds) {
      return buildFocusedLayout(graph, direction, connectedIds)
    }
    return buildLayeredLayout(graph, direction)
  }, [graph, direction, zincirMode, connectedIds])

  const searchLower = searchQuery.toLowerCase()

  const flowNodes: FlowNode[] = useMemo(() => {
    const nodes: FlowNode[] = []

    const pos = positions.get('__project__') || { x: 0, y: 0 }
    nodes.push({
      id: '__project__',
      type: 'project',
      position: pos,
      className: '',
      data: { label: graph.projectName, nodeType: 'PROJECT' },
    })

    for (const node of graph.nodes) {
      const p = positions.get(node.id)
      if (!p) continue

      const visible = !searchQuery || node.name.toLowerCase().includes(searchLower)
      const dimmed = focusedNodeId !== null && !connectedIds?.has(node.id)

      nodes.push({
        id: node.id,
        type: node.type.toLowerCase(),
        position: p,
        hidden: !visible,
        className: `transition-opacity duration-300 ${dimmed ? 'opacity-20' : ''}`,
        data: {
          label: node.name,
          nodeType: node.type,
          description: node.description,
          endpointCount: node.endpoints.length,
          methodCount: node.methods.length,
          fieldCount: node.fields.length,
          endpoints: node.endpoints,
          methods: node.methods,
          fields: node.fields,
        },
      })
    }

    return nodes
  }, [graph, positions, searchQuery, searchLower, focusedNodeId, connectedIds])

  const flowEdges: FlowEdge[] = useMemo(() => {
    const visibleNodeIds = new Set(flowNodes.filter(n => !n.hidden).map(n => n.id))

    const dashMap: Record<string, string> = {
      CREATES: '', READS: '8 4', UPDATES: '4 4',
      DELETES: '2 4', MODIFIES: '6 3 2 3',
    }

    function buildEdge(source: string, target: string, type: string): FlowEdge {
      let dimmed = false
      if (focusedNodeId !== null) {
        if (source === '__project__') {
          dimmed = !connectedIds?.has(target)
        } else {
          dimmed = !(connectedIds?.has(source) && connectedIds?.has(target))
        }
      }

      return {
        id: `${source}->${target}[${type}]`,
        source,
        target,
        sourceHandle: direction === 'LR' ? 'right' : 'bottom',
        targetHandle: direction === 'LR' ? 'left' : 'top',
        type: 'default',
        animated: true,
        style: {
          stroke: getEdgeColor(type),
          strokeWidth: 2,
          opacity: dimmed ? 0.03 : 0.55,
          strokeDasharray: dashMap[type] || '',
        },
      }
    }

    const edges: FlowEdge[] = []

    for (const e of graph.edges) {
      if (!visibleNodeIds.has(e.from) || !visibleNodeIds.has(e.to)) continue
      const fromNode = graph.nodes.find(n => n.id === e.from)
      const toNode = graph.nodes.find(n => n.id === e.to)
      if (!fromNode || !toNode) continue
      if (getLayer(fromNode.type) >= getLayer(toNode.type)) continue
      edges.push(buildEdge(e.from, e.to, e.type))
    }

    for (const node of graph.nodes) {
      if (node.type !== 'CONTROLLER') continue
      if (!visibleNodeIds.has('__project__') || !visibleNodeIds.has(node.id)) continue
      edges.push(buildEdge('__project__', node.id, 'USES'))
    }

    return edges
  }, [graph, flowNodes, focusedNodeId, connectedIds, direction])

  const [rnodes, setRNodes, onNodesChange] = useNodesState(flowNodes)
  const [redges, setREdges, onEdgesChange] = useEdgesState(flowEdges)

  useEffect(() => {
    const freshMap = new Map(flowNodes.map(n => [n.id, n]))

    setRNodes(prev => {
      const doAnimate = zincirMode && connectedIds
      const fromPositions = new Map<string, { x: number; y: number }>()

      for (const n of prev) {
        const fresh = freshMap.get(n.id)
        if (!fresh) continue
        if (doAnimate && (Math.abs(n.position.x - fresh.position.x) > 1 || Math.abs(n.position.y - fresh.position.y) > 1)) {
          fromPositions.set(n.id, { ...n.position })
        }
      }

      if (doAnimate && fromPositions.size > 0) {
        const duration = 300
        const start = performance.now()

        const animate = (now: number) => {
          const t = Math.min((now - start) / duration, 1)
          const ease = 1 - Math.pow(1 - t, 3)

          setRNodes(inner => inner.map(n => {
            const fp = fromPositions.get(n.id)
            const fresh = freshMap.get(n.id)
            if (!fp || !fresh) return n
            return { ...n, position: { x: fp.x + (fresh.position.x - fp.x) * ease, y: fp.y + (fresh.position.y - fp.y) * ease } }
          }))

          if (t < 1) requestAnimationFrame(animate)
        }

        requestAnimationFrame(animate)
      }

      return prev.map(n => {
        const fresh = freshMap.get(n.id)
        if (!fresh) return n
        const pos = doAnimate && fromPositions.has(n.id) ? n.position : fresh.position
        return { ...n, hidden: fresh.hidden, className: fresh.className, data: fresh.data, position: pos }
      })
    })

    setREdges(flowEdges)
  }, [flowNodes, flowEdges, setRNodes, setREdges, zincirMode, connectedIds])

  const onNodeClick = useCallback((_: React.MouseEvent, node: FlowNode) => {
    if (focusedNodeId === node.id) {
      setFocusedNodeId(null)
    } else if (node.id !== '__project__') {
      setFocusedNodeId(node.id)
    }

    const sourceNode = graph.nodes.find(n => n.id === node.id)
    if (sourceNode) {
      const incoming = graph.edges
        .filter(e => e.to === node.id)
        .map(e => ({
          id: e.from,
          type: e.type,
          method: e.method,
        }))
      const outgoing = graph.edges
        .filter(e => e.from === node.id)
        .map(e => ({
          id: e.to,
          type: e.type,
          method: e.method,
        }))
      onEdgeInfo(incoming, outgoing)
      onNodeSelect(sourceNode)
    }
  }, [graph, focusedNodeId, onNodeSelect, onEdgeInfo])

  const onPaneClick = useCallback(() => {
    setFocusedNodeId(null)
  }, [])

  const onNodeDragStop: OnNodeDrag = useCallback((_, node) => {
    const type = (node.data as Record<string, unknown>)?.nodeType as string
    if (!type) return
    const layer = getLayer(type)
    if (layer < 0) return

    setRNodes(nds => {
      const freeAxis = direction === 'LR' ? 'y' : 'x' as const
      const snap = direction === 'LR' ? getLayerCenterX(layer) : getLayerCenterY(layer)
      const draggedPos = node.position[freeAxis]

      const visible = nds
        .filter(n => {
          if (n.hidden) return false
          const t = (n.data as Record<string, unknown>)?.nodeType as string
          return getLayer(t) === layer
        })
        .map(n => ({
          id: n.id,
          freePos: n.id === node.id ? draggedPos : n.position[freeAxis],
        }))

      visible.sort((a, b) => a.freePos - b.freePos)

      const center = direction === 'LR' ? CY : CX
      const start = center - (visible.length - 1) * NODE_GAP / 2

      const targets: Record<string, number> = {}
      visible.forEach((item, i) => {
        targets[item.id] = start + i * NODE_GAP
      })

      const from: Record<string, number> = {}
      nds.forEach(n => {
        if (targets[n.id] !== undefined) {
          from[n.id] = n.position[freeAxis]
        }
      })

      const duration = 200
      const startTime = performance.now()

      function animate(time: number) {
        const elapsed = time - startTime
        const t = Math.min(elapsed / duration, 1)
        const ease = 1 - Math.pow(1 - t, 3)

        setRNodes(prev => prev.map(n => {
          const target = targets[n.id]
          if (target === undefined) return n
          const f = from[n.id]
          if (f === undefined) return n
          const pos = f + (target - f) * ease
          return {
            ...n,
            position: direction === 'LR'
              ? { x: snap, y: pos }
              : { x: pos, y: snap },
          }
        }))

        if (t < 1) requestAnimationFrame(animate)
      }

      requestAnimationFrame(animate)
      return nds
    })
  }, [direction])

  return (
    <div className="w-full h-full relative">
      <ReactFlow
        nodes={rnodes}
        edges={redges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onNodeDragStop={onNodeDragStop}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        attributionPosition="bottom-left"
      >
        <Controls />
        <MiniMap
          nodeStrokeWidth={3}
          nodeColor={n => getNodeColor((n.data as Record<string, unknown>)?.nodeType as string || '')}
          maskColor="rgba(0,0,0,0.1)"
        />
        <Background gap={20} size={1} />
      </ReactFlow>
      <Legend />
    </div>
  )
}
