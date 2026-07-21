using System.Xml.Linq;

namespace VisulendDotnet.Analyzers;

public class ProjectScanner
{
    public string? ProjectFile { get; private set; }
    public string? SourceDir { get; private set; }

    public void Scan(string projectPath)
    {
        if (Directory.Exists(projectPath))
        {
            var csproj = Directory.GetFiles(projectPath, "*.csproj").FirstOrDefault();
            if (csproj != null)
            {
                ProjectFile = csproj;
                SourceDir = projectPath;
                return;
            }

            var src = Path.Combine(projectPath, "src");
            if (Directory.Exists(src))
            {
                csproj = Directory.GetFiles(src, "*.csproj", SearchOption.AllDirectories).FirstOrDefault();
                if (csproj != null)
                {
                    ProjectFile = csproj;
                    SourceDir = Path.GetDirectoryName(csproj)!;
                    return;
                }
            }

            throw new IOException($"Could not find .csproj in {projectPath}");
        }

        if (File.Exists(projectPath) && projectPath.EndsWith(".csproj"))
        {
            ProjectFile = projectPath;
            SourceDir = Path.GetDirectoryName(projectPath)!;
            return;
        }

        throw new IOException($"Project path not found: {projectPath}");
    }

    public List<string> FindAllCsFiles()
    {
        if (SourceDir == null) return new();
        return Directory.GetFiles(SourceDir, "*.cs", SearchOption.AllDirectories)
            .Where(f => !f.Contains(Path.DirectorySeparatorChar + "obj" + Path.DirectorySeparatorChar)
                     && !f.Contains(Path.DirectorySeparatorChar + "bin" + Path.DirectorySeparatorChar))
            .OrderBy(f => f)
            .ToList();
    }

    public static string GetProjectName(string projectPath)
    {
        var name = Path.GetFileName(projectPath.TrimEnd(Path.DirectorySeparatorChar, '/'));
        if (name.EndsWith(".csproj")) name = Path.GetFileNameWithoutExtension(name);
        return name;
    }
}
