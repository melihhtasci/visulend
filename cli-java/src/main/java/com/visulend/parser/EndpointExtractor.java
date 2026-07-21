package com.visulend.parser;

import com.github.javaparser.ast.NodeList;
import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.expr.AnnotationExpr;
import com.github.javaparser.ast.expr.Expression;
import com.github.javaparser.ast.expr.MemberValuePair;
import com.visulend.model.Endpoint;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class EndpointExtractor {

    private final AnnotationDetector detector = new AnnotationDetector();

    public List<Endpoint> extract(List<AnnotationExpr> classAnnotations,
                                  List<MethodDeclaration> methods) {
        String classLevelPath = extractClassLevelPath(classAnnotations);
        List<Endpoint> endpoints = new ArrayList<>();

        for (MethodDeclaration method : methods) {
            for (AnnotationExpr ann : method.getAnnotations()) {
                String name = ann.getNameAsString();
                if (detector.isRequestMapping(name)) {
                    String httpMethod = detector.extractHttpMethod(name);
                    String path = extractPath(ann);
                    String fullPath = joinPaths(classLevelPath, path);

                    String description = inferEndpointDescription(httpMethod, fullPath, method.getNameAsString());
                    endpoints.add(new Endpoint(fullPath, httpMethod != null ? httpMethod : extractMethodFromRequestMapping(ann), description));
                }
            }
        }
        return endpoints;
    }

    private String extractClassLevelPath(List<AnnotationExpr> annotations) {
        for (AnnotationExpr ann : annotations) {
            if (ann.getNameAsString().equals("RequestMapping")) {
                return extractPath(ann);
            }
        }
        return "";
    }

    private String extractPath(AnnotationExpr ann) {
        if (ann.isSingleMemberAnnotationExpr()) {
            return stripSlashes(ann.asSingleMemberAnnotationExpr().getMemberValue());
        }
        if (ann.isNormalAnnotationExpr()) {
            for (MemberValuePair pair : ann.asNormalAnnotationExpr().getPairs()) {
                String pairName = pair.getNameAsString();
                if (pairName.equals("path") || pairName.equals("value")) {
                    return stripSlashes(pair.getValue());
                }
            }
        }
        return "";
    }

    private String stripSlashes(Expression expr) {
        String val = expr.toString().replace("\"", "");
        if (val.startsWith("/")) val = val.substring(1);
        if (val.endsWith("/")) val = val.substring(0, val.length() - 1);
        return val;
    }

    private String joinPaths(String classPath, String methodPath) {
        StringBuilder sb = new StringBuilder("/");
        if (!classPath.isEmpty()) {
            sb.append(classPath);
        }
        if (!methodPath.isEmpty()) {
            sb.append("/").append(methodPath);
        }
        return sb.toString().replace("//", "/");
    }

    private String extractMethodFromRequestMapping(AnnotationExpr ann) {
        if (ann.isNormalAnnotationExpr()) {
            for (MemberValuePair pair : ann.asNormalAnnotationExpr().getPairs()) {
                if (pair.getNameAsString().equals("method")) {
                    String val = pair.getValue().toString();
                    if (val.contains("RequestMethod.")) {
                        return val.substring(val.lastIndexOf('.') + 1);
                    }
                    return val;
                }
            }
        }
        return "ANY";
    }

    private String inferEndpointDescription(String httpMethod, String path, String methodName) {
        StringBuilder sb = new StringBuilder();
        if (httpMethod != null) {
            sb.append(httpMethod).append(" ");
        }
        if (path.contains("{id}") || path.contains("{") && path.contains("}")) {
            sb.append("Belirtilen kaynağı ");
        } else if (methodName.startsWith("get") || methodName.startsWith("find") || methodName.startsWith("list")) {
            sb.append("Kaynakları listeler");
            return sb.toString();
        } else if (methodName.startsWith("create") || methodName.startsWith("add") || methodName.startsWith("save")) {
            sb.append("Yeni kaynak oluşturur");
            return sb.toString();
        } else if (methodName.startsWith("update") || methodName.startsWith("edit")) {
            sb.append("Kaynağı günceller");
            return sb.toString();
        } else if (methodName.startsWith("delete") || methodName.startsWith("remove")) {
            sb.append("Kaynağı siler");
            return sb.toString();
        }
        return sb.toString().trim();
    }
}
