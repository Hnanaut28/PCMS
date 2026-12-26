package com.pcms.backend.domain;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.util.Arrays;
import com.pcms.backend.store.Store;


import com.pcms.backend.domain.labor.Labor;
import com.pcms.backend.domain.overhead.Overhead;

public class Costs extends Rules {
    private final Labor labor;
    private final Overhead overhead;

    public Costs(Store db) {
        super(db);
        labor = new Labor(db);
        overhead = new Overhead(db);
    }

    public int cost(JsonNode d,int id,boolean delete){
        if(id!=0||delete){
            var current=db.one("select period,type from costs where id=?",id);
            check(!"material".equals(current.get("type")), "Chi phí vật liệu được tính từ bảng giá chung.");
            invalidate((String)current.get("period"));
            if(delete){db.run("delete from costs where id=?",id);return id;}
            check(current.get("type").equals(text(d,"type")),"Không được đổi loại chi phí.");
        }
        String type=text(d,"type"),period=text(d,"period");
        check(type.equals("labor") || type.equals("overhead"), "Hãy dùng bảng giá nguyên vật liệu.");
        invalidate(period);
        Integer pid=optional(d,"plan");
        String department=null,basis=null;
        if(pid!=null)check(period.equals(plan(pid).get("period")),"Sai kỳ sản xuất.");
        var price=decimal(d,"price");
        var qty=type.equals("overhead")?BigDecimal.ONE:decimal(d,"qty");
        if(type.equals("labor")) {
            department = labor.department(d);
        } else if(type.equals("overhead")) {
            basis = overhead.basis(d, pid);
        }
        Object[] fields={text(d,"code"),type,text(d,"name"),period,pid,date(d,"date"),qty,price,null,null,department,basis};
        if(id==0)return db.id("""
            insert into costs(code,type,name,period,plan,day,qty,price,mid,source,department,basis)
            values(?,?,?,?,?,?,?,?,?,?,?,?) returning id
            """,fields);
        Object[] args=Arrays.copyOf(fields,13);args[12]=id;
        db.run("update costs set code=?,type=?,name=?,period=?,plan=?,day=?,qty=?,price=?,mid=?,source=?,department=?,basis=? where id=?",args);
        return id;
    }
}
