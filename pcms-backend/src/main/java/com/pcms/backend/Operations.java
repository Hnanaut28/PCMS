package com.pcms.backend;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.*;
import java.math.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class Operations {
    private final Store db;
    Operations(Store db){this.db=db;}

    private static void check(boolean ok,String message){if(!ok)throw new IllegalArgumentException(message);}
    private static String text(JsonNode d,String field){
        String s=d.path(field).asText("").strip();
        check(!s.isEmpty() && s.length()<=2000,"Vui lòng điền đầy đủ các trường bắt buộc.");
        return s;
    }
    private static BigDecimal decimal(JsonNode d,String key){
        try{
            var v=new BigDecimal(text(d,key));
            check(v.signum()>=0 && v.scale()<=6 && v.scale()>=0 && v.precision()-v.scale()<=14,"Số không hợp lệ hoặc vượt quá 6 chữ số thập phân.");
            return v;
        }catch(NumberFormatException e){throw new IllegalArgumentException("Giá trị số không hợp lệ.");}
    }
    private static int integer(JsonNode d,String field){
        try{return decimal(d,field).intValueExact();}catch(ArithmeticException e){throw new IllegalArgumentException("Cần nhập số nguyên hợp lệ.");}
    }
    private static Integer optional(JsonNode d,String key){
        return d.path(key).asText("").isBlank()?null:integer(d,key);
    }
    private static LocalDate date(JsonNode d,String key){
        try{return LocalDate.parse(text(d,key));}catch(DateTimeException ex){throw new IllegalArgumentException("Ngày không hợp lệ.");}
    }
    private static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));}
    private int item(JsonNode d){
        String key=text(d,"item");
        check(key.matches("[mp][1-9][0-9]{0,8}"),"Mã mặt hàng không hợp lệ.");
        return (int)db.one("select id from items where kind||id=?",key).get("id");
    }
    private void open(String period){
        check(!db.exists("select 1 from periods where period=? and closed_at is not null",period),"Kỳ đã chốt.");
    }
    private void invalidate(String period){
        open(period);
        db.run("delete from plan_costs where period=?",period);
    }
    private Map<String,Object> plan(int id){
        var p=db.one("select * from plans where id=?",id);
        open((String)p.get("period"));
        return p;
    }

    @Transactional
    public Map<String,Object> execute(Api.User u,String action,JsonNode d){
        String role=switch(action){
            case "product","deleteProduct","plan","deletePlan","progress" -> "manager";
            case "receipts","issues","checks","confirm","cancel" -> "warehouse";
            case "cost","deleteCost","calculate","close" -> "accountant";
            default -> "";
        };
        if(!role.equals(u.role()))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        // The UI submits one revision for the whole shared screen, including all stock and cost inputs.
        long version=db.number("select version from revision for update").longValueExact();
        if(version!=d.path("version").asLong(-1))throw new ResponseStatusException(HttpStatus.CONFLICT);
        int id=d.hasNonNull("id")?integer(d,"id"):0;
        int actor=u.id();
        int result=switch(action){
            case "product","deleteProduct" -> product(d,id,action.equals("deleteProduct"));
            case "plan","deletePlan","progress" -> production(d,id,action);
            case "receipts","issues","checks" -> document(d,action,actor);
            case "confirm","cancel" -> transition(id,action,actor);
            case "cost","deleteCost" -> cost(d,id,action.equals("deleteCost"));
            case "calculate" -> calculate(integer(d,"plan"),actor);
            case "close" -> close(text(d,"period"),actor);
            default -> throw new IllegalArgumentException("Thao tác không hợp lệ.");
        };
        db.run("insert into audit(actor,action,entity_id) values(?,?,?)",actor,action,result);
        db.run("update revision set version=version+1");
        return Map.of("id",result,"data",db.snapshot(role));
    }

    private int product(JsonNode d,int id,boolean delete){
        if(id!=0 || delete){
            db.one("select id from items where id=? and kind='p'",id);
            if(delete){
                db.run("delete from items where id=?",id);
                return id;
            }
        }
        String code=text(d,"code"),name=text(d,"name"),unit=text(d,"unit"),spec=text(d,"spec");
        var bom=d.path("bom");
        check(bom.isArray()&&!bom.isEmpty(),"Cần ít nhất một vật tư.");
        if(id==0)id=db.id("insert into items(kind,code,name,unit,spec) values('p',?,?,?,?) returning id",code,name,unit,spec);
        else{
            db.run("update items set code=?,name=?,unit=?,spec=? where id=?",code,name,unit,spec,id);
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

    private int production(JsonNode d,int id,String action){
        if(id!=0 || !action.equals("plan")){
            var p=plan(id);
            invalidate((String)p.get("period"));
            if(action.equals("progress")){
                int actual=integer(d,"actual");
                check(db.number("""
                    select coalesce(sum(qty),0) from lines join documents on doc=documents.id
                    where plan=? and item=? and kind='receipts' and state='confirmed'
                    """,id,p.get("product")).compareTo(BigDecimal.valueOf(actual))<=0,"Sản lượng nhỏ hơn số đã nhập kho.");
                db.run("update plans set actual=?,state=? where id=?",actual,text(d,"state"),id);
                return id;
            }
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
        db.one("select id from items where id=? and kind='p'",product);
        check(db.exists("select 1 from bom where product=?",product),"Sản phẩm chưa có định mức.");
        invalidate(period);
        db.run("insert into periods(period) values(?) on conflict do nothing",period);
        if(id==0)id=db.id("insert into plans(code,product,qty,starts,ends,period,note) values(?,?,?,?,?,?,?) returning id",code,product,qty,start,end,period,note);
        else db.run("update plans set code=?,product=?,qty=?,starts=?,ends=?,period=?,note=? where id=?",code,product,qty,start,end,period,note,id);
        db.run("insert into plan_bom select ?,mid,qty from bom where product=?",id,product);
        return id;
    }

    private BigDecimal stock(int item){return db.number("select qty from stock where id=?",item);}
    private int document(JsonNode d,String kind,int actor){
        boolean receipt=kind.equals("receipts"),count=kind.equals("checks");
        LocalDate day=count?today():date(d,"date");
        check(!day.isAfter(today()),"Ngày giao dịch không được ở tương lai.");
        Integer pid=count?null:optional(d,"plan");
        var p=pid==null?null:plan(pid);
        String partner=count?null:text(d,"partner");
        int id=db.id("""
            insert into documents(kind,code,day,supplier,recipient,location,plan,author)
            values(?,?,?,?,?,?,?,?) returning id
            """,kind,text(d,"code"),day,receipt?partner:null,receipt?null:partner,count?text(d,"location"):null,pid,actor);
        if(count){
            int i=item(d);var book=stock(i);
            check(book.compareTo(decimal(d,"book"))==0,"Tồn sổ đã thay đổi.");
            db.run("insert into lines(doc,item,qty,book,reason) values(?,?,?,?,?)",id,i,decimal(d,"actual"),book,d.path("reason").asText(""));
        }else{
            var lines=d.path("lines");
            check(lines.isArray()&&!lines.isEmpty(),"Thiếu chi tiết phiếu.");
            for(var l:lines){
                int i=item(l);var qty=decimal(l,"qty");
                boolean material=text(l,"item").startsWith("m");
                if(!receipt){
                    check(!material || p!=null,"Xuất vật tư cần chọn kế hoạch.");
                    check(stock(i).compareTo(qty)>=0,"Không đủ tồn kho.");
                }else if(!material){
                    check(p!=null && (int)p.get("product")==i,"Chọn đúng kế hoạch khi nhập thành phẩm.");
                }
                db.run("insert into lines(doc,item,qty,price) values(?,?,?,?)",id,i,qty,receipt?decimal(l,"price"):BigDecimal.ZERO);
            }
        }
        return id;
    }

    private int transition(int id,String action,int actor){
        var doc=db.one("select * from documents where id=? and state='draft' for update",id);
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
                case "checks" -> check(before.compareTo((BigDecimal)l.get("book"))==0,"Tồn kho đã thay đổi. Hãy lập lại phiếu.");
                case "issues" -> {
                    check(before.compareTo(qty)>=0,"Không đủ tồn kho.");
                    db.run("update lines set price=? where id=?",l.get("average"),l.get("id"));
                }
                case "receipts" -> {
                    if("m".equals(l.get("kind").toString())){
                        var cost=before.multiply((BigDecimal)l.get("average")).add(qty.multiply((BigDecimal)l.get("price")));
                        db.run("update items set price=? where id=?",cost.divide(before.add(qty),6,RoundingMode.HALF_UP),i);
                    }else{
                        var already=db.number("""
                            select coalesce(sum(qty),0) from lines join documents on doc=documents.id
                            where plan=? and item=? and kind='receipts' and state='confirmed'
                            """,pid,i);
                        check(p!=null && p.get("state").equals("Hoàn thành") && (int)p.get("product")==i &&
                            already.add(qty).compareTo(BigDecimal.valueOf((int)p.get("actual")))<=0,
                            "Kiểm tra trạng thái hoàn thành và sản lượng được nhập.");
                    }
                }
            }
        }
        db.run("update documents set state='confirmed',confirmed_by=?,confirmed_at=now() where id=?",actor,id);
        check(!db.exists("""
            select 1 from (select sum(delta) over(partition by item order by day,created,id) balance
            from movements where item in (select item from lines where doc=?)) h where balance<0
            """,id),"Giao dịch gây âm tồn kho tại một thời điểm.");
        return id;
    }

    private int cost(JsonNode d,int id,boolean delete){
        if(id!=0||delete){
            var current=db.one("select period,type from costs where id=?",id);
            invalidate((String)current.get("period"));
            if(delete){db.run("delete from costs where id=?",id);return id;}
            check(current.get("type").equals(text(d,"type")),"Không được đổi loại chi phí.");
        }
        String type=text(d,"type"),period=text(d,"period");
        invalidate(period);
        Integer pid=optional(d,"plan"),mid=null,source=null;
        String department=null,basis=null;
        if(pid!=null)check(period.equals(plan(pid).get("period")),"Sai kỳ sản xuất.");
        var price=decimal(d,"price");
        var qty=type.equals("overhead")?BigDecimal.ONE:decimal(d,"qty");
        if(type.equals("material")){
            mid=integer(d,"mid");
            db.one("select id from items where id=? and kind='m'",mid);
            String key=d.path("source").asText("");
            if(!key.isBlank()){
                check(key.matches("[0-9]{1,9}:[0-9]{1,9}"),"Nguồn không hợp lệ.");
                String[] parts=key.split(":");
                var row=db.one("""
                    select l.* from lines l join documents d on d.id=l.doc
                    where d.id=? and d.kind='issues' and d.state='confirmed' and d.plan=? order by l.id offset ? limit 1
                    """,Integer.parseInt(parts[0]),pid,Integer.parseInt(parts[1]));
                check(mid.equals(row.get("item")) && qty.compareTo((BigDecimal)row.get("qty"))==0 &&
                    price.compareTo((BigDecimal)row.get("price"))==0,"Vật tư, số lượng và đơn giá phải trùng phiếu xuất.");
                source=(int)row.get("id");
            }
        }else if(type.equals("labor"))department=text(d,"department");
        else if(type.equals("overhead"))basis=pid==null?text(d,"basis"):"direct";
        Object[] fields={text(d,"code"),type,text(d,"name"),period,pid,date(d,"date"),qty,price,mid,source,department,basis};
        if(id==0)return db.id("""
            insert into costs(code,type,name,period,plan,day,qty,price,mid,source,department,basis)
            values(?,?,?,?,?,?,?,?,?,?,?,?) returning id
            """,fields);
        Object[] args=Arrays.copyOf(fields,13);args[12]=id;
        db.run("update costs set code=?,type=?,name=?,period=?,plan=?,day=?,qty=?,price=?,mid=?,source=?,department=?,basis=? where id=?",args);
        return id;
    }

    private int calculate(int id,int actor){
        var p=plan(id);
        String period=(String)p.get("period");
        check(p.get("state").equals("Hoàn thành"),"Kế hoạch chưa hoàn thành.");
        var material=db.number("select sum(amount) from costs where plan=? and type='material'",id);
        var labor=db.number("select sum(amount) from costs where plan=? and type='labor'",id);
        var overhead=db.number("select sum(amount) from allocations where plan=?",id);
        check(material!=null && labor!=null && overhead!=null,"Thiếu chi phí vật liệu, nhân công hoặc sản xuất chung.");
        check(!db.exists("""
            select 1 from costs c where period=? and type='overhead' and not exists(select 1 from allocations a where a.id=c.id)
            """,period),"Chưa đủ cơ sở phân bổ chi phí sản xuất chung.");
        db.run("""
            insert into plan_costs(plan,period,qty,material,labor,overhead,calculated_by) values(?,?,?,?,?,?,?)
            on conflict(plan) do update set qty=excluded.qty,material=excluded.material,labor=excluded.labor,
            overhead=excluded.overhead,calculated_by=excluded.calculated_by,created=now()
            """,id,period,p.get("actual"),material,labor,overhead,actor);
        return db.id("""
            insert into reports(plan_code,period,data,author)
            select p.code,c.period,jsonb_build_object('product',p.product,'plan',c.plan,'period',c.period,
              'qty',c.qty,'material',c.material,'labor',c.labor,'overhead',c.overhead,'total',c.total,'unit',c.unit),?
            from plan_costs c join plans p on c.plan=p.id where c.plan=? returning id
            """,actor,id);
    }

    private int close(String period,int actor){
        open(period);
        check(db.exists("select 1 from plans where period=?",period) &&
          !db.exists("select 1 from plans p left join plan_costs c on p.id=c.plan where p.period=? and (c.plan is null or p.state<>'Hoàn thành')",period),
          "Phải hoàn thành và tính giá thành tất cả kế hoạch.");
        check(!db.exists("select 1 from documents d join plans p on d.plan=p.id where d.state='draft' and p.period=?",period),
          "Còn phiếu kho chờ xác nhận.");
        db.run("update periods set closed_at=now(),closed_by=? where period=?",actor,period);
        return 0;
    }
}
