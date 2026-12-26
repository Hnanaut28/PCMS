package com.pcms.backend.resource;

import com.pcms.backend.domain.auth.User;
import com.pcms.backend.service.v1.auth.LoginService;
import com.pcms.backend.service.v1.auth.ChangePasswordService;
import com.pcms.backend.service.v1.common.CommandService;
import com.pcms.backend.store.Store;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;

@RestController
@RequestMapping(value="/api",headers="X-PCMS=v8")
class Api {
    private final Store db;
    private final CommandService ops;
    private final LoginService login;
    private final ChangePasswordService passwords;

    Api(Store db, CommandService ops, LoginService login, ChangePasswordService passwords) {
        this.db = db;
        this.ops = ops;
        this.login = login;
        this.passwords = passwords;
    }

    private User current(HttpServletRequest request){
        var session=request.getSession(false);
        if(session!=null && session.getAttribute("user") instanceof User u &&
           db.exists("select 1 from accounts where active and id=? and version=? and role=?",u.id(),u.version(),u.role()))return u;
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }

    @PostMapping("/login")
    @Transactional
    public Map<String,Object> login(@RequestBody JsonNode body,HttpServletRequest req){
        var u = login.authenticate(body);
        if(req.getSession(false)!=null) req.getSession().invalidate();
        req.getSession().setAttribute("user",u);
        return Map.of("user",u,"data",db.snapshot(u.role()));
    }
    @PostMapping("/logout")
    void logout(HttpServletRequest req){if(req.getSession(false)!=null)req.getSession().invalidate();}

    @PostMapping("/password")
    @Transactional
    public void change(@RequestBody JsonNode data,HttpServletRequest req){
        var u=current(req);
        passwords.change(u, data);
        req.getSession().invalidate();
    }
    @GetMapping("/state")
    @Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String,Object> state(HttpServletRequest req){
        var u=current(req);
        return Map.of("user",u,"data",db.snapshot(u.role()));
    }
    @PostMapping("/commands/{name}")
    public Map<String,Object> command(@PathVariable String name,@RequestBody JsonNode data,HttpServletRequest req){
        var user = current(req);
        return ops.execute(user.id(),user.role(),name,data);
    }
    @ExceptionHandler({IllegalArgumentException.class,DataAccessException.class})
    ResponseEntity<?> invalid(Exception e){
        String message=e instanceof DataAccessException ?
            "Dữ liệu không hợp lệ, mã trùng hoặc bản ghi đã được sử dụng. Hãy kiểm tra lại." : e.getMessage();
        return ResponseEntity.badRequest().body(Map.of("message",message==null?"Dữ liệu không hợp lệ.":message));
    }
}
