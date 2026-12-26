package com.pcms.backend.service.v1.tracking;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.tracking.Tracking;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("progress")
public final class UpdateProgressService implements Command {
    private final Tracking tracking;

    public UpdateProgressService(Store db) {
        tracking = new Tracking(db);
    }

    @Override
    public String role() { return "manager"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return tracking.progress(data, id, actor);
    }
}
