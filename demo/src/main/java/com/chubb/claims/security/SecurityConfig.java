package com.chubb.claims.security;

import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.chubb.claims.repositories.UserRepository;

@Configuration
public class SecurityConfig {

	@Bean
	AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration)
			throws Exception {
		return authenticationConfiguration.getAuthenticationManager();
	}

	@Bean
	SecurityFilterChain securityFilterChain(
			HttpSecurity http,
			JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
		return http
				.csrf(csrf -> csrf.disable())
				.cors(Customizer.withDefaults())
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.authorizeHttpRequests(authorize -> authorize
						.requestMatchers("/auth/token").permitAll()
						.requestMatchers("/auth/register").permitAll()
						.requestMatchers("/admin/**").hasRole("ADMIN")
						.requestMatchers("/api/rag/ingest").hasRole("ADMIN")
						.requestMatchers("/api/rag/ask").hasAnyRole("claims_staff", "claimants")
						.requestMatchers("/claimant/**").hasRole("claimants")
						.requestMatchers("/staff/**").hasRole("claims_staff")
						.anyRequest().authenticated())
				.oauth2ResourceServer(resourceServer -> resourceServer
						.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)))
				.build();
	}

	@Bean
	CorsConfigurationSource corsConfigurationSource(
			@Value("${app.web.allowed-origin:http://localhost:4200}") String allowedOrigin) {
		CorsConfiguration configuration = new CorsConfiguration();
		configuration.setAllowedOrigins(List.of(allowedOrigin));
		configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "OPTIONS"));
		configuration.setAllowedHeaders(List.of("Authorization", "Content-Type"));

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", configuration);
		return source;
	}

	@Bean
	UserDetailsService userDetailsService(
			UserRepository userRepository,
			@Value("${app.security.users.admin.username:admin}") String adminUsername,
			@Value("${app.security.users.admin.password}") String adminPassword,
			@Value("${app.security.users.claimant.password}") String claimantPassword,
			@Value("${app.security.users.claims-staff.password}") String staffPassword,
			PasswordEncoder passwordEncoder) {
		if (adminPassword.isBlank() || adminPassword.getBytes(StandardCharsets.UTF_8).length < 8
				|| adminPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new IllegalStateException("ADMIN_PASSWORD must contain between 8 and 72 UTF-8 bytes");
		}

		InMemoryUserDetailsManager configuredUsers = new InMemoryUserDetailsManager(
				User.withUsername(adminUsername)
						.password(passwordEncoder.encode(adminPassword))
						.roles("ADMIN")
						.build(),
				User.withUsername("claimant")
						.password(passwordEncoder.encode(claimantPassword))
						.roles("claimants")
						.build(),
				User.withUsername("claims_staff")
						.password(passwordEncoder.encode(staffPassword))
						.roles("claims_staff")
						.build());

		return username -> {
			if (configuredUsers.userExists(username)) {
				return configuredUsers.loadUserByUsername(username);
			}
			return userRepository.findByUsername(username)
				.map(user -> {
					if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
						throw new UsernameNotFoundException("User is not active");
					}
					return User.withUsername(user.getUsername())
							.password(user.getPasswordHash())
							.roles(user.getRole())
							.build();
				})
				.orElseGet(() -> configuredUsers.loadUserByUsername(username));
		};
	}

	@Bean
	PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	SecretKey jwtSigningKey(@Value("${app.security.jwt.secret}") String secret) {
		byte[] key = secret.getBytes(StandardCharsets.UTF_8);
		if (key.length < 32) {
			throw new IllegalStateException("JWT_SECRET must contain at least 32 UTF-8 bytes for HS256");
		}
		return new SecretKeySpec(key, "HmacSHA256");
	}

	@Bean
	JwtEncoder jwtEncoder(SecretKey jwtSigningKey) {
		return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSigningKey.getEncoded()));
	}

	@Bean
	JwtDecoder jwtDecoder(
			SecretKey jwtSigningKey,
			@Value("${app.security.jwt.issuer}") String issuer) {
		NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtSigningKey)
				.macAlgorithm(MacAlgorithm.HS256)
				.build();
		decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(issuer));
		return decoder;
	}

	@Bean
	JwtAuthenticationConverter jwtAuthenticationConverter() {
		JwtGrantedAuthoritiesConverter authoritiesConverter = new JwtGrantedAuthoritiesConverter();
		authoritiesConverter.setAuthoritiesClaimName("roles");
		authoritiesConverter.setAuthorityPrefix("ROLE_");

		JwtAuthenticationConverter authenticationConverter = new JwtAuthenticationConverter();
		authenticationConverter.setJwtGrantedAuthoritiesConverter(authoritiesConverter);
		return authenticationConverter;
	}
}
