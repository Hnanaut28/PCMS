package com.pcms.backend.service.v1.products;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.products.Products;
import com.pcms.backend.service.v1.common.Command;
import com.pcms.backend.store.Store;
import org.springframework.stereotype.Service;

@Service("product")
public final class SaveProductService implements Command {
    private final Products products;

    public SaveProductService(Store db) {
        products = new Products(db);
    }

    @Override
    public String role() { return "manager"; }

    @Override
    public int execute(int actor, int id, JsonNode data) {
        return products.product(data, id, false);
    }
}
