package com.chubb.claims.controllers;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.chubb.claims.entities.User;
import com.chubb.claims.entities.Claimant;
import com.chubb.claims.repositories.ClaimantRepository;
import com.chubb.claims.repositories.UserRepository;

@RestController
public class UserController {

	private final UserRepository userRepository;
	private final ClaimantRepository claimantRepository;
	private final PasswordEncoder passwordEncoder;
	private final String adminUsername;

	public UserController(
			UserRepository userRepository,
			ClaimantRepository claimantRepository,
			PasswordEncoder passwordEncoder,
			@Value("${app.security.users.admin.username:admin}") String adminUsername) {
		this.userRepository = userRepository;
		this.claimantRepository = claimantRepository;
		this.passwordEncoder = passwordEncoder;
		this.adminUsername = adminUsername;
	}

	@PostMapping("/auth/register")
	public ResponseEntity<?> register(@RequestBody(required = false) RegisterRequest request) {
		if (request == null || isBlank(request.username()) || isBlank(request.email())
				|| isBlank(request.password()) || request.username().length() > 100
				|| request.email().length() > 255 || request.password().length() < 8
				|| request.password().getBytes(StandardCharsets.UTF_8).length > 72
				|| adminUsername.equalsIgnoreCase(request.username())) {
			return ResponseEntity.badRequest().body(new ErrorResponse("invalid_request"));
		}

		if (userRepository.existsByUsername(request.username()) || userRepository.existsByEmail(request.email())) {
			return ResponseEntity.status(HttpStatus.CONFLICT)
					.body(new ErrorResponse("username_or_email_already_exists"));
		}

		LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
		User user = User.builder()
				.username(request.username())
				.email(request.email())
				.passwordHash(passwordEncoder.encode(request.password()))
				.role("NORMAL")
				.firstName(request.firstName())
				.lastName(request.lastName())
				.status("ACTIVE")
				.createdAt(now)
				.updatedAt(now)
				.build();

		try {
			User savedUser = userRepository.save(user);
			return ResponseEntity.status(HttpStatus.CREATED).body(new RegisterResponse(
					savedUser.getUserId(), savedUser.getUsername(), savedUser.getEmail(), savedUser.getRole()));
		} catch (DataIntegrityViolationException exception) {
			return ResponseEntity.status(HttpStatus.CONFLICT)
					.body(new ErrorResponse("username_or_email_already_exists"));
		}
	}

	@PutMapping("/admin/users/{userId}/role")
	@Transactional
	public ResponseEntity<?> changeRole(
			@PathVariable Long userId,
			@RequestBody(required = false) ChangeRoleRequest request) {
		if (request == null || isBlank(request.role())) {
			return ResponseEntity.badRequest().body(new ErrorResponse("invalid_role"));
		}

		String role = switch (request.role().trim().toUpperCase(Locale.ROOT)) {
			case "NORMAL" -> "NORMAL";
			case "CLAIMANT" -> "claimants";
			case "STAFF" -> "claims_staff";
			default -> null;
		};
		if (role == null) {
			return ResponseEntity.badRequest().body(new ErrorResponse("invalid_role"));
		}

		Optional<User> existingUser = userRepository.findById(userId);
		if (existingUser.isEmpty()) {
			return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("user_not_found"));
		}

		User user = existingUser.get();
		user.setRole(role);
		user.setUpdatedAt(LocalDateTime.now(ZoneOffset.UTC));
		User savedUser = userRepository.save(user);
		if ("claimants".equals(role) && claimantRepository.findByUserUsername(user.getUsername()).isEmpty()) {
			Claimant claimant = new Claimant();
			claimant.setUser(user);
			claimantRepository.save(claimant);
		}
		return ResponseEntity.ok(new RegisterResponse(
				savedUser.getUserId(), savedUser.getUsername(), savedUser.getEmail(), savedUser.getRole()));
	}

	@GetMapping("/claimant/profile")
	public ProfileResponse claimantProfile(@AuthenticationPrincipal Jwt jwt) {
		return new ProfileResponse(jwt.getSubject(), "claimants");
	}

	@GetMapping("/staff/profile")
	public ProfileResponse staffProfile(@AuthenticationPrincipal Jwt jwt) {
		return new ProfileResponse(jwt.getSubject(), "claims_staff");
	}

	@GetMapping("/admin/profile")
	public ProfileResponse adminProfile(@AuthenticationPrincipal Jwt jwt) {
		return new ProfileResponse(jwt.getSubject(), "admin");
	}

	public record ProfileResponse(String username, String role) {
	}

	public record RegisterRequest(
			String username,
			String email,
			String password,
			String firstName,
			String lastName) {
	}

	public record RegisterResponse(Long userId, String username, String email, String role) {
	}

	public record ChangeRoleRequest(String role) {
	}

	public record ErrorResponse(String error) {
	}

	private boolean isBlank(String value) {
		return value == null || value.isBlank();
	}
}
