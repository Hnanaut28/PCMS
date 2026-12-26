INSERT INTO items(kind,code,name,unit,spec) VALUES
 ('p','SPSX-001','Bàn gỗ','cái','120 × 60 cm'),('p','SPSX-002','Ghế gỗ','cái','Ghế tựa');
INSERT INTO v8.items(kind,code,name,unit,spec,purchased_of)
 SELECT 'p','SPN-' || substr(p.code,6),p.name,p.unit,p.spec,p.id
 FROM v8.items p WHERE p.kind='p' AND p.purchased_of IS NULL
 AND NOT EXISTS(SELECT 1 FROM v8.items n WHERE n.purchased_of=p.id)
 ORDER BY p.id;
INSERT INTO bom VALUES (4,1,5),(4,2,20),(4,3,0.5),(5,1,3),(5,2,12),(5,3,0.3);
INSERT INTO periods(period) VALUES (:'m');
INSERT INTO plans(code,product,qty,actual,starts,ends,period,state,note) VALUES
 ('KH-001',4,100,100,:'firstday',least(current_date,:'firstday'::date+4),:'m','Hoàn thành','Lô sản xuất bàn gỗ'),
 ('KH-002',5,8,0,:'firstday'::date+9,:'firstday'::date+14,:'m','Chưa thực hiện','');
INSERT INTO plan_bom SELECT p.id,b.mid,b.qty FROM plans p JOIN bom b USING(product);
INSERT INTO documents(kind,code,day,supplier,recipient,plan,state,author,created,confirmed_by,confirmed_at)
SELECT kind,code,day,supplier,recipient,plan,'confirmed',2,day+at_time,2,day+at_time FROM (VALUES
 ('receipts','PN-001',:'firstday'::date,'Nhà cung cấp gỗ',null,null,time '08:00'),
 ('issues','PX-001',:'firstday'::date,null,'Xưởng sản xuất',1,time '09:00'),
 ('receipts','PN-002',least(current_date,:'firstday'::date+4),'Xưởng sản xuất',null,1,time '16:00'),
 ('issues','PX-002',least(current_date,:'firstday'::date+4),null,'Bộ phận tiếp nhận',null,time '17:00')
) AS seed(kind,code,day,supplier,recipient,plan,at_time);
INSERT INTO lines(doc,item,qty,price) VALUES
 (1,1,630,50000),(1,2,2500,2000),(1,3,60,40000),(2,1,500,50000),(2,2,2000,2000),(2,3,50,40000),(3,4,100,0),(4,4,30,0);
INSERT INTO costs(code,type,name,period,plan,day,qty,price,mid,source)
 SELECT 'CP-00'||i.id,'material',i.name,:'m',1,:'firstday',l.qty,l.price,i.id,l.id FROM lines l JOIN items i ON i.id=l.item WHERE l.doc=2 ORDER BY i.id;
INSERT INTO costs(code,type,name,period,plan,day,qty,price,department,basis) VALUES
 ('CP-004','labor','Nhân công',:'m',1,least(current_date,:'firstday'::date+4),200,60000,'Xưởng mộc',null),
 ('CP-005','overhead','Điện, khấu hao, bảo dưỡng',:'m',1,least(current_date,:'firstday'::date+4),1,7000000,null,'direct');
