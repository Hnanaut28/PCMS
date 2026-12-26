package com.pcms.backend.domain;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.common.Input;
import com.pcms.backend.store.Store;
import java.util.Map;

public abstract class Rules extends Input {
    protected final Store db;

    protected Rules(Store db) { this.db = db; }

    protected int item(JsonNode d){
        String key=text(d,"item");
        check(key.matches("[mp][1-9][0-9]{0,8}"),"Mã mặt hàng không hợp lệ.");
        return (int)db.one("select id from items where kind||id=?",key).get("id");
    }
    protected void open(String period){
        check(!db.exists("select 1 from periods where period=? and closed_at is not null",period),"Kỳ đã chốt.");
    }
    protected void invalidate(String period){
        open(period);
        db.run("delete from plan_costs where period=?",period);
    }
    protected Map<String,Object> plan(int id){
        var p=db.one("select * from plans where id=?",id);
        open((String)p.get("period"));
        return p;
    }
}
