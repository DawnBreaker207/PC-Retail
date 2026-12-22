package com.dawn.ai.port.out;

import com.dawn.ai.entity.UserPreference;
import java.util.Optional;

public interface UserPreferenceRepository {
    Optional<UserPreference> findById(Long userId);
    UserPreference save(UserPreference preference);
}
