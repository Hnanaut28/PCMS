package com.pcms.backend.service.v1.common;

import com.fasterxml.jackson.databind.JsonNode;

public interface Command {
    String role();
    int execute(int actor, int id, JsonNode data);
}
