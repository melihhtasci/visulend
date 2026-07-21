import { useState } from 'react'

interface SearchBarProps {
  onSearch: (query: string) => void
}

export default function SearchBar({ onSearch }: SearchBarProps) {
  const [value, setValue] = useState('')

  return (
    <div className="relative">
      <input
        type="text"
        placeholder="Node, endpoint, method veya field ara..."
        value={value}
        onChange={e => {
          setValue(e.target.value)
          onSearch(e.target.value)
        }}
        className="w-full px-3 py-2 pl-9 text-sm border border-gray-300 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
      />
      <svg className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a5 5 0 11-14 0 5 5 0 0114 0z" />
      </svg>
    </div>
  )
}
