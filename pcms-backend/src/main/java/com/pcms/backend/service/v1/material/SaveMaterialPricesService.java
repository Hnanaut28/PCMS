package com.pcms.backend.service.v1.material;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.material.Material;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("materialPrices")
public final class SaveMaterialPricesService implements Command {
    private final Material material;

    public SaveMaterialPricesService(Store db) {
        material = new Material(db);
    }

    @Override
    public String role() { return "accountant"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return material.savePrices(data, actor);
    }
}
