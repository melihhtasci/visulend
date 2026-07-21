export type NodeType = 'PROJECT' | 'CONTROLLER' | 'SERVICE' | 'REPOSITORY' | 'ENTITY'

export type EdgeType = 'CALLS' | 'INJECTS' | 'USES' | 'MODIFIES' | 'CREATES' | 'READS' | 'UPDATES' | 'DELETES' | 'EXTENDS' | 'IMPLEMENTS'

export interface Endpoint {
  path: string
  method: string
  description: string
}

export interface MethodInfo {
  name: string
  parameterTypes: string[]
  returnType: string
  description: string
}

export interface FieldInfo {
  name: string
  type: string
  description: string
}

export interface Node {
  id: string
  type: NodeType
  name: string
  packageName: string
  file: string
  description: string
  endpoints: Endpoint[]
  methods: MethodInfo[]
  fields: FieldInfo[]
}

export interface Edge {
  from: string
  to: string
  type: EdgeType
  method: string
}

export interface Graph {
  projectName: string
  projectFramework?: string
  nodes: Node[]
  edges: Edge[]
}

export interface VisulendNodeData {
  label: string
  description: string
  endpointCount: number
  methodCount: number
  fieldCount: number
  endpoints: Endpoint[]
  methods: MethodInfo[]
  fields: FieldInfo[]
}

export const NODE_COLORS: Record<string, string> = {
  CONTROLLER: '#3b82f6',
  SERVICE: '#22c55e',
  REPOSITORY: '#f97316',
  ENTITY: '#a855f7',
}

export function getNodeColor(type: string): string {
  return NODE_COLORS[type] || '#6b7280'
}

export function getEdgeColor(type: string): string {
  switch (type) {
    case 'CALLS': return '#3b82f6'
    case 'INJECTS': return '#6b7280'
    case 'USES': return '#f97316'
    case 'MODIFIES': return '#a855f7'
    case 'CREATES': return '#22c55e'
    case 'READS': return '#3b82f6'
    case 'UPDATES': return '#f59e0b'
    case 'DELETES': return '#ef4444'
    case 'EXTENDS': return '#64748b'
    case 'IMPLEMENTS': return '#94a3b8'
    default: return '#9ca3af'
  }
}
