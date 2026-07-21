import express from 'express'
import multer from 'multer'
import { execSync } from 'child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'fs'
import { join, sep } from 'path'
import { tmpdir } from 'os'
import crypto from 'crypto'

const app = express()
app.use(express.json({ limit: '50mb' }))

const DATA_DIR = join(process.cwd(), 'data')
const JAVA_CLI_DIR = join(process.cwd(), '..', 'cli-java')
const JAR_PATH = join(JAVA_CLI_DIR, 'target', 'visulend-cli.jar')
const DOTNET_CLI_DIR = join(process.cwd(), '..', 'cli-dotnet')
const DOTNET_EXE_PATH = join(DOTNET_CLI_DIR, 'bin', 'Release', 'net8.0', 'visulend-dotnet')

function ensureCliJar() {
  if (!existsSync(JAR_PATH)) {
    console.log('Building CLI JAR...')
    execSync('mvn package -q', { cwd: JAVA_CLI_DIR, stdio: 'inherit' })
  }
}

function ensureDotnetCli() {
  if (!existsSync(DOTNET_EXE_PATH)) {
    console.log('Building .NET CLI...')
    execSync('dotnet publish -c Release', { cwd: DOTNET_CLI_DIR, stdio: 'inherit' })
  }
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 200 * 1024 * 1024 } })

function findProjectRoot(dir) {
  const markers = ['pom.xml', 'build.gradle', 'build.gradle.kts', '*.csproj']
  for (const name of markers) {
    if (name.includes('*')) {
      const matches = readdirSync(dir).filter(f => f.endsWith('.csproj'))
      if (matches.length > 0) return dir
    } else {
      if (existsSync(join(dir, name))) return dir
    }
  }
  const entries = readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    const sub = join(dir, entry.name)
    for (const name of markers) {
      if (name.includes('*')) {
        const matches = readdirSync(sub).filter(f => f.endsWith('.csproj'))
        if (matches.length > 0) return sub
      } else {
        if (existsSync(join(sub, name))) return sub
      }
    }
  }
  return null
}

function detectProjectType(root) {
  if (existsSync(join(root, 'pom.xml'))) return 'java'
  if (readdirSync(root).some(f => f.endsWith('.csproj'))) return 'dotnet'
  return null
}

app.post('/api/analyze-upload', (req, res, next) => {
  upload.array('files')(req, res, err => {
    if (err) return res.status(400).json({ error: 'Upload error: ' + err.message })

    try {
      const allFiles = req.files
      const paths = req.body.paths
      const projectType = req.body.projectType || 'java'
      if (!allFiles || allFiles.length === 0) {
        return res.status(400).json({ error: 'No files received from the selected folder.' })
      }

      const workDir = join(tmpdir(), 'visulend-' + crypto.randomBytes(8).toString('hex'))
      mkdirSync(workDir, { recursive: true })

      const filePairs = allFiles.map((f, i) => ({
        buffer: f.buffer,
        relative: (paths && paths[i]) || f.originalname,
      }))

      const filteredPairs = filePairs.filter(p => {
        const parts = p.relative.split(/[/\\]/)
        return !parts.some(part => part.startsWith('.') || part === 'target' || part === 'node_modules')
      })

      if (filteredPairs.length === 0) {
        rmSync(workDir, { recursive: true, force: true })
        return res.status(400).json({ error: 'No source files found. The selected folder might be empty or contain only hidden files.' })
      }

      for (const pair of filteredPairs) {
        const absPath = join(workDir, pair.relative)
        mkdirSync(join(absPath, '..'), { recursive: true })
        writeFileSync(absPath, pair.buffer)
      }

      const projectRoot = findProjectRoot(workDir)
      if (!projectRoot) {
        rmSync(workDir, { recursive: true, force: true })
        const hint = projectType === 'java'
          ? 'pom.xml or build.gradle'
          : '.csproj file'
        return res.status(400).json({ error: `Selected folder does not contain ${hint}. Make sure you selected a valid project root.` })
      }

      const detectedType = detectProjectType(projectRoot)
      if (!detectedType) {
        rmSync(workDir, { recursive: true, force: true })
        return res.status(400).json({ error: 'Could not detect project type (pom.xml or .csproj not found at root).' })
      }

      if (detectedType === 'java' && !existsSync(join(projectRoot, 'src/main/java'))) {
        rmSync(workDir, { recursive: true, force: true })
        return res.status(400).json({ error: 'Could not find src/main/java in the selected folder. Make sure you selected the Spring Boot project root.' })
      }

      if (detectedType === 'dotnet') {
        const csFiles = readdirSync(projectRoot, { recursive: true }).filter(f => f.endsWith('.cs'))
        // Check there's at least a Program.cs or Startup.cs
        if (!csFiles.some(f => f.endsWith('Program.cs') || f.endsWith('Startup.cs'))) {
          rmSync(workDir, { recursive: true, force: true })
          return res.status(400).json({ error: 'Could not find Program.cs or Startup.cs in the project. Make sure you selected a valid .NET project root.' })
        }
      }

      if (detectedType === 'java') ensureCliJar()
      else ensureDotnetCli()

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')

      console.log(`Analyzing ${filteredPairs.length} files (${detectedType})...`)
      const outputPath = join(workDir, 'output.json')
      if (detectedType === 'java') {
        execSync(`java -jar "${JAR_PATH}" -p "${projectRoot}" -o "${outputPath}"`, { stdio: 'pipe', timeout: 120000 })
      } else {
        execSync(`"${DOTNET_EXE_PATH}" -p "${projectRoot}" -o "${outputPath}"`, { stdio: 'pipe', timeout: 120000 })
      }

      const data = JSON.parse(readFileSync(outputPath, 'utf-8'))
      const projectName = projectRoot === workDir ? 'project-' + timestamp : projectRoot.split(sep).pop()

      data.projectFramework = detectedType === 'java' ? 'Spring Boot' : '.NET'

      const projectDir = join(DATA_DIR, projectName)
      mkdirSync(projectDir, { recursive: true })
      const finalPath = join(projectDir, `${timestamp}.json`)
      writeFileSync(finalPath, JSON.stringify(data))

      rmSync(workDir, { recursive: true, force: true })

      res.json(data)
    } catch (err) {
      const msg = err.stderr ? err.stderr.toString() : (err.message || 'Unknown error')
      console.error('Analysis error:', msg)
      res.status(500).json({ error: msg })
    }
  })
})

app.get('/api/projects', (_req, res) => {
  if (!existsSync(DATA_DIR)) return res.json([])

  try {
    const entries = readdirSync(DATA_DIR, { withFileTypes: true })
    const projectList = entries
      .filter(d => d.isDirectory())
      .map(d => {
        const dir = join(DATA_DIR, d.name)
        let files
        try { files = readdirSync(dir) } catch { return null }
        const jsonFiles = files.filter(f => f.endsWith('.json')).sort().reverse().slice(0, 3)
        if (jsonFiles.length === 0) return null

        const analyses = jsonFiles.map(f => {
          try {
            const raw = readFileSync(join(dir, f), 'utf-8')
            const data = JSON.parse(raw)
            return {
              timestamp: f.replace('.json', ''),
              filename: f,
              nodeCount: data.nodes?.length || 0,
              edgeCount: data.edges?.length || 0,
              framework: data.projectFramework || 'Spring Boot',
            }
          } catch { return null }
        }).filter(Boolean)

        if (analyses.length === 0) return null
        return {
          projectName: d.name,
          analyses,
          lastRun: analyses[0]?.timestamp || '',
          framework: analyses[0]?.framework || 'Spring Boot',
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.lastRun.localeCompare(a.lastRun))

    res.json(projectList)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/data/:project/:filename', (req, res) => {
  const filePath = join(DATA_DIR, req.params.project, req.params.filename)
  if (!filePath.startsWith(DATA_DIR) || !existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' })
  }
  try {
    const data = JSON.parse(readFileSync(filePath, 'utf-8'))
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.listen(3001, () => {
  console.log('Visulend server running on http://localhost:3001')
})
