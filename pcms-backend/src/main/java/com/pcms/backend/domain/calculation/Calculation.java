package com.pcms.backend.domain.calculation;

import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public final class Calculation extends Rules {
    public Calculation(Store db) { super(db); }

    public int calculate(int id,int actor){
        var p=plan(id);
        String period=(String)p.get("period");
        check(p.get("state").equals("Hoàn thành"),"Kế hoạch chưa hoàn thành.");
        var material=db.number("select amount from plan_material_totals where plan=?",id);
        var labor=db.number("select sum(amount) from costs where plan=? and type='labor'",id);
        var overhead=db.number("select sum(amount) from allocations where plan=?",id);
        check(material!=null,"Thiếu định mức hoặc đơn giá chung của nguyên vật liệu.");
        check(labor!=null && overhead!=null,"Thiếu chi phí nhân công hoặc sản xuất chung.");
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

    public int close(String period,int actor){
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
