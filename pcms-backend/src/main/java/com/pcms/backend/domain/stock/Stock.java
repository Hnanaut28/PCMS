package com.pcms.backend.domain.stock;

import java.math.BigDecimal;
import com.pcms.backend.store.Store;
import com.pcms.backend.domain.Rules;

public abstract class Stock extends Rules {
    protected Stock(Store db) { super(db); }

    protected BigDecimal stock(int item){return db.number("select qty from stock where id=?",item);}
}
