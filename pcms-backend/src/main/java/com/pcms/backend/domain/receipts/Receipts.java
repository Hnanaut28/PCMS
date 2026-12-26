package com.pcms.backend.domain.receipts;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Receipts extends Rules {
    public Receipts(Store db) { super(db); }

    public void validateProduct(Integer plan, int item) {
        check(plan==null,"Hàng nhập ngoài không gắn kế hoạch sản xuất.");
        check(db.exists("select 1 from items where id=? and purchased_of is not null",item),
              "SPSX tự nhập khi hoàn thành kế hoạch. Hãy chọn mã SPN cho hàng nhập ngoài.");
    }

    public void confirm(Map<String,Object> line, BigDecimal before, BigDecimal qty, Integer plan, int item) {
        if ("p".equals(line.get("kind").toString())) validateProduct(plan,item);
        var cost=before.multiply((BigDecimal)line.get("average")).add(qty.multiply((BigDecimal)line.get("price")));
        db.run("update items set price=? where id=?",cost.divide(before.add(qty),6,RoundingMode.HALF_UP),item);
    }
}
