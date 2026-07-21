import { useState, useEffect, useCallback, useRef } from 'react'
import type { Graph, Node as GraphNode } from './types/graph'
import GraphCanvas from './components/GraphCanvas'
import type { EdgeInfo } from './components/GraphCanvas'
import DetailPanel from './components/DetailPanel'
import SearchBar from './components/SearchBar'

interface AnalysisInfo {
  timestamp: string
  filename: string
  nodeCount: number
  edgeCount: number
  framework?: string
}

interface ProjectGroup {
  projectName: string
  analyses: AnalysisInfo[]
  framework?: string
}

export default function App() {
  const [graph, setGraph] = useState<Graph | null>(null)
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)
  const [incomingEdges, setIncomingEdges] = useState<EdgeInfo[]>([])
  const [outgoingEdges, setOutgoingEdges] = useState<EdgeInfo[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [dark, setDark] = useState(false)
  const [zincirMode, setZincirMode] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [projects, setProjects] = useState<ProjectGroup[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [analyzeError, setAnalyzeError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const projectTypeRef = useRef<'java' | 'dotnet'>('java')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  useEffect(() => {
    fetch('/api/projects')
      .then(r => r.json())
      .then(setProjects)
      .catch(() => {})
  }, [])

  const refreshProjects = useCallback(() => {
    fetch('/api/projects')
      .then(r => r.json())
      .then(setProjects)
      .catch(() => {})
  }, [])

  const handleFile = useCallback((file: File) => {
    const reader = new FileReader()
    reader.onload = e => {
      try {
        const text = e.target?.result as string
        const data: Graph = JSON.parse(text)
        setGraph(data)
        setSelectedNode(null)
      } catch {
        alert('Invalid JSON file')
      }
    }
    reader.readAsText(file)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback(() => setDragOver(false), [])

  const handleEdgesChange = useCallback((incoming: EdgeInfo[], outgoing: EdgeInfo[]) => {
    setIncomingEdges(incoming)
    setOutgoingEdges(outgoing)
  }, [])

  const handleFolderSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setAnalyzing(true)
    setAnalyzeError('')

    try {
      const formData = new FormData()
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        formData.append('files', file, file.name)
        formData.append('paths', (file as any).webkitRelativePath || file.name)
      }

      formData.append('projectType', projectTypeRef.current)
      const res = await fetch('/api/analyze-upload', { method: 'POST', body: formData })
      const data = await res.json()

      if (!res.ok) {
        setAnalyzeError(data.error || 'Analysis failed')
        return
      }

      setGraph(data as Graph)
      setSelectedNode(null)
      refreshProjects()
    } catch {
      setAnalyzeError('Failed to connect to server. Make sure npm run dev is running.')
    } finally {
      setAnalyzing(false)
      if (folderInputRef.current) folderInputRef.current.value = ''
    }
  }, [refreshProjects])

  const handleSpringBootClick = useCallback(() => {
    projectTypeRef.current = 'java'
    folderInputRef.current?.click()
  }, [])

  const handleDotNetClick = useCallback(() => {
    projectTypeRef.current = 'dotnet'
    folderInputRef.current?.click()
  }, [])

  const handleLoadAnalysis = useCallback(async (project: string, filename: string) => {
    try {
      const res = await fetch(`/api/data/${project}/${filename}`)
      const data = await res.json()
      setGraph(data as Graph)
      setSelectedNode(null)
    } catch {
      alert('Failed to load project data')
    }
  }, [])

  const noProjects = projects.length === 0

  if (!graph) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
        {analyzing ? (
          <div className="text-center">
            <svg className="animate-spin w-10 h-10 mx-auto text-blue-600 mb-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <p className="text-gray-600 dark:text-gray-400 text-sm">Analyzing project...</p>
          </div>
        ) : analyzeError ? (
          <div className="text-center max-w-md">
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-4">
              <p className="text-red-700 dark:text-red-400 text-sm whitespace-pre-wrap">{analyzeError}</p>
            </div>
            <div className="flex justify-center gap-3">
              <button onClick={() => setAnalyzeError('')} className="text-sm px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                Try Again
              </button>
              <button onClick={() => { setAnalyzeError(''); refreshProjects() }} className="text-sm px-4 py-2 text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                Back to Gallery
              </button>
            </div>
          </div>
        ) : noProjects ? (
          <div
            className={`text-center cursor-pointer ${dragOver ? 'opacity-50' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            <svg className="w-16 h-16 mx-auto text-gray-400 dark:text-gray-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-2">Visulend</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Drag & drop a JSON file, or click to select
            </p>
            <div className="flex justify-center gap-3">
              <button className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors" onClick={() => fileInputRef.current?.click()}>
                Select JSON File
              </button>
              <button onClick={handleSpringBootClick} className="px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors">
                Analyze Spring Boot Project
              </button>
              <button onClick={handleDotNetClick} className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors">
                Analyze .NET Project
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
            <input ref={folderInputRef} type="file" className="hidden" onChange={handleFolderSelect} {...({ webkitdirectory: '' } as any)} />
          </div>
        ) : (
          <div className="max-w-2xl w-full px-6 max-h-screen py-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-1">Visulend</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">Previously analyzed projects</p>
            </div>
            <div className="overflow-y-auto max-h-[calc(100vh-240px)] space-y-4">
              {projects.map(p => (
                <div key={p.projectName}>
                  <h3 className="text-sm font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-2">{p.projectName}</h3>
                  <div className="space-y-2">
                    {p.analyses.map(a => (
                      <button
                        key={a.filename}
                        onClick={() => handleLoadAnalysis(p.projectName, a.filename)}
                        className="w-full flex items-center justify-between bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-3 hover:border-blue-400 dark:hover:border-blue-600 transition-colors text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${a.framework === '.NET' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'}`}>
                            {a.framework || 'Spring Boot'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <p className="text-xs text-gray-500 dark:text-gray-400">{a.timestamp}</p>
                          <div className="text-right text-xs text-gray-500 dark:text-gray-400">
                            <p>{a.nodeCount} nodes</p>
                            <p>{a.edgeCount} edges</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-3 mt-6">
              <button className="px-4 py-2 bg-emerald-600 text-white text-sm rounded-lg hover:bg-emerald-700 transition-colors" onClick={handleSpringBootClick}>
                Analyze Spring Boot Project
              </button>
              <button className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors" onClick={handleDotNetClick}>
                Analyze .NET Project
              </button>
              <button className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" onClick={() => fileInputRef.current?.click()}>
                Open JSON File
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
            <input ref={folderInputRef} type="file" className="hidden" onChange={handleFolderSelect} {...({ webkitdirectory: '' } as any)} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="w-screen h-screen flex flex-col bg-white dark:bg-gray-950">
      <header className="flex items-center gap-4 px-4 py-2 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 z-10">
        <h1 className="text-lg font-bold text-gray-800 dark:text-gray-200 whitespace-nowrap">Visulend</h1>
        <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 rounded px-2 py-0.5">
          {graph.projectName}
        </span>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {graph.nodes.length} nodes · {graph.edges.length} edges
        </span>
        <div className="flex-1 max-w-md">
          <SearchBar onSearch={setSearchQuery} />
        </div>
        <button onClick={() => setDark(d => !d)} className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 border border-gray-300 dark:border-gray-700 rounded px-2 py-1">
          {dark ? '☀️' : '🌙'}
        </button>
        <button onClick={() => setZincirMode(z => !z)} className={`text-xs border rounded px-2 py-1 transition-colors ${zincirMode ? 'bg-blue-600 text-white border-blue-600' : 'text-gray-500 dark:text-gray-400 border-gray-300 dark:border-gray-700 hover:text-gray-700 dark:hover:text-gray-300'}`}>
          ⛓️ Chain
        </button>
        <button onClick={() => { setGraph(null); setSelectedNode(null) }} className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 border border-gray-300 dark:border-gray-700 rounded px-2 py-1">
          Back to Projects
        </button>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {selectedNode && (
          <div className="w-80 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 overflow-hidden">
            <DetailPanel node={selectedNode} incomingEdges={incomingEdges} outgoingEdges={outgoingEdges} onClose={() => setSelectedNode(null)} />
          </div>
        )}
        <div className="flex-1">
          <GraphCanvas graph={graph} searchQuery={searchQuery} direction="LR" focusMode="backward-1hop" zincirMode={zincirMode} onNodeSelect={setSelectedNode} onEdgeInfo={handleEdgesChange} />
        </div>
      </div>
    </div>
  )
}
