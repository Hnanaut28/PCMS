package com.pcms.backend.domain.issues;

import java.math.BigDecimal;
import java.util.Map;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.stock.Stock;

public final class Issues extends Stock {
    public Issues(Store db) { super(db); }

    public void validate(boolean material, Map<String,Object> p, int i, BigDecimal qty) {
        check(!material || p!=null,"Xuất vật tư cần chọn kế hoạch.");
        check(stock(i).compareTo(qty)>=0,"Không đủ tồn kho.");
    }

    public void confirm(Map<String,Object> l, BigDecimal before, BigDecimal qty) {
        check(before.compareTo(qty)>=0,"Không đủ tồn kho.");
        db.run("update lines set price=? where id=?",l.get("average"),l.get("id"));
    }
}
