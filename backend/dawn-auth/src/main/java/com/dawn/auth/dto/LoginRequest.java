package com.dawn.auth.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @JsonAlias({"username", "user"}) @NotBlank String email,
        @NotBlank String password
) {}
