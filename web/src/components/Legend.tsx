const ITEMS = [
  { label: 'CREATES', color: '#22c55e', dash: '' },
  { label: 'READS', color: '#3b82f6', dash: '8 4' },
  { label: 'UPDATES', color: '#f59e0b', dash: '4 4' },
  { label: 'DELETES', color: '#ef4444', dash: '2 4' },
  { label: 'MODIFIES', color: '#a855f7', dash: '6 3 2 3' },
  { label: 'CALLS', color: '#3b82f6', dash: '' },
  { label: 'INJECTS', color: '#6b7280', dash: '' },
  { label: 'USES', color: '#f97316', dash: '' },
]

export default function Legend() {
  return (
    <div className="absolute top-4 left-4 z-10 bg-white/90 dark:bg-gray-900/90 rounded-lg shadow border border-gray-200 dark:border-gray-700 px-3 py-2 text-xs leading-relaxed">
      <p className="font-semibold text-gray-700 dark:text-gray-300 mb-1 text-[11px] uppercase tracking-wide">Edge Legend</p>
      {ITEMS.map(item => (
        <div key={item.label} className="flex items-center gap-2 py-[1px]">
          <svg width="20" height="10" viewBox="0 0 20 10">
            <line
              x1="0" y1="5" x2="20" y2="5"
              stroke={item.color}
              strokeWidth="2"
              strokeDasharray={item.dash || 'none'}
            />
          </svg>
          <span className="text-gray-600 dark:text-gray-400">{item.label}</span>
        </div>
      ))}
    </div>
  )
}
