package com.visulend.parser;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

public class ProjectScanner {

    private final Path projectPath;
    private Path sourceDir;

    public ProjectScanner(Path projectPath) {
        this.projectPath = projectPath;
    }

    public Path getSourceDir() {
        return sourceDir;
    }

    public void scan() throws IOException {
        sourceDir = findSourceDir(projectPath);
        if (sourceDir == null) {
            throw new IOException("Could not find src/main/java in " + projectPath);
        }
    }

    private Path findSourceDir(Path root) {
        Path standard = root.resolve("src/main/java");
        if (standard.toFile().exists()) {
            return standard;
        }
        try (Stream<Path> files = Files.walk(root, 3)) {
            return files
                .filter(p -> p.endsWith("src/main/java"))
                .filter(Files::isDirectory)
                .findFirst()
                .orElse(null);
        } catch (IOException e) {
            return null;
        }
    }

    public List<Path> findAllJavaFiles() throws IOException {
        try (Stream<Path> files = Files.walk(sourceDir)) {
            return files
                .filter(p -> p.toString().endsWith(".java"))
                .sorted()
                .toList();
        }
    }
}
