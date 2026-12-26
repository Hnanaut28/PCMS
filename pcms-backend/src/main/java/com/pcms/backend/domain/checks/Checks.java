package com.pcms.backend.domain.checks;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.stock.Stock;
import com.pcms.backend.store.Store;
import java.math.BigDecimal;
import java.util.Map;

public final class Checks extends Stock {
    public Checks(Store db) { super(db); }

    public int create(JsonNode data, int actor) {
        int item = item(data);
        check(!db.exists("""
            select 1 from documents d join lines l on l.doc=d.id
            where d.kind='checks' and d.state='draft' and l.item=?
            """, item), "Mặt hàng đang có phiếu kiểm kê chưa xử lý.");
        BigDecimal book = stock(item);
        int id = db.id("""
            insert into documents(kind,code,day,location,author)
            values('checks',?,?,?,?) returning id
            """, text(data,"code"), today(), text(data,"location"), actor);
        // qty is the accepted quantity used by movements, never the unverified count.
        db.run("insert into lines(doc,item,qty,book) values(?,?,?,?)", id,item,book,book);
        return id;
    }

    private Map<String,Object> pending(int id) {
        return db.one("""
            select l.item,l.book,d.created,c.actual from documents d
            join lines l on l.doc=d.id left join inventory_counts c on c.doc=d.id
            where d.id=? and d.kind='checks' and d.state='draft' for update of d,l
            """, id);
    }

    public int count(int id, JsonNode data, int actor) {
        var line = pending(id);
        check(line.get("actual")==null, "Phiếu đã được kiểm đếm.");
        BigDecimal book = stock((int)line.get("item"));
        check(book.compareTo(decimal(data,"book"))==0,"Tồn kho vừa thay đổi. Hãy kiểm đếm lại.");
        BigDecimal actual = decimal(data,"actual");
        boolean match = book.compareTo(actual)==0;
        String reason = data.path("reason").asText("").strip();
        check(reason.length()<=2000, "Ghi chú quá dài.");
        db.run("""
            insert into inventory_counts(doc,actual,counted_by,requested_at,decision)
            values(?,?,?,?,?)
            """,id,actual,actor,line.get("created"),match ? "match" : null);
        db.run("update lines set book=?,qty=?,reason=? where doc=?",book,book,reason,id);
        if (match) finish(id,actor);
        return id;
    }

    public int review(int id, JsonNode data, int actor) {
        var line = pending(id);
        BigDecimal actual = (BigDecimal)line.get("actual");
        BigDecimal book = (BigDecimal)line.get("book");
        check(actual!=null && actual.compareTo(book)!=0,"Phiếu chưa có chênh lệch cần duyệt.");
        String decision = text(data,"decision");
        check(decision.equals("book") || decision.equals("actual"),"Hãy chọn số lượng được công nhận.");
        if (decision.equals("actual")) {
            check(stock((int)line.get("item")).compareTo(book)==0,
                  "Tồn đã thay đổi sau kiểm đếm. Hủy phiếu và lập phiếu mới để kiểm đếm lại.");
            db.run("""
                update lines set qty=?,reason=coalesce(nullif(trim(reason),''),'Điều chỉnh theo kiểm kê')
                where doc=?
                """,actual,id);
        }
        db.run("update inventory_counts set decision=? where doc=?",decision,id);
        finish(id,actor);
        return id;
    }

    private void finish(int id, int actor) {
        // Date the stock movement at approval, not before intervening receipts/issues.
        db.run("""
            update documents set state='confirmed',confirmed_by=?,confirmed_at=now(),
            day=?,created=now() where id=?
            """,actor,today(),id);
    }

    public int cancel(int id) {
        pending(id);
        db.run("update documents set state='cancelled' where id=?",id);
        return id;
    }
}
