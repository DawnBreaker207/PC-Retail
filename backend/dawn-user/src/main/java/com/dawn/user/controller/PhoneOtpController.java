package com.dawn.user.controller;

import com.dawn.common.exception.wrapper.ResourceNotFoundException;
import com.dawn.common.response.ResponseObject;
import com.dawn.common.utils.SecurityUtils;
import com.dawn.user.controller.request.PhoneOtpRequest;
import com.dawn.user.controller.request.PhoneOtpVerifyRequest;
import com.dawn.user.service.PhoneOtpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Controller for guest checkout and phone verification OTP endpoints.
 * All standard authentication (login, register, token refresh, logout, password reset)
 * has been centralized into dawn-auth service.
 */
@RestController
@RequestMapping("/auth/otp")
@RequiredArgsConstructor
public class PhoneOtpController {

    private final PhoneOtpService phoneOtpService;

    // ---- Guest phone OTP (docs 13.5 risk-gate, public) ----

    @GetMapping("/challenge")
    public ResponseObject<Map<String, String>> otpChallenge() {
        return ResponseObject.success(phoneOtpService.challenge());
    }

    @PostMapping("/request")
    public ResponseObject<Map<String, Object>> requestPhoneOtp(
            @Valid @RequestBody PhoneOtpRequest req, HttpServletRequest http) {
        return ResponseObject.success(phoneOtpService.request(
                req.phone(), req.challengeId(), req.challengeAnswer(),
                SecurityUtils.getCurrentClientIp(http)));
    }

    @PostMapping("/verify")
    public ResponseObject<Map<String, Boolean>> verifyPhoneOtp(
            @Valid @RequestBody PhoneOtpVerifyRequest req) {
        return ResponseObject.success(Map.of("verified", phoneOtpService.verify(req.phone(), req.code())));
    }

    @GetMapping("/debug/{phone}")
    public ResponseObject<Map<String, String>> debugPhoneOtp(@PathVariable String phone) {
        String code = phoneOtpService.debugPeek(phone);
        if (code == null) {
            throw new ResourceNotFoundException("No OTP for phone");
        }
        return ResponseObject.success(Map.of("code", code));
    }
}
