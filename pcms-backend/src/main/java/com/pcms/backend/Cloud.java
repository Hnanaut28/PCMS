package com.pcms.backend;

final class Cloud {
    private Cloud() {}

    static String required(String name) {
        String value=System.getenv(name);
        if (value==null || value.isBlank()) throw new IllegalArgumentException("Missing "+name);
        return value;
    }

    static String url() {
        String host=required("PCMS_ONLINE_HOST");
        String db=required("PCMS_ONLINE_DATABASE");
        int port=Integer.parseInt(required("PCMS_ONLINE_PORT"));
        if(!host.matches("[A-Za-z0-9][A-Za-z0-9.-]{0,252}") ||
           !db.matches("[A-Za-z0-9_-]{1,63}") || port<1 || port>65535)
            throw new IllegalArgumentException("Invalid PostgreSQL address");
        return "jdbc:postgresql://"+host+":"+port+"/"+db+
            "?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory"+
            "&connectTimeout=15&socketTimeout=45&tcpKeepAlive=true&currentSchema=v8";
    }

    static void configure() {
        required("PCMS_DB_PASSWORD");
        String user=required("PCMS_DB_USER");
        if (!user.equals("pcms_app"))
            throw new IllegalArgumentException("Expected the PCMS application role.");
        System.setProperty("spring.datasource.url",url());
    }
}
