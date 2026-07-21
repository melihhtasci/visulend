import { Handle, Position, type NodeProps } from '@xyflow/react'

const COLORS: Record<string, { dot: string; bg: string }> = {
  PROJECT: { dot: '#1e293b', bg: '#f1f5f9' },
  CONTROLLER: { dot: '#3b82f6', bg: '#eff6ff' },
  SERVICE: { dot: '#22c55e', bg: '#f0fdf4' },
  REPOSITORY: { dot: '#f97316', bg: '#fff7ed' },
  ENTITY: { dot: '#a855f7', bg: '#faf5ff' },
}

export default function RoundNode({ data, selected }: NodeProps) {
  const d = data as Record<string, unknown>
  const type = (d.nodeType as string) || 'CONTROLLER'
  const colors = COLORS[type] || COLORS.CONTROLLER
  const label = (d.label as string) || ''
  const isProject = type === 'PROJECT'

  const size = isProject ? 120 : 100
  const dotSize = isProject ? 42 : 34
  const labelSize = isProject ? 12 : 11

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-full border-2 transition-all cursor-grab ${selected ? 'shadow-lg ring-2 ring-gray-400 ring-offset-2' : 'hover:border-gray-500'}`}
      style={{
        width: size, height: size,
        backgroundColor: colors.bg,
        borderColor: selected ? '#1e293b' : colors.dot + '60',
      }}
    >
      <Handle type="target" position={Position.Left} id="left" className="!opacity-0 !w-0 !h-0" />
      <Handle type="source" position={Position.Right} id="right" className="!opacity-0 !w-0 !h-0" />
      <Handle type="target" position={Position.Top} id="top" className="!opacity-0 !w-0 !h-0" />
      <Handle type="source" position={Position.Bottom} id="bottom" className="!opacity-0 !w-0 !h-0" />
      <div
        className="rounded-full flex items-center justify-center text-white font-bold text-sm"
        style={{ backgroundColor: colors.dot, width: dotSize, height: dotSize, fontSize: dotSize * 0.45 }}
      >
        {label.charAt(0).toUpperCase()}
      </div>
      <span className="text-center font-medium overflow-hidden text-ellipsis whitespace-nowrap mt-0.5 px-1"
        style={{ fontSize: labelSize, maxWidth: size - 16 }}
      >
        {label}
      </span>
    </div>
  )
}
