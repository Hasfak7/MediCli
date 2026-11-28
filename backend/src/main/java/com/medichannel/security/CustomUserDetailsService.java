package com.medichannel.security;

import com.medichannel.entity.UserEntity;
import com.medichannel.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Collections;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String userIdStr) throws UsernameNotFoundException {
        try {
            Long userId = Long.parseLong(userIdStr);
            UserEntity user = userRepository.findById(userId)
                    .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + userId));

            return new User(
                    String.valueOf(user.getId()),
                    user.getPasswordHash(),
                    "ACTIVE".equalsIgnoreCase(user.getStatus()),
                    true,
                    true,
                    !"LOCKED".equalsIgnoreCase(user.getStatus()),
                    Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + user.getRole()))
            );
        } catch (NumberFormatException e) {
            throw new UsernameNotFoundException("Invalid user identifier: " + userIdStr);
        }
    }
}

