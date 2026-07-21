package com.visulend.parser;

import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.comments.Comment;
import com.github.javaparser.ast.expr.AnnotationExpr;

import java.util.List;
import java.util.Optional;

public class DescriptionInferer {

    public String forClass(String className, String packageName,
                            List<AnnotationExpr> annotations, Optional<Comment> comment) {
        if (comment.isPresent()) {
            String text = comment.get().getContent().trim();
            if (!text.isEmpty()) return cleanComment(text);
        }

        String pkg = packageName.toLowerCase();
        if (pkg.contains("controller")) return className.replace("Controller", "") + " işlemleri için REST controller";
        if (pkg.contains("service")) return className.replace("Service", "") + " iş mantığı";
        if (pkg.contains("repository") || pkg.contains("dao")) return className.replace("Repository", "").replace("Dao", "") + " veri erişim katmanı";
        if (pkg.contains("entity") || pkg.contains("model") || pkg.contains("domain")) return className + " tablosu";

        return className + " sınıfı";
    }

    public String forMethod(MethodDeclaration method) {
        Optional<Comment> comment = method.getComment();
        if (comment.isPresent()) {
            String text = comment.get().getContent().trim();
            if (!text.isEmpty()) return cleanComment(text);
        }

        String name = method.getNameAsString();
        return inferFromMethodName(name);
    }

    public String forField(String fieldName, String fieldType) {
        String[] parts = fieldName.split("(?=[A-Z])");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append(" ");
            sb.append(parts[i].toLowerCase());
        }
        String readable = sb.toString().trim();
        if (readable.isEmpty()) return fieldName + " alanı";

        String result = Character.toUpperCase(readable.charAt(0)) + readable.substring(1);
        if (result.endsWith("id") || result.endsWith("Id")) {
            return result + " bilgisi";
        }
        return result;
    }

    private String inferFromMethodName(String name) {
        if (name.startsWith("get") || name.startsWith("find") || name.startsWith("list")) {
            String target = name.replaceFirst("^(get|find|list)", "");
            if (target.startsWith("By")) {
                return splitCamel(target.substring(2)) + " bilgisine göre " + splitCamel(target) + " getirir";
            }
            if (target.startsWith("All")) {
                return "Tüm " + splitCamel(target.substring(3)) + " kayıtlarını getirir";
            }
            return splitCamel(target) + " bilgisini getirir";
        }
        if (name.startsWith("create") || name.startsWith("add") || name.startsWith("save")) {
            String target = name.replaceFirst("^(create|add|save)", "");
            return "Yeni " + splitCamel(target) + " kaydı oluşturur";
        }
        if (name.startsWith("update") || name.startsWith("edit")) {
            String target = name.replaceFirst("^(update|edit)", "");
            return splitCamel(target) + " kaydını günceller";
        }
        if (name.startsWith("delete") || name.startsWith("remove")) {
            String target = name.replaceFirst("^(delete|remove)", "");
            return splitCamel(target) + " kaydını siler";
        }
        if (name.startsWith("is") || name.startsWith("has")) {
            String target = name.replaceFirst("^(is|has)", "");
            return splitCamel(target) + " durumunu kontrol eder";
        }
        return splitCamel(name) + " işlemini yapar";
    }

    private String splitCamel(String name) {
        if (name == null || name.isEmpty()) return "";
        String[] parts = name.split("(?=[A-Z])");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append(" ");
            sb.append(parts[i].toLowerCase());
        }
        return sb.toString().trim();
    }

    private String cleanComment(String comment) {
        return comment.replaceAll("^[/*\s*]+", "")
            .replaceAll("[/*\s*]+$", "")
            .replace("\n", " ")
            .trim();
    }
}
