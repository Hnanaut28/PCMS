package com.pcms.backend.domain;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.math.BigDecimal;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.stock.Stock;

import com.pcms.backend.domain.issues.Issues;
import com.pcms.backend.domain.receipts.Receipts;

public class Documents extends Stock {
    private final Issues issues;
    private final Receipts receipts;

    public Documents(Store db) {
        super(db);
        issues = new Issues(db);
        receipts = new Receipts(db);
    }

    public int document(JsonNode d,String kind,int actor){
        boolean receipt=kind.equals("receipts");
        LocalDate day=date(d,"date");
        check(!day.isAfter(today()),"Ngày giao dịch không được ở tương lai.");
        Integer pid=optional(d,"plan");
        var p=pid==null?null:plan(pid);
        String partner=text(d,"partner");
        int id=db.id("""
            insert into documents(kind,code,day,supplier,recipient,location,plan,author)
            values(?,?,?,?,?,?,?,?) returning id
            """,kind,text(d,"code"),day,receipt?partner:null,receipt?null:partner,null,pid,actor);
        var lines=d.path("lines");
        check(lines.isArray()&&!lines.isEmpty(),"Thiếu chi tiết phiếu.");
        for(var l:lines){
            int i=item(l);var qty=decimal(l,"qty");
            boolean material=text(l,"item").startsWith("m");
            if(!receipt){
                issues.validate(material, p, i, qty);
            }else if(!material){
                receipts.validateProduct(pid, i);
            }
            db.run("insert into lines(doc,item,qty,price) values(?,?,?,?)",id,i,qty,receipt?decimal(l,"price"):BigDecimal.ZERO);
        }
        return id;
    }

    public int transition(int id,String action,int actor){
        var doc=db.one("select * from documents where id=? and kind in ('issues','receipts') and state='draft' for update",id);
        if(action.equals("cancel")){
            db.run("update documents set state='cancelled' where id=?",id);return id;
        }
        Integer pid=(Integer)doc.get("plan");
        var p=pid==null?null:plan(pid);
        if(p!=null)invalidate((String)p.get("period"));
        var lines=db.rows("select l.*,i.kind,i.price as average from lines l join items i on i.id=l.item where l.doc=?",id);
        check(!lines.isEmpty(),"Phiếu trống.");
        for(var l:lines){
            int i=(int)l.get("item");
            var qty=(BigDecimal)l.get("qty");var before=stock(i);
            switch((String)doc.get("kind")){
                case "issues" -> issues.confirm(l, before, qty);
                case "receipts" -> receipts.confirm(l, before, qty, pid, i);
            }
        }
        db.run("update documents set state='confirmed',confirmed_by=?,confirmed_at=now() where id=?",actor,id);
        check(!db.exists("""
            select 1 from (select sum(delta) over(partition by item order by day,created,id) balance
            from movements where item in (select item from lines where doc=?)) h where balance<0
            """,id),"Giao dịch gây âm tồn kho tại một thời điểm.");
        return id;
    }
}
