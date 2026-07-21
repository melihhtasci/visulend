namespace VisulendDotnet.Models;

public enum NodeType
{
    Project,
    Controller,
    Service,
    Repository,
    Entity
}

public enum EdgeType
{
    Calls,
    Injects,
    Uses,
    Modifies,
    Creates,
    Reads,
    Updates,
    Deletes,
    Extends,
    Implements
}
