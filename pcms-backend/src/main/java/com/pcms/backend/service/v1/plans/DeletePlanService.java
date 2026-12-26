package com.pcms.backend.service.v1.plans;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.plans.Plans;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("deletePlan")
public final class DeletePlanService implements Command {
    private final Plans plans;

    public DeletePlanService(Store db) {
        plans = new Plans(db);
    }

    @Override
    public String role() { return "manager"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return plans.production(data, id, "deletePlan");
    }
}
