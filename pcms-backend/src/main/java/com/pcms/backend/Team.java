package com.pcms.backend;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Set;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** Only invoked by the project owner. Never starts the HTTP server. */
final class Team {
    private static final Set<String> ROLES=Set.of("manager","accountant","warehouse");

    static String member(String name) {
        if (!name.matches("[a-z][a-z0-9_]{2,29}") || ROLES.contains(name))
            throw new IllegalArgumentException("Use a personal login, 3 to 30 lowercase letters, digits or underscores.");
        return "pcms_dev_"+name;
    }

    static void run(String[] args) {
        if (args.length < 3) throw new IllegalArgumentException("Missing action or login.");
        String action=args[1], name=args[2], login=member(name);
        try (var conn=DriverManager.getConnection(Cloud.url(),"pcms_owner",Cloud.required("PCMS_OWNER_PASSWORD"))) {
            conn.setAutoCommit(false);
            try {
                switch (action) {
                    case "grant" -> add(conn,name,args[3]);
                    case "revoke" -> remove(conn,name,login);
                    default -> throw new IllegalArgumentException("Expected grant or revoke.");
                }
                conn.commit();
            } catch (Exception e) {
                conn.rollback();
                throw e;
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Access change failed. SQLSTATE "+e.getSQLState()+
                ". Check owner credentials, login name, connectivity and permissions.");
        }
    }

    private static void add(Connection conn,String name,String role) throws SQLException {
        if (!ROLES.contains(role)) throw new IllegalArgumentException("Invalid PCMS role.");
        try (var account=conn.prepareStatement("insert into v8.accounts(username,name,role,password_hash) values(?,?,?,?)")) {
            account.setString(1,name);
            account.setString(2,name);
            account.setString(3,role);
            account.setString(4,new BCryptPasswordEncoder(11).encode(Cloud.required("PCMS_NEW_APP_PASSWORD")));
            account.executeUpdate();
        }
    }

    private static void remove(Connection conn,String name,String login) throws SQLException {
        try (var sql=conn.createStatement();
             var account=conn.prepareStatement("update v8.accounts set active=false,version=version+1 where username=? and active")) {
            account.setString(1,name);
            if (account.executeUpdate()!=1) throw new IllegalArgumentException("No active personal account.");
            // Disable legacy per-developer logins only when they still exist.
            try (var old=conn.prepareStatement("select 1 from pg_roles where rolname=?")) {
                old.setString(1,login);
                try(var result=old.executeQuery()){
                    if(result.next()){
                        sql.execute("alter role "+login+" nologin");
                        sql.execute("revoke pcms_app from "+login);
                    }
                }
            }
        }
    }
}
