BEGIN;
SELECT version FROM v8.revision WHERE id=1 FOR UPDATE;

ALTER TABLE v8.items ADD COLUMN IF NOT EXISTS purchased_of integer UNIQUE REFERENCES v8.items(id) ON DELETE CASCADE;

UPDATE v8.items SET code='SPSX-' || regexp_replace(code,'^SP-','','i')
 WHERE kind='p' AND purchased_of IS NULL AND code NOT LIKE 'SPSX-%';

INSERT INTO v8.items(kind,code,name,unit,spec,purchased_of)
 SELECT 'p','SPN-' || substr(p.code,6),p.name,p.unit,p.spec,p.id
 FROM v8.items p WHERE p.kind='p' AND p.purchased_of IS NULL
 AND NOT EXISTS(SELECT 1 FROM v8.items n WHERE n.purchased_of=p.id)
 ORDER BY p.id;

DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='v8.items'::regclass AND conname='item_origin_code') THEN
  ALTER TABLE v8.items ADD CONSTRAINT item_origin_code CHECK (
    (kind='m' AND purchased_of IS NULL) OR
    (kind='p' AND purchased_of IS NULL AND code ~ '^SPSX-.+') OR
    (kind='p' AND purchased_of IS NOT NULL AND purchased_of<>id AND code ~ '^SPN-.+')
  );
 END IF;
END $$;

CREATE OR REPLACE VIEW v8.product_stock AS
 SELECT i.id, coalesce(i.purchased_of,i.id) AS product, i.code,i.name,i.unit,
        CASE WHEN i.purchased_of IS NULL THEN 'manufactured' ELSE 'purchased' END AS origin, s.qty
 FROM v8.items i JOIN v8.stock s ON s.id=i.id WHERE i.kind='p';

GRANT SELECT ON v8.product_stock TO pcms_app;

CREATE OR REPLACE FUNCTION v8.receive_production(plan_id integer, operator_id integer, receipt_day date)
RETURNS integer LANGUAGE plpgsql SET search_path=v8,pg_catalog AS $$
DECLARE
    finished plans%ROWTYPE;
    remaining numeric;
    receipt_id integer;
BEGIN
    SELECT * INTO STRICT finished FROM plans WHERE id=plan_id FOR UPDATE;
    IF finished.state <> 'Hoàn thành' OR NOT EXISTS (
        SELECT 1 FROM items WHERE id=finished.product AND kind='p' AND purchased_of IS NULL
    ) THEN
        RAISE EXCEPTION 'Invalid completed plan %', plan_id;
    END IF;
    -- Count receipts, not current stock. Sales and stock checks never reopen production.
    SELECT finished.actual - coalesce(sum(l.qty),0) INTO remaining
    FROM documents d JOIN lines l ON l.doc=d.id
    WHERE d.kind='receipts' AND d.state='confirmed' AND d.plan=plan_id AND l.item=finished.product;
    IF remaining < 0 THEN RAISE EXCEPTION 'Over-received plan %', plan_id; END IF;
    IF remaining = 0 THEN RETURN 0; END IF;
    INSERT INTO documents(kind,code,day,supplier,plan,state,author,confirmed_by,confirmed_at)
    VALUES ('receipts','PN-SX-'||plan_id,receipt_day,'Xưởng sản xuất (tự động)',plan_id,
            'confirmed',operator_id,operator_id,now()) RETURNING id INTO receipt_id;
    INSERT INTO lines(doc,item,qty) VALUES(receipt_id,finished.product,remaining);
    INSERT INTO audit(actor,action,entity_id) VALUES(operator_id,'productionReceipt',receipt_id);
    RETURN receipt_id;
END $$;

REVOKE ALL ON FUNCTION v8.receive_production(integer,integer,date) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION v8.receive_production(integer,integer,date) TO pcms_app;

SELECT v8.receive_production(p.id,
    coalesce(last_progress.actor,(SELECT min(id) FROM v8.accounts WHERE role='manager')),
    coalesce((last_progress.created AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,least(p.ends,current_date)))
FROM v8.plans p LEFT JOIN LATERAL (
    SELECT actor,created FROM v8.audit WHERE action='progress' AND entity_id=p.id ORDER BY id DESC LIMIT 1
) last_progress ON true
WHERE p.state='Hoàn thành' ORDER BY p.id;

UPDATE v8.revision SET version=version+1 WHERE id=1;
COMMIT;
