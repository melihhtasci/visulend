package com.visulend.model;

import java.util.ArrayList;
import java.util.List;

public class Node {
    private String id;
    private NodeType type;
    private String name;
    private String packageName;
    private String file;
    private String description;
    private List<Endpoint> endpoints = new ArrayList<>();
    private List<MethodInfo> methods = new ArrayList<>();
    private List<FieldInfo> fields = new ArrayList<>();

    public Node() {}

    public Node(String id, NodeType type, String name, String packageName, String description) {
        this.id = id;
        this.type = type;
        this.name = name;
        this.packageName = packageName;
        this.description = description;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public NodeType getType() { return type; }
    public void setType(NodeType type) { this.type = type; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPackageName() { return packageName; }
    public void setPackageName(String packageName) { this.packageName = packageName; }
    public String getFile() { return file; }
    public void setFile(String file) { this.file = file; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public List<Endpoint> getEndpoints() { return endpoints; }
    public void setEndpoints(List<Endpoint> endpoints) { this.endpoints = endpoints; }
    public List<MethodInfo> getMethods() { return methods; }
    public void setMethods(List<MethodInfo> methods) { this.methods = methods; }
    public List<FieldInfo> getFields() { return fields; }
    public void setFields(List<FieldInfo> fields) { this.fields = fields; }
}
