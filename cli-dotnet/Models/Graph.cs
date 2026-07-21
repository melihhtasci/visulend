using System.Text.Json.Serialization;

namespace VisulendDotnet.Models;

public class Graph
{
    [JsonPropertyName("projectName")]
    public string ProjectName { get; set; } = "";

    [JsonPropertyName("nodes")]
    public List<Node> Nodes { get; set; } = new();

    [JsonPropertyName("edges")]
    public List<Edge> Edges { get; set; } = new();
}

public class Node
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = "";

    [JsonPropertyName("type")]
    public string Type { get; set; } = "";

    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("packageName")]
    public string PackageName { get; set; } = "";

    [JsonPropertyName("file")]
    public string File { get; set; } = "";

    [JsonPropertyName("description")]
    public string Description { get; set; } = "";

    [JsonPropertyName("endpoints")]
    public List<Endpoint> Endpoints { get; set; } = new();

    [JsonPropertyName("methods")]
    public List<MethodInfo> Methods { get; set; } = new();

    [JsonPropertyName("fields")]
    public List<FieldInfo> Fields { get; set; } = new();
}

public class Edge
{
    [JsonPropertyName("from")]
    public string From { get; set; } = "";

    [JsonPropertyName("to")]
    public string To { get; set; } = "";

    [JsonPropertyName("type")]
    public string Type { get; set; } = "";

    [JsonPropertyName("method")]
    public string Method { get; set; } = "";

    public Edge() { }

    public Edge(string from, string to, EdgeType type, string method)
    {
        From = from;
        To = to;
        Type = type.ToString();
        Method = method;
    }
}

public class Endpoint
{
    [JsonPropertyName("path")]
    public string Path { get; set; } = "";

    [JsonPropertyName("method")]
    public string Method { get; set; } = "";

    [JsonPropertyName("description")]
    public string Description { get; set; } = "";
}

public class MethodInfo
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("parameterTypes")]
    public List<string> ParameterTypes { get; set; } = new();

    [JsonPropertyName("returnType")]
    public string ReturnType { get; set; } = "";

    [JsonPropertyName("description")]
    public string Description { get; set; } = "";
}

public class FieldInfo
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("type")]
    public string Type { get; set; } = "";

    [JsonPropertyName("description")]
    public string Description { get; set; } = "";
}
