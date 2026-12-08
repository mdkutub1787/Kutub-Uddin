package com.kutub.payledger.user.repository;

import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByEmail(String email);

    Optional<AppUser> findByEmailOrUsername(String email, String username);

    Optional<AppUser> findByPhoneOrUsername(String phone, String username);

    boolean existsByEmail(String email);

    boolean existsByUsername(String username);

    boolean existsByPhone(String phone);

    boolean existsByPhoneAndIdNot(String phone, Long id);

    boolean existsByRole(UserRole role);
}
