INSERT INTO items(kind,code,name,unit,minimum,price) VALUES
 ('m','NVL-001','Gỗ','kg',120,50000),('m','NVL-002','Vít','cái',300,2000),('m','NVL-003','Sơn','lít',15,40000);

INSERT INTO v8.material_prices(mid,price)
SELECT id, price FROM v8.items WHERE kind='m' AND price>0
ON CONFLICT (mid) DO NOTHING;
