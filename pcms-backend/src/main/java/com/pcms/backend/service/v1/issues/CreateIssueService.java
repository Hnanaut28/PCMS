package com.pcms.backend.service.v1.issues;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.Documents;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("issues")
public final class CreateIssueService implements Command {
    private final Documents documents;

    public CreateIssueService(Store db) {
        documents = new Documents(db);
    }

    @Override
    public String role() { return "warehouse"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return documents.document(data, "issues", actor);
    }
}
