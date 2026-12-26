package com.pcms.backend;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.Map;
import java.util.Properties;

final class Cloud {
    private Cloud() {}

    static String required(String name) {
        String value=System.getenv(name);
        if (value==null || value.isBlank()) throw new IllegalArgumentException("Missing "+name);
        return value;
    }

    static String url() {
        return url(required("PCMS_ONLINE_HOST"), required("PCMS_ONLINE_DATABASE"),
                   Integer.parseInt(required("PCMS_ONLINE_PORT")));
    }

    private static String url(String host, String db, int port) {
        if(!host.matches("[A-Za-z0-9][A-Za-z0-9.-]{0,252}") ||
           !db.matches("[A-Za-z0-9_-]{1,63}") || port<1 || port>65535)
            throw new IllegalArgumentException("Invalid PostgreSQL address");
        return "jdbc:postgresql://"+host+":"+port+"/"+db+
            "?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory"+
            "&connectTimeout=15&socketTimeout=45&tcpKeepAlive=true&currentSchema=v8";
    }


    static Map<String,Object> datasource() {
        String address, user, password;
        if (System.getenv("PCMS_DB_PASSWORD") != null) {
            address = url();
            user = required("PCMS_DB_USER");
            password = required("PCMS_DB_PASSWORD");
        } else {
            // IntelliJ and bootRun start in either pcms-backend or the repository root.
            Path root = Path.of("").toAbsolutePath();
            if (Files.isRegularFile(root.resolve("build.gradle"))) root = root.getParent();
            var target = new Properties();
            try (var input = Files.newInputStream(root.resolve("Database/neon.properties"))) {
                target.load(input);
            } catch (IOException e) {
                throw new IllegalStateException("Run from pcms-backend or PCMS, or set PCMS database environment variables.", e);
            }
            address = url(target.getProperty("host"), target.getProperty("database"),
                          Integer.parseInt(target.getProperty("port")));
            user = target.getProperty("username");
            password = neonPassword(root);
        }
        if (!"pcms_app".equals(user)) throw new IllegalArgumentException("Expected pcms_app");
        return Map.of("spring.datasource.url", address, "spring.datasource.username", user,
                      "spring.datasource.password", password);
    }

    private static String neonPassword(Path root) {
        // The password travels on a private pipe, never on the command line or in a file.
        String script = """
            $ErrorActionPreference='Stop'
            $env:PSModulePath=Join-Path $PSHOME 'Modules'
            . ./Database/Neon.ps1
            $target=ConvertFrom-StringData (Get-Content Database/neon.properties -Raw)
            $work=(New-Item -ItemType Directory -Force .pcms-runtime/online).FullName
            $cli=Get-PcmsNeonCli -Directory $work
            $secret=Get-PcmsNeonPassword -Cli $cli -Target $target
            [Console]::WriteLine('PCMS_SECRET=' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($secret)))
            """;
        System.out.println("Connecting to Neon. Approve sign-in in your browser if prompted.");
        try {
            Process process = new ProcessBuilder("powershell.exe", "-NoProfile", "-NonInteractive",
                    "-ExecutionPolicy", "Bypass", "-Command", script)
                    .directory(root.toFile()).redirectError(ProcessBuilder.Redirect.INHERIT).start();
            String value = null;
            try (var reader = process.inputReader(StandardCharsets.US_ASCII)) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (line.startsWith("PCMS_SECRET=")) value = line.substring("PCMS_SECRET=".length());
                }
            }
            if (process.waitFor() == 0 && value != null && !value.isBlank())
                return new String(Base64.getDecoder().decode(value), StandardCharsets.UTF_8);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException e) {
            throw new IllegalStateException("Cannot run the Windows Neon helper", e);
        }
        throw new IllegalStateException("Neon sign-in failed. Check PCMS-v8 project access.");
    }
}
