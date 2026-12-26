package com.pcms.backend.domain.plans;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Plans extends Rules {
    public Plans(Store db) { super(db); }

    public int production(JsonNode d,int id,String action){
        if(id!=0 || !action.equals("plan")){
            var p=plan(id);
            invalidate((String)p.get("period"));
            check((int)p.get("actual")==0 && !db.exists("select 1 from costs where plan=?",id)
                && !db.exists("select 1 from documents where plan=? and state<>'cancelled'",id),"Kế hoạch đã phát sinh dữ liệu.");
            if(action.equals("deletePlan")){
                db.run("delete from plans where id=?",id);
                return id;
            }
            db.run("delete from plan_bom where plan=?",id);
        }
        int product=integer(d,"product"),qty=integer(d,"qty");
        String period=text(d,"period"),code=text(d,"code"),note=d.path("note").asText("");
        var start=date(d,"start");var end=date(d,"end");
        db.one("select id from items where id=? and kind='p' and purchased_of is null",product);
        check(db.exists("select 1 from bom where product=?",product),"Sản phẩm chưa có định mức.");
        invalidate(period);
        db.run("insert into periods(period) values(?) on conflict do nothing",period);
        if(id==0)id=db.id("insert into plans(code,product,qty,starts,ends,period,note) values(?,?,?,?,?,?,?) returning id",code,product,qty,start,end,period,note);
        else db.run("update plans set code=?,product=?,qty=?,starts=?,ends=?,period=?,note=? where id=?",code,product,qty,start,end,period,note,id);
        db.run("insert into plan_bom select ?,mid,qty from bom where product=?",id,product);
        return id;
    }
}
