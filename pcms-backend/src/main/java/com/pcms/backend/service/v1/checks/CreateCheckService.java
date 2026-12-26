package com.pcms.backend.service.v1.checks;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.checks.Checks;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("checks")
public final class CreateCheckService implements Command {
    private final Checks checks;

    public CreateCheckService(Store db) {
        checks = new Checks(db);
    }

    @Override
    public String role() { return "manager"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return checks.create(data, actor);
    }
}
