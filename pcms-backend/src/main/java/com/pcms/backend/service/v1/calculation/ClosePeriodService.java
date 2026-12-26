package com.pcms.backend.service.v1.calculation;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.common.Input;
import com.pcms.backend.domain.calculation.Calculation;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("close")
public final class ClosePeriodService implements Command {
    private final Calculation calculation;

    public ClosePeriodService(Store db) {
        calculation = new Calculation(db);
    }

    @Override
    public String role() { return "accountant"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return calculation.close(Input.text(data, "period"), actor);
    }
}
