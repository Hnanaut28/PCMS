package com.pcms.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.math.BigDecimal;
import java.util.*;

@Repository
class Store {
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    Store(JdbcTemplate db,ObjectMapper mapper){this.db=db;this.mapper=mapper;}

    void run(String sql,Object... args){db.update(sql,args);}
    int id(String sql,Object... args){return db.queryForObject(sql,Integer.class,args);}
    boolean exists(String sql,Object... args){return db.queryForObject("select exists("+sql+")",Boolean.class,args);}
    BigDecimal number(String sql,Object... args){return db.queryForObject(sql,BigDecimal.class,args);}
    Map<String,Object> one(String sql,Object... args){
        var rows=db.queryForList(sql,args);
        if(rows.size()!=1) throw new IllegalArgumentException("Không tìm thấy dữ liệu.");
        return rows.get(0);
    }
    List<Map<String,Object>> rows(String sql,Object... args){return db.queryForList(sql,args);}
    private JsonNode json(String query,Object... args){
        String value=db.queryForObject("select coalesce(json_agg(t),'[]')::text from ("+query+") t",String.class,args);
        try{return mapper.readTree(value);}catch(Exception e){throw new IllegalStateException(e);}
    }

    Map<String,Object> snapshot(String role){
        Map<String,Object> out=new LinkedHashMap<>();
        out.put("version",number("select version from revision"));
        out.put("materials",json("select id,code,name,unit,minimum as min,price from items where kind='m' order by id"));
        out.put("products",json("""
           select id,code,name,spec,unit,coalesce((select json_agg(json_build_object('mid',mid,'qty',qty) order by mid)
           from bom where product=i.id),'[]') bom from items i where kind='p' order by id
           """));
        out.put("plans",json("""
           select id,code,product,qty,actual,starts as "start",ends as "end",period,state,note,
           (select json_agg(json_build_object('mid',mid,'qty',qty) order by mid) from plan_bom where plan=p.id) bom
           from plans p order by id
           """));
        for(String kind:List.of("receipts","issues")){
            out.put(kind,json("""
              select d.id,d.code,d.day as date,coalesce(d.supplier,d.recipient) partner,d.plan,d.state,a.name creator,
              d.created,d.confirmed_at "confirmedAt",b.name "confirmedBy",
              (select json_agg(json_build_object('item',i.kind||i.id,'qty',l.qty,'price',l.price) order by l.id)
              from lines l join items i on i.id=l.item where l.doc=d.id) as lines
              from documents d join accounts a on a.id=d.author left join accounts b on b.id=d.confirmed_by
              where d.kind=? order by d.id
              """,kind));
        }
        out.put("checks",json("""
           select d.id,d.code,d.day as date,d.location,d.state,i.kind||i.id item,l.book,l.qty actual,l.reason,
           a.name creator,d.created,d.confirmed_at "confirmedAt",b.name "confirmedBy"
           from documents d join lines l on l.doc=d.id join items i on i.id=l.item
           join accounts a on a.id=d.author left join accounts b on b.id=d.confirmed_by where d.kind='checks' order by d.id
           """));
        out.put("closed",db.queryForList("select period from periods where closed_at is not null",String.class));
        out.put("costs",List.of());
        out.put("allocations",List.of());
        out.put("reports",List.of());
        out.put("calculations",List.of());
        if(!role.equals("warehouse")){
            out.put("allocations",json("select id,plan pid,weight,amount from allocations order by id,plan"));
            out.put("costs",json("""
              select c.id,c.code,c.type,c.name,c.plan,c.period,c.day as date,c.qty,c.price,c.amount,c.mid,c.department,c.basis,
              l.doc||':'||(select count(*) from lines x where x.doc=l.doc and x.id<l.id) as source
              from costs c left join lines l on l.id=c.source order by c.id
              """));
            out.put("calculations",json("""
              select c.plan,p.product,c.period,c.qty,c.material,c.labor,c.overhead,c.total,c.unit
              from plan_costs c join plans p on p.id=c.plan order by c.plan
              """));
            out.put("reports",json("""
              select id,'BC-'||lpad(id::text,greatest(3,length(id::text)),'0') code,created::date as date,
              period,plan_code "planCode",data from reports order by id
              """));
        }
        return out;
    }
}
