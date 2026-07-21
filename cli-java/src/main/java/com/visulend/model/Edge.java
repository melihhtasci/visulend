package com.visulend.model;

public class Edge {
    private String from;
    private String to;
    private EdgeType type;
    private String method;

    public Edge() {}

    public Edge(String from, String to, EdgeType type, String method) {
        this.from = from;
        this.to = to;
        this.type = type;
        this.method = method;
    }

    public String getFrom() { return from; }
    public void setFrom(String from) { this.from = from; }
    public String getTo() { return to; }
    public void setTo(String to) { this.to = to; }
    public EdgeType getType() { return type; }
    public void setType(EdgeType type) { this.type = type; }
    public String getMethod() { return method; }
    public void setMethod(String method) { this.method = method; }
}
