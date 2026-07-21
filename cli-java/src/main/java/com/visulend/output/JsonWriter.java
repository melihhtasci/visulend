package com.visulend.output;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.visulend.model.Graph;

import java.nio.file.Path;

public class JsonWriter {

    private static final ObjectMapper mapper = JsonMapper.builder()
        .enable(SerializationFeature.INDENT_OUTPUT)
        .build();

    public static void write(Graph graph, Path outputPath) throws Exception {
        mapper.writeValue(outputPath.toFile(), graph);
    }
}
