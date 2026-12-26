package com.pcms.backend;

import com.pcms.backend.store.Store;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
class Health {
    private final Store db;
    Health(Store db){this.db=db;}
    @GetMapping("/api/health")
    Map<String,String> health(){
        db.one("select version from revision where id=1");
        return Map.of("app","pcms-v8","mode","online");
    }
}
