package com.visulend.parser;

import com.github.javaparser.ParserConfiguration;
import com.github.javaparser.ParserConfiguration.LanguageLevel;
import com.github.javaparser.StaticJavaParser;
import com.github.javaparser.ast.CompilationUnit;
import com.github.javaparser.ast.body.*;
import com.github.javaparser.ast.expr.AnnotationExpr;
import com.github.javaparser.ast.expr.MethodCallExpr;
import com.github.javaparser.ast.type.ClassOrInterfaceType;
import com.github.javaparser.resolution.declarations.ResolvedMethodDeclaration;
import com.github.javaparser.symbolsolver.JavaSymbolSolver;
import com.github.javaparser.symbolsolver.resolution.typesolvers.CombinedTypeSolver;
import com.github.javaparser.symbolsolver.resolution.typesolvers.JavaParserTypeSolver;
import com.github.javaparser.symbolsolver.resolution.typesolvers.ReflectionTypeSolver;
import com.visulend.model.*;

import java.nio.file.Path;
import java.util.*;
import java.util.stream.Collectors;

public class ProjectAnalyzer {

    private final Path projectPath;
    private final AnnotationDetector annotationDetector = new AnnotationDetector();
    private final EndpointExtractor endpointExtractor = new EndpointExtractor();
    private final EntityAnalyzer entityAnalyzer = new EntityAnalyzer();
    private final DescriptionInferer descriptionInferer = new DescriptionInferer();

    private final Map<String, Node> nodeMap = new HashMap<>();
    private final Map<String, String> qualifiedNameToSimple = new HashMap<>();
    private final Graph graph = new Graph();
    private ProjectScanner scanner;

    public ProjectAnalyzer(Path projectPath) {
        this.projectPath = projectPath;
    }

    public Graph analyze() throws Exception {
        scanner = new ProjectScanner(projectPath);
        scanner.scan();

        CombinedTypeSolver typeSolver = new CombinedTypeSolver();
        typeSolver.add(new JavaParserTypeSolver(scanner.getSourceDir().toFile()));
        typeSolver.add(new ReflectionTypeSolver(false));

        ParserConfiguration config = new ParserConfiguration()
            .setLanguageLevel(LanguageLevel.JAVA_21)
            .setSymbolResolver(new JavaSymbolSolver(typeSolver));

        StaticJavaParser.setConfiguration(config);

        List<Path> javaFiles = scanner.findAllJavaFiles();
        List<CompilationUnit> units = new ArrayList<>();

        for (Path file : javaFiles) {
            try {
                com.github.javaparser.StaticJavaParser.setConfiguration(config);
                CompilationUnit cu = com.github.javaparser.StaticJavaParser.parse(file);
                units.add(cu);
            } catch (Exception e) {
                System.err.println("  [WARN] Failed to parse: " + file + " - " + e.getMessage());
            }
        }

        graph.setProjectName(projectPath.getFileName().toString());

        for (CompilationUnit cu : units) {
            processCompilationUnit(cu);
        }

        for (CompilationUnit cu : units) {
            resolveDependencies(cu);
        }

        for (CompilationUnit cu : units) {
            resolveMethodCalls(cu);
        }

        deduplicateEdges();
        assignFilePaths(javaFiles);
        return graph;
    }

    private void processCompilationUnit(CompilationUnit cu) {
        String packageName = cu.getPackageDeclaration()
            .map(pd -> pd.getNameAsString())
            .orElse("");

        for (TypeDeclaration<?> typeDecl : cu.getTypes()) {
            if (!(typeDecl instanceof ClassOrInterfaceDeclaration classDecl)) continue;
            if (classDecl.isInterface() && !isRepositoryInterface(classDecl)) continue;

            List<AnnotationExpr> annotations = classDecl.getAnnotations();
            NodeType nodeType = classify(classDecl, annotations);

            if (nodeType == null) continue;

            String simpleName = classDecl.getNameAsString();
            String qualifiedName = packageName + "." + simpleName;
            String description = "";

            Node node = new Node(simpleName, nodeType, simpleName, packageName, description);
            qualifiedNameToSimple.put(qualifiedName, simpleName);

            if (nodeType == NodeType.CONTROLLER) {
                List<MethodDeclaration> methods = classDecl.getMethods();
                node.getEndpoints().addAll(endpointExtractor.extract(annotations, methods));
            }

            for (MethodDeclaration method : classDecl.getMethods()) {
                if (method.isAnnotationPresent("JsonIgnore")) continue;
                List<String> paramTypes = method.getParameters().stream()
                    .map(p -> p.getType().asString())
                    .toList();
                String returnType = method.getType().asString();
                String methodDesc = "";
                node.getMethods().add(new MethodInfo(
                    method.getNameAsString(), paramTypes, returnType, methodDesc
                ));
            }

            if (nodeType == NodeType.ENTITY) {
                List<FieldDeclaration> fields = classDecl.getFields();
                node.getFields().addAll(entityAnalyzer.extractFields(fields));
            }

            if (nodeType == NodeType.REPOSITORY) {
                for (ClassOrInterfaceType cit : classDecl.getExtendedTypes()) {
                    String baseName = cit.getNameAsString();
                    if (!cit.getTypeArguments().isEmpty()) {
                        String entityType = cit.getTypeArguments().get().get(0).asString();
                        node.setDescription(baseName);
                        if (nodeMap.containsKey(entityType)) {
                            graph.addEdge(new Edge(simpleName, entityType, EdgeType.USES, ""));
                        }
                    }
                }
            }

            nodeMap.put(simpleName, node);
            graph.addNode(node);
        }
    }

    private NodeType classify(ClassOrInterfaceDeclaration classDecl, List<AnnotationExpr> annotations) {
        if (annotationDetector.isRestController(annotations)) return NodeType.CONTROLLER;
        if (annotationDetector.isService(annotations)) return NodeType.SERVICE;
        if (annotationDetector.isRepository(annotations)) return NodeType.REPOSITORY;
        if (isRepositoryInterface(classDecl)) return NodeType.REPOSITORY;
        if (annotationDetector.isEntity(annotations)) return NodeType.ENTITY;
        if (annotationDetector.hasAnnotation(annotations, "Component")) return NodeType.SERVICE;
        return null;
    }

    private boolean isRepositoryInterface(ClassOrInterfaceDeclaration classDecl) {
        if (!classDecl.isInterface()) return false;
        return classDecl.getExtendedTypes().stream()
            .anyMatch(t -> {
                String name = t.asString();
                return name.contains("JpaRepository") || name.contains("CrudRepository")
                    || name.contains("MongoRepository") || name.contains("PagingAndSortingRepository");
            });
    }

    private void resolveDependencies(CompilationUnit cu) {
        for (TypeDeclaration<?> typeDecl : cu.getTypes()) {
            if (!(typeDecl instanceof ClassOrInterfaceDeclaration classDecl)) continue;
            String ownerName = classDecl.getNameAsString();
            Node owner = nodeMap.get(ownerName);
            if (owner == null) continue;

            Set<String> injectedTypes = new HashSet<>();

            for (FieldDeclaration field : classDecl.getFields()) {
                if (annotationDetector.isAutowired(field.getAnnotations())) {
                    String fieldType = field.getElementType().asString();
                    injectedTypes.add(fieldType);
                }
            }

            for (ConstructorDeclaration ctor : classDecl.getConstructors()) {
                for (Parameter param : ctor.getParameters()) {
                    if (!isSimpleType(param.getType().asString())) {
                        injectedTypes.add(param.getType().asString());
                    }
                }
            }

            for (String injectedType : injectedTypes) {
                Node targetNode = nodeMap.get(injectedType);
                if (targetNode != null) {
                    graph.addEdge(new Edge(ownerName, injectedType, EdgeType.INJECTS, ""));
                } else {
                    String targetSimple = qualifiedNameToSimple.get(injectedType);
                    if (targetSimple != null && nodeMap.containsKey(targetSimple)) {
                        graph.addEdge(new Edge(ownerName, targetSimple, EdgeType.INJECTS, ""));
                    }
                }
            }
        }
    }

    private void resolveMethodCalls(CompilationUnit cu) {
        String packageName = cu.getPackageDeclaration()
            .map(pd -> pd.getNameAsString())
            .orElse("");

        for (TypeDeclaration<?> typeDecl : cu.getTypes()) {
            if (!(typeDecl instanceof ClassOrInterfaceDeclaration classDecl)) continue;
            String ownerName = classDecl.getNameAsString();
            Node owner = nodeMap.get(ownerName);
            if (owner == null) continue;
            if (owner.getType() == NodeType.ENTITY) continue;

            for (MethodDeclaration method : classDecl.getMethods()) {
                String methodName = method.getNameAsString();
                method.getBody().ifPresent(body -> {
                    body.findAll(MethodCallExpr.class).forEach(mce -> {
                        try {
                            ResolvedMethodDeclaration resolved = mce.resolve();
                            String qualifiedSig = resolved.getQualifiedSignature();
                            String className = resolved.getClassName();

                            Node target = findNodeByQualifiedName(className);
                            if (target != null && !target.getId().equals(ownerName)) {
                                if (target.getType() == NodeType.REPOSITORY) {
                                    graph.addEdge(new Edge(ownerName, target.getId(), EdgeType.USES, methodName));
                                    String calledMethodName = mce.getNameAsString();
                                    EdgeType entityEdge = resolveEntityEdge(target, calledMethodName);
                                    if (entityEdge != null) {
                                        String entityId = extractEntityFromRepository(target);
                                        if (entityId != null && nodeMap.containsKey(entityId)) {
                                            graph.addEdge(new Edge(ownerName, entityId, entityEdge, calledMethodName));
                                        }
                                    }
                                } else {
                                    graph.addEdge(new Edge(ownerName, target.getId(), EdgeType.CALLS, methodName));
                                }
                            }
                        } catch (Exception ignored) {
                            // Fallback: resolve by method scope name
                            Node target = findTargetByScope(mce, classDecl);
                            if (target != null && !target.getId().equals(ownerName)) {
                                if (target.getType() == NodeType.REPOSITORY) {
                                    graph.addEdge(new Edge(ownerName, target.getId(), EdgeType.USES, methodName));
                                    String calledMethodName = mce.getNameAsString();
                                    EdgeType entityEdge = resolveEntityEdge(target, calledMethodName);
                                    if (entityEdge != null) {
                                        String entityId = extractEntityFromRepository(target);
                                        if (entityId != null && nodeMap.containsKey(entityId)) {
                                            graph.addEdge(new Edge(ownerName, entityId, entityEdge, calledMethodName));
                                        }
                                    }
                                } else {
                                    graph.addEdge(new Edge(ownerName, target.getId(), EdgeType.CALLS, methodName));
                                }
                            }
                        }
                    });
                });
            }
        }
    }

    private Node findTargetByScope(MethodCallExpr mce, ClassOrInterfaceDeclaration classDecl) {
        if (mce.getScope().isEmpty()) return null;
        String scopeName = mce.getScope().get().toString();
        for (FieldDeclaration field : classDecl.getFields()) {
            String fieldName = field.getVariable(0).getNameAsString();
            if (fieldName.equals(scopeName)) {
                String fieldType = field.getElementType().asString();
                Node node = nodeMap.get(fieldType);
                if (node != null) return node;
                String simple = qualifiedNameToSimple.get(fieldType);
                if (simple != null) return nodeMap.get(simple);
                break;
            }
        }
        return null;
    }

    private Node findNodeByQualifiedName(String qualifiedName) {
        String simple = qualifiedNameToSimple.get(qualifiedName);
        if (simple != null) return nodeMap.get(simple);
        String shortName = qualifiedName.substring(qualifiedName.lastIndexOf('.') + 1);
        return nodeMap.get(shortName);
    }

    private EdgeType resolveEntityEdge(Node repositoryNode, String calledMethodName) {
        if (repositoryNode.getType() == NodeType.REPOSITORY) {
            String desc = repositoryNode.getDescription();
            boolean isSpringDataRepo = desc != null
                && (desc.contains("JpaRepository") || desc.contains("CrudRepository")
                    || desc.contains("MongoRepository") || desc.contains("PagingAndSortingRepository"));

            if (isSpringDataRepo) {
                String name = calledMethodName.toLowerCase();
                if (name.startsWith("save") || name.startsWith("create") || name.startsWith("add")
                    || name.startsWith("insert") || name.startsWith("persist")) {
                    return EdgeType.CREATES;
                }
                if (name.startsWith("delete") || name.startsWith("remove") || name.startsWith("clear")
                    || name.startsWith("erase")) {
                    return EdgeType.DELETES;
                }
                if (name.startsWith("update") || name.startsWith("edit") || name.startsWith("set")
                    || name.startsWith("change") || name.startsWith("modify")) {
                    return EdgeType.UPDATES;
                }
                if (name.startsWith("find") || name.startsWith("get") || name.startsWith("read")
                    || name.startsWith("search") || name.startsWith("query") || name.startsWith("count")
                    || name.startsWith("exists")) {
                    return EdgeType.READS;
                }
            }
            return EdgeType.MODIFIES;
        }
        return EdgeType.USES;
    }

    private String extractEntityFromRepository(Node repositoryNode) {
        String desc = repositoryNode.getDescription();
        if (desc != null && desc.contains("için")) {
            String entityName = desc.substring(0, desc.indexOf("için")).trim();
            if (nodeMap.containsKey(entityName)) return entityName;

        }
        String name = repositoryNode.getName();
        String entityName = name.replace("Repository", "").replace("Dao", "").replace("Repo", "");
        if (nodeMap.containsKey(entityName)) return entityName;
        return null;
    }

    private void deduplicateEdges() {
        Set<String> seen = new HashSet<>();
        List<Edge> unique = new ArrayList<>();
        for (Edge edge : graph.getEdges()) {
            String key = edge.getFrom() + "->" + edge.getTo() + ":" + edge.getType();
            if (seen.add(key)) {
                unique.add(edge);
            }
        }
        graph.getEdges().clear();
        graph.getEdges().addAll(unique);
    }

    private void assignFilePaths(List<Path> javaFiles) {
        for (Path file : javaFiles) {
            String relPath = scanner.getSourceDir().relativize(file).toString();
            String fileName = file.getFileName().toString().replace(".java", "");
            Node node = nodeMap.get(fileName);
            if (node != null) {
                node.setFile(relPath);
            }
        }
    }

    private boolean isSimpleType(String typeName) {
        return switch (typeName) {
            case "String", "int", "long", "double", "float", "boolean",
                 "Integer", "Long", "Double", "Float", "Boolean",
                 "BigDecimal", "BigInteger", "LocalDate", "LocalDateTime",
                 "LocalTime", "Date", "Instant", "UUID" -> true;
            default -> false;
        };
    }
}
