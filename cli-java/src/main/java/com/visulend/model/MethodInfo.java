package com.visulend.model;

import java.util.List;

public class MethodInfo {
    private String name;
    private List<String> parameterTypes;
    private String returnType;
    private String description;

    public MethodInfo() {}

    public MethodInfo(String name, List<String> parameterTypes, String returnType, String description) {
        this.name = name;
        this.parameterTypes = parameterTypes;
        this.returnType = returnType;
        this.description = description;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public List<String> getParameterTypes() { return parameterTypes; }
    public void setParameterTypes(List<String> parameterTypes) { this.parameterTypes = parameterTypes; }
    public String getReturnType() { return returnType; }
    public void setReturnType(String returnType) { this.returnType = returnType; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
