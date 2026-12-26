package com.pcms.backend.service.v1.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.auth.User;
import com.pcms.backend.store.Store;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public final class LoginService {
    private final Store db;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(11);
    private final String dummy = encoder.encode(UUID.randomUUID().toString());

    public LoginService(Store db) { this.db = db; }

    public User authenticate(JsonNode body) {
        var accounts=db.rows("select * from accounts where username=? and active",body.path("username").asText().trim().toLowerCase(Locale.ROOT));
        var a=accounts.isEmpty()?Map.<String,Object>of():accounts.get(0);
        String password=body.path("password").asText();
        if(password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72 ||
           !encoder.matches(password,(String)a.getOrDefault("password_hash",dummy)) || a.isEmpty())
            throw new IllegalArgumentException("Tên tài khoản hoặc mật khẩu không đúng.");
        return new User((int)a.get("id"),(String)a.get("username"),(String)a.get("name"),(String)a.get("role"),(int)a.get("version"));
    }
}
