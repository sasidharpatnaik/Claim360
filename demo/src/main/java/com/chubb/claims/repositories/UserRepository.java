package com.chubb.claims.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.chubb.claims.entities.User;
import java.util.List;

public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByUsername(String username);

	long countByRole(String role);

	List<User> findByRoleOrderByUsernameAsc(String role);

	boolean existsByUsername(String username);

	boolean existsByEmail(String email);
}
