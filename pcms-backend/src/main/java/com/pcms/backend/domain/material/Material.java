package com.pcms.backend.domain.material;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.Rules;
import com.pcms.backend.store.Store;
import java.util.HashSet;

public final class Material extends Rules {
    public Material(Store db) { super(db); }

    public int savePrices(JsonNode data, int actor) {
        var entries = data.path("prices");
        check(entries.isArray() && !entries.isEmpty(), "Chưa nhập đơn giá.");
        var seen = new HashSet<Integer>();
        for (var row : entries) {
            int mid = integer(row, "mid");
            check(seen.add(mid) && db.exists("select 1 from items where id=? and kind='m'",mid),
                  "Nguyên vật liệu không hợp lệ hoặc bị trùng.");
            var price = decimal(row, "price");
            check(price.signum()>0, "Đơn giá phải lớn hơn 0.");
            db.run("""
                insert into material_prices(mid,price,updated_by) values(?,?,?)
                on conflict(mid) do update set price=excluded.price,updated_by=excluded.updated_by,updated_at=now()
                where material_prices.price is distinct from excluded.price
                """,mid,price,actor);
        }
        // Refresh existing drafts in the same transaction. Issued reports stay immutable.
        db.run("""
            update plan_costs pc set material=t.amount
            from plan_material_totals t, periods k
            where pc.plan=t.plan and pc.period=k.period and k.closed_at is null
              and t.amount is not null and pc.material is distinct from t.amount
            """);
        return seen.size();
    }
}
