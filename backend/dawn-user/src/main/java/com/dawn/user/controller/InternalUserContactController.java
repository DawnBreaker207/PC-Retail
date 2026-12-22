package com.dawn.user.controller;

import com.dawn.user.service.UserQueryAdapter;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** Internal endpoint for notification-service to resolve user contact info (email, phone). */
@RestController
@RequestMapping({"/api/v1/internal/users", "/internal/users"})
@RequiredArgsConstructor
public class InternalUserContactController {

    private final UserQueryAdapter userQueryAdapter;

    @GetMapping("/{userId}/contact")
    public Map<String, String> contact(@PathVariable Long userId) {
        return userQueryAdapter.getUserContact(userId);
    }
}
