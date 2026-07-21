package com.visulend.parser;

import com.github.javaparser.ast.body.FieldDeclaration;
import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.expr.AnnotationExpr;
import com.visulend.model.FieldInfo;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class EntityAnalyzer {

    private static final Set<String> RELATION_ANNOTATIONS = Set.of(
        "OneToOne", "OneToMany", "ManyToOne", "ManyToMany",
        "JoinColumn", "JoinTable"
    );

    private static final Set<String> ID_ANNOTATIONS = Set.of("Id", "EmbeddedId");

    public List<FieldInfo> extractFields(List<FieldDeclaration> fields) {
        List<FieldInfo> result = new ArrayList<>();
        for (FieldDeclaration field : fields) {
            String name = field.getVariables().get(0).getNameAsString();
            String type = field.getElementType().asString();

            boolean isRelation = field.getAnnotations().stream()
                .anyMatch(a -> RELATION_ANNOTATIONS.contains(a.getNameAsString()));
            boolean isId = field.getAnnotations().stream()
                .anyMatch(a -> ID_ANNOTATIONS.contains(a.getNameAsString()));

            String description = inferFieldDescription(name, type, isId, isRelation,
                field.getAnnotations());
            result.add(new FieldInfo(name, type, description));
        }
        return result;
    }

    public boolean isEntityMethod(MethodDeclaration method) {
        String name = method.getNameAsString();
        if (name.startsWith("get") || name.startsWith("set")) return false;
        List<AnnotationExpr> anns = method.getAnnotations();
        if (anns.isEmpty()) return true;
        return !anns.stream().anyMatch(a ->
            a.getNameAsString().equals("JsonIgnore") ||
            a.getNameAsString().equals("Transient"));
    }

    private String inferFieldDescription(String name, String type,
                                          boolean isId, boolean isRelation,
                                          List<AnnotationExpr> annotations) {
        if (isId) return "Birincil anahtar";

        String typeLower = type.toLowerCase();
        if (typeLower.contains("string")) {
            return fromFieldName(name) + " bilgisi";
        }
        if (typeLower.contains("boolean") || typeLower.contains("bool")) {
            return fromFieldName(name) + " durumu";
        }
        if (typeLower.contains("int") || typeLower.contains("long") ||
            typeLower.contains("double") || typeLower.contains("bigdecimal")) {
            return fromFieldName(name) + " değeri";
        }
        if (typeLower.contains("date") || typeLower.contains("localdatetime") ||
            typeLower.contains("localtime") || typeLower.contains("timestamp")) {
            return fromFieldName(name) + " zamanı";
        }
        if (isRelation) {
            return fromFieldName(name) + " ilişkisi";
        }
        if (typeLower.contains("list") || typeLower.contains("set")) {
            return fromFieldName(name) + " koleksiyonu";
        }
        return fromFieldName(name) + " alanı";
    }

    private String fromFieldName(String name) {
        StringBuilder sb = new StringBuilder();
        String[] parts = name.split("(?=[A-Z])");
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append(" ");
            sb.append(parts[i].toLowerCase());
        }
        String result = sb.toString().trim();
        if (result.isEmpty()) return name;
        return Character.toUpperCase(result.charAt(0)) + result.substring(1);
    }
}
