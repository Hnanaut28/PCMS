package com.pcms.backend.domain.overhead;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Overhead extends Rules {
    public Overhead(Store db) { super(db); }

    public String basis(JsonNode d, Integer planId) {
        return planId == null ? text(d, "basis") : "direct";
    }
}
