package com.pcms.backend.domain.tracking;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Tracking extends Rules {
    public Tracking(Store db) { super(db); }

    public int progress(JsonNode d, int id, int actor) {
        var p = plan(id);
        invalidate((String)p.get("period"));
        int actual=integer(d,"actual");
        check(db.number("""
            select coalesce(sum(qty),0) from lines join documents on doc=documents.id
            where plan=? and item=? and kind='receipts' and state='confirmed'
            """,id,p.get("product")).compareTo(BigDecimal.valueOf(actual))<=0,"Sản lượng nhỏ hơn số đã nhập kho.");
        db.run("update plans set actual=?,state=? where id=?",actual,text(d,"state"),id);
        if ("Hoàn thành".equals(text(d,"state"))) {
            db.id("select v8.receive_production(?,?,?)",id,actor,today());
        }
        return id;
    }
}
