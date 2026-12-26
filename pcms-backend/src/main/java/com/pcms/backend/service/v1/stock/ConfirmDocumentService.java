package com.pcms.backend.service.v1.stock;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.Documents;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("confirm")
public final class ConfirmDocumentService implements Command {
    private final Documents documents;

    public ConfirmDocumentService(Store db) {
        documents = new Documents(db);
    }

    @Override
    public String role() { return "warehouse"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return documents.transition(id, "confirm", actor);
    }
}
