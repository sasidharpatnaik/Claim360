package com.chubb.claims.controllers;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
public class AuthController {

	private final AuthenticationManager authenticationManager;
	private final JwtEncoder jwtEncoder;
	private final String issuer;
	private final Duration tokenLifetime;

	public AuthController(
			AuthenticationManager authenticationManager,
			JwtEncoder jwtEncoder,
			@Value("${app.security.jwt.issuer}") String issuer,
			@Value("${app.security.jwt.expiration:15m}") Duration tokenLifetime) {
		this.authenticationManager = authenticationManager;
		this.jwtEncoder = jwtEncoder;
		this.issuer = issuer;
		this.tokenLifetime = tokenLifetime;
	}

	@PostMapping("/token")
	public ResponseEntity<?> createToken(@RequestBody(required = false) TokenRequest request) {
		if (request == null || request.username() == null || request.password() == null
				|| request.username().isBlank() || request.password().isBlank()) {
			return ResponseEntity.badRequest().body(new ErrorResponse("invalid_request"));
		}

		Authentication authentication;
		try {
			authentication = authenticationManager.authenticate(
					new UsernamePasswordAuthenticationToken(request.username(), request.password()));
		} catch (AuthenticationException exception) {
			return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
					.body(new ErrorResponse("invalid_credentials"));
		}

		Instant issuedAt = Instant.now();
		Instant expiresAt = issuedAt.plus(tokenLifetime);
		List<String> roles = authentication.getAuthorities().stream()
				.map(authority -> authority.getAuthority())
				.filter(authority -> authority.startsWith("ROLE_"))
				.map(authority -> authority.substring("ROLE_".length()))
				.toList();

		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer(issuer)
				.subject(authentication.getName())
				.issuedAt(issuedAt)
				.expiresAt(expiresAt)
				.claim("roles", roles)
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();

		return ResponseEntity.ok(new TokenResponse(
				token,
				"Bearer",
				Duration.between(issuedAt, expiresAt).toSeconds(),
				roles));
	}

	public record TokenRequest(String username, String password) {
	}

	public record TokenResponse(String accessToken, String tokenType, long expiresIn, List<String> roles) {
	}

	public record ErrorResponse(String error) {
	}
}
