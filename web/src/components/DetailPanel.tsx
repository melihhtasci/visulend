import type { Node as GraphNode, Endpoint, MethodInfo, FieldInfo } from '../types/graph'
import { getEdgeColor } from '../types/graph'
import type { EdgeInfo } from './GraphCanvas'

interface DetailPanelProps {
  node: GraphNode | null
  incomingEdges: EdgeInfo[]
  outgoingEdges: EdgeInfo[]
  onClose: () => void
}

const CRUD_ORDER = ['CREATES', 'READS', 'UPDATES', 'DELETES', 'MODIFIES']

export default function DetailPanel({ node, incomingEdges, outgoingEdges, onClose }: DetailPanelProps) {
  if (!node) {
    return (
      <div className="p-4 text-sm text-gray-500 dark:text-gray-400">
        Select a node
      </div>
    )
  }

  const groupedIncoming = groupBy(incomingEdges, e => e.type)
  const groupedOutgoing = groupBy(outgoingEdges, e => e.type)

  const crudIncoming = CRUD_ORDER
    .filter(t => groupedIncoming[t])
    .map(t => ({ type: t, items: groupedIncoming[t] }))

  const otherIncoming = Object.entries(groupedIncoming)
    .filter(([t]) => !CRUD_ORDER.includes(t))
    .map(([type, items]) => ({ type, items }))

  const hasCrud = crudIncoming.length > 0
  const nodeName = node.name

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
        <div>
          <span className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${
            node.type === 'CONTROLLER' ? 'bg-blue-500' :
            node.type === 'SERVICE' ? 'bg-green-500' :
            node.type === 'REPOSITORY' ? 'bg-orange-500' : 'bg-purple-500'
          }`} />
          <span className="font-semibold text-gray-900 dark:text-gray-100">{nodeName}</span>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-lg">&times;</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <Section title="Description">
          <p className="text-gray-600 dark:text-gray-400">{node.description}</p>
        </Section>

        <Section title="Package">
          <p className="text-gray-600 dark:text-gray-400 font-mono text-xs">{node.packageName}</p>
        </Section>

        {node.file && (
          <Section title="File">
            <p className="text-gray-600 dark:text-gray-400 font-mono text-xs">{node.file}</p>
          </Section>
        )}

        {hasCrud && crudIncoming.map(group => (
          <Section key={group.type} title={`${group.type} (${group.items.length})`}>
            <div className="space-y-1">
              {group.items.map((item, i) => (
                <EdgeItem
                  key={i}
                  label={item.id}
                  subtitle={item.method || ''}
                  color={getEdgeColor(item.type)}
                />
              ))}
            </div>
          </Section>
        ))}

        {node.endpoints.length > 0 && (
          <Section title={`Endpoints (${node.endpoints.length})`}>
            <div className="space-y-1">
              {node.endpoints.map((ep, i) => (
                <EndpointRow key={i} endpoint={ep} />
              ))}
            </div>
          </Section>
        )}

        {node.methods.length > 0 && (
          <Section title={`Methods (${node.methods.length})`}>
            <div className="space-y-1">
              {node.methods.map((m, i) => (
                <MethodRow key={i} method={m} />
              ))}
            </div>
          </Section>
        )}

        {node.fields.length > 0 && (
          <Section title={`Fields (${node.fields.length})`}>
            <div className="space-y-1">
              {node.fields.map((f, i) => (
                <FieldRow key={i} field={f} />
              ))}
            </div>
          </Section>
        )}

        {Object.keys(groupedOutgoing).length > 0 && (
          <Section title={`Outgoing (${outgoingEdges.length})`}>
            {Object.entries(groupedOutgoing).map(([type, items]) => (
              <div key={type} className="mb-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide mb-0.5" style={{ color: getEdgeColor(type) }}>
                  {type}
                </p>
                <div className="flex flex-wrap gap-1">
                  {items.map((item, i) => (
                    <Badge key={i} color={getEdgeColor(type)} label={item.id + (item.method ? ' (' + item.method + ')' : '')} />
                  ))}
                </div>
              </div>
            ))}
          </Section>
        )}

        {otherIncoming.length > 0 && (
          <Section title={`Incoming (${incomingEdges.length})`}>
            {otherIncoming.map(({ type, items }) => (
              <div key={type} className="mb-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide mb-0.5" style={{ color: getEdgeColor(type) }}>
                  {type}
                </p>
                <div className="flex flex-wrap gap-1">
                  {items.map((item, i) => (
                    <Badge key={i} color={getEdgeColor(type)} label={item.id + (item.method ? ' (' + item.method + ')' : '')} />
                  ))}
                </div>
              </div>
            ))}
          </Section>
        )}
      </div>
    </div>
  )
}

function groupBy<T>(arr: T[], fn: (item: T) => string): Record<string, T[]> {
  const map: Record<string, T[]> = {}
  for (const item of arr) {
    const key = fn(item)
    if (!map[key]) map[key] = []
    map[key].push(item)
  }
  return map
}

function EdgeItem({ label, subtitle, color }: { label: string; subtitle: string; color: string }) {
  return (
    <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800 rounded px-2 py-1.5">
      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
      <span className="text-gray-800 dark:text-gray-200 font-medium text-xs">{label}</span>
      {subtitle && <span className="text-gray-400 dark:text-gray-500 text-[10px] ml-auto">({subtitle})</span>}
    </div>
  )
}

function Badge({ label, color }: { label: string; color?: string }) {
  return (
    <span
      className="inline-block text-xs rounded px-2 py-0.5 font-medium dark:text-gray-200"
      style={{
        backgroundColor: color ? color + '18' : '#f3f4f6',
        color: color || '#374151',
      }}
    >
      {label}
    </span>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">{title}</h3>
      {children}
    </div>
  )
}

function EndpointRow({ endpoint }: { endpoint: Endpoint }) {
  const color = endpoint.method === 'GET' ? 'text-green-600 dark:text-green-400' :
    endpoint.method === 'POST' ? 'text-blue-600 dark:text-blue-400' :
    endpoint.method === 'PUT' ? 'text-orange-600 dark:text-orange-400' :
    endpoint.method === 'DELETE' ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'
  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded p-1.5">
      <span className={`font-mono text-xs font-semibold ${color}`}>{endpoint.method}</span>
      <span className="font-mono text-xs text-gray-700 dark:text-gray-300 ml-2">{endpoint.path}</span>
      {endpoint.description && (
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{endpoint.description}</p>
      )}
    </div>
  )
}

function MethodRow({ method }: { method: MethodInfo }) {
  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded p-1.5">
      <span className="font-mono text-xs text-gray-700 dark:text-gray-300">{method.returnType}</span>
      <span className="font-mono text-xs font-medium text-gray-900 dark:text-gray-100 ml-1">{method.name}</span>
      <span className="font-mono text-xs text-gray-500 dark:text-gray-400 ml-1">
        ({method.parameterTypes.join(', ')})
      </span>
      {method.description && (
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{method.description}</p>
      )}
    </div>
  )
}

function FieldRow({ field }: { field: FieldInfo }) {
  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded p-1.5">
      <span className="font-mono text-xs text-purple-600 dark:text-purple-400">{field.type}</span>
      <span className="font-mono text-xs font-medium text-gray-900 dark:text-gray-100 ml-1">{field.name}</span>
      {field.description && (
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{field.description}</p>
      )}
    </div>
  )
}
