package com.pcms.backend.domain.labor;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Labor extends Rules {
    public Labor(Store db) { super(db); }

    public String department(JsonNode d) {
        return text(d, "department");
    }
}
