CREATE TABLE IF NOT EXISTS v8.inventory_counts (
    doc integer PRIMARY KEY REFERENCES v8.documents(id),
    actual numeric(18,6) NOT NULL CHECK (actual >= 0),
    counted_by integer NOT NULL REFERENCES v8.accounts(id),
    counted_at timestamptz NOT NULL DEFAULT now(),
    requested_at timestamptz NOT NULL,
    decision text CHECK (decision IN ('match','book','actual'))
);
GRANT SELECT, INSERT, UPDATE(decision) ON v8.inventory_counts TO pcms_app;
