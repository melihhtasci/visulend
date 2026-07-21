using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using VisulendDotnet.Models;

namespace VisulendDotnet.Analyzers;

public class ProjectAnalyzer
{
    private readonly Graph _graph = new();
    private readonly Dictionary<string, Node> _nodeMap = new();
    private readonly Dictionary<string, string> _namespaceToName = new();
    private readonly List<(CompilationUnitSyntax Root, string FilePath)> _units = new();
    private string? _sourceDir;

    public Graph Analyze(string projectPath)
    {
        var scanner = new ProjectScanner();
        scanner.Scan(projectPath);
        _sourceDir = scanner.SourceDir!;
        _graph.ProjectName = ProjectScanner.GetProjectName(projectPath);

        var csFiles = scanner.FindAllCsFiles();
        foreach (var file in csFiles)
        {
            try
            {
                var code = File.ReadAllText(file);
                var tree = CSharpSyntaxTree.ParseText(code);
                var root = tree.GetCompilationUnitRoot();
                _units.Add((root, file));
            }
            catch { }
        }

        // Phase 1: Classify all types
        foreach (var (root, file) in _units)
            ProcessClass(root, file);

        // Phase 2: Resolve dependencies (DI)
        foreach (var (root, _) in _units)
            ResolveDependencies(root);

        // Phase 3: Resolve method calls
        foreach (var (root, _) in _units)
            ResolveMethodCalls(root);

        RemoveDuplicateEdges();
        AssignFilePaths();

        return _graph;
    }

    private void ProcessClass(CompilationUnitSyntax root, string filePath)
    {
        var ns = root.ChildNodes().OfType<NamespaceDeclarationSyntax>().FirstOrDefault()
                 ?? (BaseNamespaceDeclarationSyntax?)root.ChildNodes().OfType<FileScopedNamespaceDeclarationSyntax>().FirstOrDefault();
        var namespaceName = ns?.Name.ToString() ?? "";

        foreach (var classDecl in root.DescendantNodes().OfType<ClassDeclarationSyntax>())
        {
            var nodeType = Classify(classDecl);
            if (nodeType == null) continue;

            var name = classDecl.Identifier.Text;
            var fqn = string.IsNullOrEmpty(namespaceName) ? name : $"{namespaceName}.{name}";

            var node = new Node
            {
                Id = name,
                Type = nodeType.ToString()!,
                Name = name,
                PackageName = namespaceName,
                Description = ""
            };

            _namespaceToName[fqn] = name;

            if (nodeType == NodeType.Controller)
            {
                foreach (var method in classDecl.Members.OfType<MethodDeclarationSyntax>())
                {
                    var endpoint = ExtractEndpoint(method);
                    if (endpoint != null) node.Endpoints.Add(endpoint);

                    var paramTypes = method.ParameterList.Parameters
                        .Select(p => p.Type?.ToString() ?? "object")
                        .ToList();
                    node.Methods.Add(new MethodInfo
                    {
                        Name = method.Identifier.Text,
                        ParameterTypes = paramTypes,
                        ReturnType = method.ReturnType.ToString(),
                        Description = ""
                    });
                }
            }

            if (nodeType == NodeType.Entity)
            {
                foreach (var prop in classDecl.Members.OfType<PropertyDeclarationSyntax>())
                {
                    node.Fields.Add(new FieldInfo
                    {
                        Name = prop.Identifier.Text,
                        Type = prop.Type.ToString(),
                        Description = ""
                    });
                }
            }

            if (nodeType == NodeType.Repository)
            {
                var entityType = ExtractEntityFromRepository(classDecl);
                if (entityType != null) node.Description = entityType;
            }

            _nodeMap[name] = node;
            _graph.Nodes.Add(node);
        }
    }

    private NodeType? Classify(ClassDeclarationSyntax classDecl)
    {
        var attrs = classDecl.AttributeLists.SelectMany(a => a.Attributes)
            .Select(a => a.Name.ToString())
            .ToHashSet();

        if (attrs.Any(a => a is "ApiController" or "Controller" or "Microsoft.AspNetCore.Mvc.ApiController"))
            return NodeType.Controller;

        if (attrs.Contains("Service") || attrs.Contains("Microsoft.Extensions.DependencyInjection.Service"))
            return NodeType.Service;

        if (classDecl.Identifier.Text.EndsWith("Service"))
            return NodeType.Service;

        if (classDecl.Identifier.Text.EndsWith("Repository"))
            return NodeType.Repository;

        if (classDecl.BaseList?.Types.Any(t =>
                t.Type.ToString().Contains("DbContext") ||
                t.Type.ToString().Contains("DbSet")) == true)
            return NodeType.Repository;

        if (attrs.Contains("Table") || attrs.Contains("Key") ||
            attrs.Contains("Entity") || attrs.Contains("Column"))
            return NodeType.Entity;

        return null;
    }

    private Endpoint? ExtractEndpoint(MethodDeclarationSyntax method)
    {
        var attrs = method.AttributeLists.SelectMany(a => a.Attributes).ToList();

        string? httpMethod = null;
        string? path = null;

        foreach (var attr in attrs)
        {
            var name = attr.Name.ToString();
            httpMethod = name switch
            {
                "HttpGet" or "Microsoft.AspNetCore.Mvc.HttpGet" => "GET",
                "HttpPost" or "Microsoft.AspNetCore.Mvc.HttpPost" => "POST",
                "HttpPut" or "Microsoft.AspNetCore.Mvc.HttpPut" => "PUT",
                "HttpDelete" or "Microsoft.AspNetCore.Mvc.HttpDelete" => "DELETE",
                "HttpPatch" or "Microsoft.AspNetCore.Mvc.HttpPatch" => "PATCH",
                _ => httpMethod
            };

            if (attr.ArgumentList != null && httpMethod != null)
            {
                var firstArg = attr.ArgumentList.Arguments.FirstOrDefault();
                if (firstArg != null)
                {
                    path = firstArg.Expression switch
                    {
                        LiteralExpressionSyntax lit => lit.Token.ValueText,
                        _ => null
                    };
                }
            }
        }

        if (httpMethod == null) return null;

        // Also check [Route] on class
        var classDecl = method.Ancestors().OfType<ClassDeclarationSyntax>().FirstOrDefault();
        var route = classDecl?.AttributeLists
            .SelectMany(a => a.Attributes)
            .FirstOrDefault(a => a.Name.ToString() is "Route" or "Microsoft.AspNetCore.Mvc.Route");

        var routePath = "";
        if (route?.ArgumentList != null)
        {
            var arg = route.ArgumentList.Arguments.FirstOrDefault();
            if (arg?.Expression is LiteralExpressionSyntax lit)
                routePath = lit.Token.ValueText.TrimEnd('/');
        }

        var fullPath = "/" + string.Join("/", new[] { routePath, path?.TrimStart('/') ?? "" }.Where(p => !string.IsNullOrEmpty(p)));
        return new Endpoint
        {
            Path = fullPath.Replace("//", "/"),
            Method = httpMethod,
            Description = httpMethod
        };
    }

    private string? ExtractEntityFromRepository(ClassDeclarationSyntax repoDecl)
    {
        foreach (var member in repoDecl.Members)
        {
            if (member is PropertyDeclarationSyntax prop && prop.Type is GenericNameSyntax generic)
            {
                if (generic.Identifier.Text == "DbSet" && generic.TypeArgumentList.Arguments.Count == 1)
                {
                    return generic.TypeArgumentList.Arguments[0].ToString();
                }
            }
        }

        var baseType = repoDecl.BaseList?.Types.FirstOrDefault();
        if (baseType != null)
        {
            var baseStr = baseType.Type.ToString();
            if (baseStr.Contains("<"))
            {
                var entity = baseStr.Split('<')[1].Split('>')[0];
                return entity;
            }
        }

        return null;
    }

    private void ResolveDependencies(CompilationUnitSyntax root)
    {
        foreach (var classDecl in root.DescendantNodes().OfType<ClassDeclarationSyntax>())
        {
            var ownerName = classDecl.Identifier.Text;
            if (!_nodeMap.ContainsKey(ownerName)) continue;

            var injectedTypes = new HashSet<string>();

            // Constructor injection
            foreach (var ctor in classDecl.Members.OfType<ConstructorDeclarationSyntax>())
            {
                foreach (var param in ctor.ParameterList.Parameters)
                {
                    var typeName = param.Type?.ToString() ?? "";
                    if (typeName.Length > 0 && char.IsUpper(typeName[0]))
                        injectedTypes.Add(typeName);
                }
            }

            // [FromServices] injection
            foreach (var method in classDecl.Members.OfType<MethodDeclarationSyntax>())
            {
                foreach (var param in method.ParameterList.Parameters)
                {
                    if (param.AttributeLists.SelectMany(a => a.Attributes)
                        .Any(a => a.Name.ToString().Contains("FromServices")))
                    {
                        injectedTypes.Add(param.Type?.ToString() ?? "");
                    }
                }
            }

            foreach (var injected in injectedTypes)
            {
                if (_nodeMap.ContainsKey(injected))
                    _graph.Edges.Add(new Edge(ownerName, injected, EdgeType.Injects, ""));
            }
        }
    }

    private void ResolveMethodCalls(CompilationUnitSyntax root)
    {
        foreach (var classDecl in root.DescendantNodes().OfType<ClassDeclarationSyntax>())
        {
            var ownerName = classDecl.Identifier.Text;
            if (!_nodeMap.ContainsKey(ownerName)) continue;
            var owner = _nodeMap[ownerName];
            if (owner.Type == "Entity") continue;

            foreach (var method in classDecl.Members.OfType<MethodDeclarationSyntax>())
            {
                var methodName = method.Identifier.Text;

                var invocations = method.DescendantNodes().OfType<InvocationExpressionSyntax>();
                foreach (var invocation in invocations)
                {
                    // Find target by scope
                    var target = FindTargetByScope(invocation, classDecl);
                    if (target == null || target.Id == ownerName) continue;

                    if (target.Type == "Repository")
                    {
                        _graph.Edges.Add(new Edge(ownerName, target.Id, EdgeType.Uses, methodName));

                        var calledMethod = invocation.Expression switch
                        {
                            MemberAccessExpressionSyntax ma => ma.Name.Identifier.Text,
                            _ => ""
                        };
                        var crudType = ResolveCrud(target, calledMethod);
                        if (crudType != null)
                        {
                            var entityId = target.Description;
                            if (!string.IsNullOrEmpty(entityId) && _nodeMap.ContainsKey(entityId))
                                _graph.Edges.Add(new Edge(ownerName, entityId, crudType.Value, calledMethod));
                        }
                    }
                    else if (target.Type == "Service" || target.Type == "Controller")
                    {
                        _graph.Edges.Add(new Edge(ownerName, target.Id, EdgeType.Calls, methodName));
                    }
                }
            }
        }
    }

    private Node? FindTargetByScope(InvocationExpressionSyntax invocation, ClassDeclarationSyntax classDecl)
    {
        var expr = invocation.Expression;
        if (expr is not MemberAccessExpressionSyntax memberAccess) return null;
        var scopeName = memberAccess.Expression.ToString();

        // Check fields (private readonly ServiceX _service)
        foreach (var field in classDecl.Members.OfType<FieldDeclarationSyntax>())
        {
            foreach (var variable in field.Declaration.Variables)
            {
                if (variable.Identifier.Text == scopeName)
                {
                    var typeName = field.Declaration.Type.ToString();
                    if (_nodeMap.ContainsKey(typeName)) return _nodeMap[typeName];
                    break;
                }
            }
        }

        // Check constructor parameters
        foreach (var ctor in classDecl.Members.OfType<ConstructorDeclarationSyntax>())
        {
            foreach (var param in ctor.ParameterList.Parameters)
            {
                if (param.Identifier.Text == scopeName)
                {
                    var typeName = param.Type?.ToString() ?? "";
                    if (_nodeMap.ContainsKey(typeName)) return _nodeMap[typeName];
                    break;
                }
            }
        }

        // Check if scope is a type name directly
        if (_nodeMap.ContainsKey(scopeName)) return _nodeMap[scopeName];

        return null;
    }

    private EdgeType? ResolveCrud(Node repositoryNode, string calledMethodName)
    {
        if (repositoryNode.Type != "Repository") return null;

        var name = calledMethodName.ToLower();

        if (name.StartsWith("add") || name.StartsWith("create") || name.StartsWith("insert")
            || name.StartsWith("save") || name.StartsWith("persist"))
            return EdgeType.Creates;

        if (name.StartsWith("delete") || name.StartsWith("remove") || name.StartsWith("clear")
            || name.StartsWith("erase"))
            return EdgeType.Deletes;

        if (name.StartsWith("update") || name.StartsWith("edit") || name.StartsWith("set")
            || name.StartsWith("change") || name.StartsWith("modify"))
            return EdgeType.Updates;

        if (name.StartsWith("find") || name.StartsWith("get") || name.StartsWith("read")
            || name.StartsWith("search") || name.StartsWith("query") || name.StartsWith("count")
            || name.StartsWith("exists") || name.StartsWith("list") || name.StartsWith("toList"))
            return EdgeType.Reads;

        return EdgeType.Modifies;
    }

    private void RemoveDuplicateEdges()
    {
        var seen = new HashSet<string>();
        var unique = new List<Edge>();
        foreach (var edge in _graph.Edges)
        {
            var key = $"{edge.From}->{edge.To}:{edge.Type}";
            if (seen.Add(key)) unique.Add(edge);
        }
        _graph.Edges = unique;
    }

    private void AssignFilePaths()
    {
        foreach (var (root, filePath) in _units)
        {
            if (_sourceDir == null) continue;
            var relPath = Path.GetRelativePath(_sourceDir, filePath);
            foreach (var classDecl in root.DescendantNodes().OfType<ClassDeclarationSyntax>())
            {
                var name = classDecl.Identifier.Text;
                if (_nodeMap.TryGetValue(name, out var node))
                    node.File = relPath.Replace('\\', '/');
            }
        }
    }
}
