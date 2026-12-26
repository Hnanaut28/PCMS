package com.pcms.backend.service.v1.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.pcms.backend.domain.auth.User;
import com.pcms.backend.store.Store;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public final class ChangePasswordService {
    private final Store db;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(11);

    public ChangePasswordService(Store db) { this.db = db; }

    public void change(User u, JsonNode data) {
        var a=db.one("select password_hash from accounts where id=? and version=? for update",u.id(),u.version());
        String password=data.path("new").asText();
        if(password.length()<8 || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72 ||
           !encoder.matches(data.path("old").asText(),(String)a.get("password_hash")))
            throw new IllegalArgumentException("Kiểm tra mật khẩu hiện tại. Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte.");
        db.run("update accounts set password_hash=?,version=version+1 where id=?",encoder.encode(password),u.id());
        db.run("insert into audit(actor,action) values(?,'password')",u.id());
    }
}
