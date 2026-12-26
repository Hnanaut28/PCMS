package com.pcms.backend.service.v1.costs;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.Costs;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("deleteCost")
public final class DeleteCostService implements Command {
    private final Costs costs;

    public DeleteCostService(Store db) {
        costs = new Costs(db);
    }

    @Override
    public String role() { return "accountant"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return costs.cost(data, id, true);
    }
}
