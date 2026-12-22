package com.dawn.user.service;

import com.dawn.user.dto.UserMapper;
import com.dawn.user.dto.UserSummaryDto;
import com.dawn.user.port.out.UserQueryPort;
import com.dawn.user.port.out.UserRepository;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserQueryAdapter implements UserQueryPort {

    private final UserRepository userRepository;

    @Override
    @Transactional(readOnly = true)
    public UserSummaryDto getUserSummary(Long userId) {
        return userRepository.findByIdAndDeletedAtIsNull(userId)
                .map(UserMapper::toSummary)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public Map<String, String> getUserContact(Long userId) {
        return userRepository.findByIdAndDeletedAtIsNull(userId)
                .map(u -> Map.of(
                        "email", u.getEmail() != null ? u.getEmail() : "",
                        "phone", u.getPhone() != null ? u.getPhone() : ""))
                .orElse(Map.of("email", "", "phone", ""));
    }
}
