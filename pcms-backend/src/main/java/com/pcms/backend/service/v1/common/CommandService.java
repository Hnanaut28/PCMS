package com.pcms.backend.service.v1.common;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.common.Input;
import com.pcms.backend.store.Store;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CommandService {
    private final Store db;
    private final Map<String, Command> commands;

    public CommandService(Store db, Map<String, Command> commands) {
        this.db = db;
        this.commands = Map.copyOf(commands);
    }

    // Keep the wire format and audit names stable for existing clients.
    @Transactional
    public Map<String,Object> execute(int actor, String role, String action, JsonNode data) {
        Command command = commands.get(action);
        if (command == null || !command.role().equals(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        long version = db.number("select version from revision for update").longValueExact();
        if (version != data.path("version").asLong(-1)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        int id = data.hasNonNull("id") ? Input.integer(data, "id") : 0;
        int result = command.execute(actor, id, data);
        db.run("insert into audit(actor,action,entity_id) values(?,?,?)", actor, action, result);
        db.run("update revision set version=version+1");
        return Map.of("id", result, "data", db.snapshot(role));
    }
}
