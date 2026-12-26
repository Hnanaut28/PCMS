CREATE TABLE IF NOT EXISTS v8.material_prices (
    mid integer PRIMARY KEY REFERENCES v8.items(id),
    price numeric(20,6) NOT NULL CHECK (price > 0),
    updated_by integer REFERENCES v8.accounts(id),
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO v8.material_prices(mid,price)
SELECT id, price FROM v8.items WHERE kind='m' AND price>0
ON CONFLICT (mid) DO NOTHING;

CREATE OR REPLACE VIEW v8.plan_material_totals AS
SELECT p.id AS plan,
       CASE WHEN k.closed_at IS NOT NULL THEN pc.material
            WHEN count(b.mid)>0 AND count(b.mid)=count(r.price)
            THEN sum(round(b.qty * p.actual * r.price, 2))
       END AS amount
FROM v8.plans p
JOIN v8.periods k ON k.period=p.period
LEFT JOIN v8.plan_bom b ON b.plan=p.id
LEFT JOIN v8.material_prices r ON r.mid=b.mid
LEFT JOIN v8.plan_costs pc ON pc.plan=p.id
GROUP BY p.id,k.closed_at,pc.material;

GRANT SELECT,INSERT,UPDATE ON v8.material_prices TO pcms_app;

GRANT SELECT ON v8.plan_material_totals TO pcms_app;
