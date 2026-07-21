# Visulend

Code visualization tool that reverse-engineers Spring Boot and .NET projects into interactive dependency graphs.

## Features

- Upload a project folder → auto-detects Spring Boot (pom.xml) or .NET (.csproj)
- Parses source code into a 5-layer graph: Project → Controller → Service → Repository → Entity
- Interactive zoom/pan graph with search, detail panel, chain focus mode
- CRUD edge detection (Calls, Injects, Uses, Modifies, Creates, Reads, Updates, Deletes)
- Project gallery — previously analyzed projects saved locally

![Project Gallery](screenshot-home.png)
![Interactive Graph](screenshot-graph.png)
![Node Detail Panel](screenshot-detail.png)

## Architecture

```
visulend/
├── cli-java/          # Java CLI (Maven, JavaParser)
│   └── visulend-cli.jar   # -p <projectDir> -o <output.json>
├── cli-dotnet/        # .NET CLI (Roslyn)
│   └── visulend-dotnet    # -p <projectDir> -o <output.json>
└── web/               # Express + React + Vite
    ├── server.js          # REST API (analyze, projects, data)
    └── src/               # React frontend (xyflow graph)
```

## Getting Started

```bash
git clone <repo-url>
cd visulend/web
npm install
npm run dev
```

Opens http://localhost:5173. The API server runs on port 3001 (auto-proxied by Vite).

In the browser, drag & drop a JSON file or select a project folder to analyze.

### Packages

| Dependency | Purpose |
|---|---|
| `react` / `react-dom` | UI framework |
| `@xyflow/react` | Interactive graph rendering |
| `express` | REST API server |
| `multer` | File upload handling |
| `concurrently` | Run API + Vite in parallel |
| `vite` | Development server & bundler |
| `tailwindcss` | Utility-first CSS |
| `typescript` | Type checking |

## Requirements

- **Java CLI**: Java 17+, Maven
- **.NET CLI**: .NET 8 SDK
- **Web UI**: Node.js 20+
