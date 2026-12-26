package com.pcms.backend.domain.products;

import java.util.HashSet;
import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Products extends Rules {
    public Products(Store db) { super(db); }

    public int product(JsonNode d,int id,boolean delete){
        if(id!=0 || delete){
            db.one("select id from items where id=? and kind='p' and purchased_of is null",id);
            if(delete){
                db.run("delete from items where id=?",id);
                return id;
            }
        }
        String code=text(d,"code"),name=text(d,"name"),unit=text(d,"unit"),spec=text(d,"spec");
        String suffix=code.replaceFirst("(?i)^(SPSX|SPN|SP)-","").strip();
        check(!suffix.isEmpty() && suffix.length()<=45,"Mã sản phẩm cần phần sau tiền tố, tối đa 45 ký tự.");
        code="SPSX-"+suffix;
        var bom=d.path("bom");
        check(bom.isArray()&&!bom.isEmpty(),"Cần ít nhất một vật tư.");
        if(id==0)id=db.id("insert into items(kind,code,name,unit,spec) values('p',?,?,?,?) returning id",code,name,unit,spec);
        else db.run("update items set code=?,name=?,unit=?,spec=? where id=?",code,name,unit,spec,id);
        db.run("""
            insert into items(kind,code,name,unit,spec,purchased_of) values('p',?,?,?,?,?)
            on conflict (purchased_of) do update set code=excluded.code,name=excluded.name,
                unit=excluded.unit,spec=excluded.spec
            ""","SPN-"+suffix,name,unit,spec,id);
        if(db.exists("select 1 from bom where product=?",id)){
            if(db.exists("select 1 from plans p join periods k using(period) where product=? and k.closed_at is not null",id)){
                var old=db.rows("select mid,qty from bom where product=?",id);
                var remaining=new HashSet<Integer>();
                for(var row:old)remaining.add((int)row.get("mid"));
                for(var line:bom){
                    int mid=integer(line,"mid");
                    check(remaining.remove(mid)&&db.exists("select 1 from bom where product=? and mid=? and qty=?",id,mid,decimal(line,"qty")),"Không thể đổi định mức sau khi chốt kỳ.");
                }
                check(remaining.isEmpty(),"Không thể đổi định mức sau khi chốt kỳ.");
                return id;
            }
            db.run("delete from bom where product=?",id);
        }
        for(var l:bom){
            int mid=integer(l,"mid");
            db.one("select id from items where id=? and kind='m'",mid);
            db.run("insert into bom values(?,?,?)",id,mid,decimal(l,"qty"));
        }
        return id;
    }
}
