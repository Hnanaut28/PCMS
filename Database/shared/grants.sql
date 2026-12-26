GRANT USAGE ON SCHEMA v8 TO pcms_app;
GRANT SELECT ON ALL TABLES IN SCHEMA v8 TO pcms_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA v8 TO pcms_app;
GRANT INSERT,UPDATE,DELETE ON items,bom,plans,plan_bom,costs,plan_costs TO pcms_app;
GRANT INSERT,UPDATE ON documents,lines,periods TO pcms_app;
GRANT INSERT ON audit,reports TO pcms_app;
GRANT UPDATE ON revision TO pcms_app;
GRANT UPDATE(password_hash,version) ON accounts TO pcms_app;
GRANT SELECT, INSERT, UPDATE(decision) ON v8.inventory_counts TO pcms_app;

GRANT SELECT,INSERT,UPDATE ON v8.material_prices TO pcms_app;
GRANT SELECT ON v8.plan_material_totals TO pcms_app;

GRANT SELECT ON v8.product_stock TO pcms_app;
GRANT EXECUTE ON FUNCTION v8.receive_production(integer,integer,date) TO pcms_app;
