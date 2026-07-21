package com.visulend.parser;

import com.github.javaparser.ast.NodeList;
import com.github.javaparser.ast.expr.AnnotationExpr;

import java.util.List;

public class AnnotationDetector {

    public boolean isRestController(List<AnnotationExpr> annotations) {
        return hasAnnotation(annotations, "RestController")
            || hasAnnotation(annotations, "Controller");
    }

    public boolean isService(List<AnnotationExpr> annotations) {
        return hasAnnotation(annotations, "Service");
    }

    public boolean isRepository(List<AnnotationExpr> annotations) {
        return hasAnnotation(annotations, "Repository");
    }

    public boolean isEntity(List<AnnotationExpr> annotations) {
        return hasAnnotation(annotations, "Entity")
            || hasAnnotation(annotations, "Table");
    }

    public boolean hasAnnotation(List<AnnotationExpr> annotations, String name) {
        return annotations.stream()
            .anyMatch(a -> a.getNameAsString().equals(name));
    }

    public boolean isAutowired(List<AnnotationExpr> annotations) {
        return hasAnnotation(annotations, "Autowired")
            || hasAnnotation(annotations, "Inject");
    }

    public boolean isRequestMapping(String annotationName) {
        return List.of("RequestMapping", "GetMapping", "PostMapping",
                        "PutMapping", "DeleteMapping", "PatchMapping")
            .contains(annotationName);
    }

    public String extractHttpMethod(String annotationName) {
        return switch (annotationName) {
            case "GetMapping" -> "GET";
            case "PostMapping" -> "POST";
            case "PutMapping" -> "PUT";
            case "DeleteMapping" -> "DELETE";
            case "PatchMapping" -> "PATCH";
            default -> null;
        };
    }
}
