package com.pcms.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Pcms {
    public static void main(String[] args) {
        if (args.length > 0 && args[0].equals("--team")) {
            Team.run(args);
            return;
        }
        var app = new SpringApplication(Pcms.class);
        app.setDefaultProperties(Cloud.datasource());
        app.run(args);
    }
}
