package com.pcms.backend.store.reports;

public final class Reports {
    private Reports() {}

    public static final String HISTORY = """
              select id,'BC-'||lpad(id::text,greatest(3,length(id::text)),'0') code,created::date as date,
              period,plan_code "planCode",data from reports order by id
              """;
}
