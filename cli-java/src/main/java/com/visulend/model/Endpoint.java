package com.visulend.model;

public class Endpoint {
    private String path;
    private String method;
    private String description;

    public Endpoint() {}

    public Endpoint(String path, String method, String description) {
        this.path = path;
        this.method = method;
        this.description = description;
    }

    public String getPath() { return path; }
    public void setPath(String path) { this.path = path; }
    public String getMethod() { return method; }
    public void setMethod(String method) { this.method = method; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
