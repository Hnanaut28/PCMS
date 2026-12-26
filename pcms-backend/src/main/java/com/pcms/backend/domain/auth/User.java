package com.pcms.backend.domain.auth;

public record User(int id, String user, String name, String role, int version) {}
