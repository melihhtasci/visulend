using System.Text.Json;
using VisulendDotnet.Analyzers;

var projectPath = "";
var outputFile = "";

for (int i = 0; i < args.Length; i++)
{
    if (args[i] is "-p" or "--project" && i + 1 < args.Length)
        projectPath = args[i + 1];
    if (args[i] is "-o" or "--output" && i + 1 < args.Length)
        outputFile = args[i + 1];
}

if (string.IsNullOrEmpty(projectPath))
{
    Console.Error.WriteLine("Usage: visulend-dotnet -p <projectDir> [-o <outputFile>]");
    return 1;
}

try
{
    var analyzer = new ProjectAnalyzer();
    var graph = analyzer.Analyze(projectPath);

    var json = JsonSerializer.Serialize(graph, new JsonSerializerOptions
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    });

    if (!string.IsNullOrEmpty(outputFile))
    {
        var dir = Path.GetDirectoryName(outputFile);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
        File.WriteAllText(outputFile, json);
        Console.WriteLine($"Done! {graph.Nodes.Count} nodes, {graph.Edges.Count} edges");
        Console.WriteLine($"Output: {outputFile}");
    }
    else
    {
        Console.WriteLine(json);
    }

    return 0;
}
catch (Exception ex)
{
    Console.Error.WriteLine($"Error: {ex.Message}");
    return 1;
}
