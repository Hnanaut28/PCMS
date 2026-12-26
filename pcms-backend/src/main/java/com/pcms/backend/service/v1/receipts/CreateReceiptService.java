package com.pcms.backend.service.v1.receipts;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.Documents;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("receipts")
public final class CreateReceiptService implements Command {
    private final Documents documents;

    public CreateReceiptService(Store db) {
        documents = new Documents(db);
    }

    @Override
    public String role() { return "warehouse"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return documents.document(data, "receipts", actor);
    }
}
