package com.visulend;

import com.visulend.model.Graph;
import com.visulend.output.JsonWriter;
import com.visulend.parser.ProjectAnalyzer;
import picocli.CommandLine;
import picocli.CommandLine.Command;
import picocli.CommandLine.Option;

import java.io.File;
import java.nio.file.Path;
import java.util.concurrent.Callable;

@Command(
    name = "visulend",
    description = "Visualizes Spring Boot project structure as an interactive graph",
    mixinStandardHelpOptions = true,
    version = "1.0.0"
)
public class Main implements Callable<Integer> {

    @Option(
        names = {"-p", "--project"},
        description = "Path to Spring Boot project directory",
        required = true
    )
    private File projectDir;

    @Option(
        names = {"-o", "--output"},
        description = "Output path for the JSON graph file (default: graph-{projectName}/output.json)"
    )
    private File outputFile;

    @Override
    public Integer call() throws Exception {
        Path projectPath = projectDir.toPath().toAbsolutePath().normalize();

        if (!projectPath.toFile().exists()) {
            System.err.println("Project directory does not exist: " + projectPath);
            return 1;
        }

        String projectName = projectPath.getFileName().toString();
        System.out.println("Analyzing project: " + projectName);
        System.out.println("  Path: " + projectPath);

        ProjectAnalyzer analyzer = new ProjectAnalyzer(projectPath);
        Graph graph = analyzer.analyze();

        if (outputFile == null) {
            Path cwd = Path.of("").toAbsolutePath().normalize();
            outputFile = cwd.resolve("graph-" + projectName).resolve("output.json").toFile();
        }

        outputFile.getParentFile().mkdirs();
        JsonWriter.write(graph, outputFile.toPath());

        System.out.println("Done! " + graph.getNodes().size() + " nodes, " + graph.getEdges().size() + " edges");
        System.out.println("Output: " + outputFile.getAbsolutePath());
        return 0;
    }

    public static void main(String[] args) {
        int exitCode = new CommandLine(new Main()).execute(args);
        System.exit(exitCode);
    }
}
