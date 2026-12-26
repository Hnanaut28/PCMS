package com.pcms.backend.service.v1.checks;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.checks.Checks;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("reviewCheck")
public final class ReviewCheckService implements Command {
    private final Checks checks;

    public ReviewCheckService(Store db) {
        checks = new Checks(db);
    }

    @Override
    public String role() { return "manager"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return checks.review(id, data, actor);
    }
}
