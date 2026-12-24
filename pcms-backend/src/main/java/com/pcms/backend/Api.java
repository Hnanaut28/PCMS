package com.pcms.backend;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;

@RestController
@RequestMapping(value="/api",headers="X-PCMS=v8")
class Api {
    private final Store db;
    private final Operations ops;
    private final BCryptPasswordEncoder encoder=new BCryptPasswordEncoder(11);
    private final String dummy=encoder.encode(UUID.randomUUID().toString());

    Api(Store db,Operations ops){this.db=db;this.ops=ops;}

    record User(int id,String user,String name,String role,int version){}
    private User current(HttpServletRequest request){
        var session=request.getSession(false);
        if(session!=null && session.getAttribute("user") instanceof User u &&
           db.exists("select 1 from accounts where active and id=? and version=? and role=?",u.id,u.version,u.role))return u;
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }

    @PostMapping("/login")
    @Transactional
    public Map<String,Object> login(@RequestBody JsonNode body,HttpServletRequest req){
        var accounts=db.rows("select * from accounts where username=? and active",body.path("username").asText().trim().toLowerCase(Locale.ROOT));
        var a=accounts.isEmpty()?Map.<String,Object>of():accounts.get(0);
        String password=body.path("password").asText();
        if(password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72 ||
           !encoder.matches(password,(String)a.getOrDefault("password_hash",dummy)) || a.isEmpty())
            throw new IllegalArgumentException("Tên tài khoản hoặc mật khẩu không đúng.");
        var u=new User((int)a.get("id"),(String)a.get("username"),(String)a.get("name"),(String)a.get("role"),(int)a.get("version"));
        if(req.getSession(false)!=null) req.getSession().invalidate();
        req.getSession().setAttribute("user",u);
        return Map.of("user",u,"data",db.snapshot(u.role));
    }
    @PostMapping("/logout")
    void logout(HttpServletRequest req){if(req.getSession(false)!=null)req.getSession().invalidate();}

    @PostMapping("/password")
    @Transactional
    public void change(@RequestBody JsonNode data,HttpServletRequest req){
        var u=current(req);
        var a=db.one("select password_hash from accounts where id=? and version=? for update",u.id,u.version);
        String password=data.path("new").asText();
        if(password.length()<8 || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72 ||
           !encoder.matches(data.path("old").asText(),(String)a.get("password_hash")))
            throw new IllegalArgumentException("Kiểm tra mật khẩu hiện tại. Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte.");
        db.run("update accounts set password_hash=?,version=version+1 where id=?",encoder.encode(password),u.id);
        db.run("insert into audit(actor,action) values(?,'password')",u.id);
        req.getSession().invalidate();
    }
    @GetMapping("/state")
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String,Object> state(HttpServletRequest req){
        var u=current(req);
        return Map.of("user",u,"data",db.snapshot(u.role));
    }
    @PostMapping("/commands/{name}")
    public Map<String,Object> command(@PathVariable String name,@RequestBody JsonNode data,HttpServletRequest req){
        return ops.execute(current(req),name,data);
    }
    @ExceptionHandler({IllegalArgumentException.class,DataAccessException.class})
    ResponseEntity<?> invalid(Exception e){
        String message=e instanceof DataAccessException ?
            "Dữ liệu không hợp lệ, mã trùng hoặc bản ghi đã được sử dụng. Hãy kiểm tra lại." : e.getMessage();
        return ResponseEntity.badRequest().body(Map.of("message",message==null?"Dữ liệu không hợp lệ.":message));
    }
}
