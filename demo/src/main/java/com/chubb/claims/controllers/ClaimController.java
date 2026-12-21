package com.chubb.claims.controllers;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.chubb.claims.entities.Claim;
import com.chubb.claims.entities.ClaimStatus;
import com.chubb.claims.entities.Claimant;
import com.chubb.claims.repositories.ClaimRepository;
import com.chubb.claims.repositories.ClaimantRepository;
import com.chubb.claims.repositories.UserRepository;

@RestController
public class ClaimController {

    private final ClaimantRepository claimantRepository;
    private final ClaimRepository claimRepository;
    private final UserRepository userRepository;

    public ClaimController(
            ClaimantRepository claimantRepository,
            ClaimRepository claimRepository,
            UserRepository userRepository) {
        this.claimantRepository = claimantRepository;
        this.claimRepository = claimRepository;
        this.userRepository = userRepository;
    }

    @PostMapping("/claimant/profile")
    public ResponseEntity<?> createClaimantProfile(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody(required = false) CreateClaimantRequest request) {
        if (request == null || exceedsLength(request.phone(), 30) || exceedsLength(request.address(), 500)) {
            return ResponseEntity.badRequest().body(new ErrorResponse("invalid_request"));
        }

        String username = jwt.getSubject();
        if (claimantRepository.findByUserUsername(username).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new ErrorResponse("claimant_profile_already_exists"));
        }

        var user = userRepository.findByUsername(username);
        if (user.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("user_not_found"));
        }

        Claimant claimant = new Claimant();
        claimant.setUser(user.get());
        claimant.setPhone(request.phone());
        claimant.setAddress(request.address());

        try {
            Claimant savedClaimant = claimantRepository.save(claimant);
            return ResponseEntity.status(HttpStatus.CREATED).body(new ClaimantResponse(
                    savedClaimant.getClaimantId(),
                    username,
                    savedClaimant.getPhone(),
                    savedClaimant.getAddress(),
                    savedClaimant.getCreatedAt()));
        } catch (DataIntegrityViolationException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new ErrorResponse("claimant_profile_already_exists"));
        }
    }

    @PostMapping("/claimant/claims")
    public ResponseEntity<?> createClaim(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody(required = false) CreateClaimRequest request) {
        if (!isValid(request)) {
            return ResponseEntity.badRequest().body(new ErrorResponse("invalid_request"));
        }

        var claimant = claimantRepository.findByUserUsername(jwt.getSubject());
        if (claimant.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("claimant_profile_not_found"));
        }

        Claim claim = new Claim();
        claim.setClaimNumber("CLM-" + UUID.randomUUID().toString().toUpperCase(Locale.ROOT));
        claim.setClaimant(claimant.get());
        claim.setPolicyId(request.policyId());
        claim.setMarketId(request.marketId());
        claim.setClaimType(request.claimType().trim());
        claim.setStatus(ClaimStatus.SUBMITTED);
        claim.setIncidentDate(request.incidentDate());
        claim.setDescription(request.description());
        claim.setEstimatedLoss(request.estimatedLoss());
        claim.setCurrencyCode(request.currencyCode().trim().toUpperCase(Locale.ROOT));
        claim.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));

        try {
            Claim savedClaim = claimRepository.save(claim);
            return ResponseEntity.status(HttpStatus.CREATED).body(new ClaimResponse(
                    savedClaim.getClaimId(),
                    savedClaim.getClaimNumber(),
                    claimant.get().getClaimantId(),
                    savedClaim.getPolicyId(),
                    savedClaim.getMarketId(),
                    savedClaim.getClaimType(),
                    savedClaim.getStatus(),
                    savedClaim.getIncidentDate(),
                    savedClaim.getDescription(),
                    savedClaim.getEstimatedLoss(),
                    savedClaim.getCurrencyCode(),
                    savedClaim.getCreatedAt()));
        } catch (DataIntegrityViolationException exception) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorResponse("claim_could_not_be_created"));
        }
    }

    @GetMapping("/claimant/claims")
    public ResponseEntity<?> listClaims(@AuthenticationPrincipal Jwt jwt) {
        var claimant = claimantRepository.findByUserUsername(jwt.getSubject());
        if (claimant.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("claimant_profile_not_found"));
        }

        Long claimantId = claimant.get().getClaimantId();
        List<ClaimResponse> claims = claimRepository
                .findByClaimantClaimantIdOrderByCreatedAtDesc(claimantId)
                .stream()
                .map(claim -> toClaimResponse(claim, claimantId))
                .toList();
        return ResponseEntity.ok(claims);
    }

    @GetMapping("/claimant/claims/{claimNumber}")
    public ResponseEntity<?> trackClaim(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String claimNumber) {
        var claimant = claimantRepository.findByUserUsername(jwt.getSubject());
        if (claimant.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("claimant_profile_not_found"));
        }

        var claim = claimRepository.findByClaimNumberAndClaimantClaimantId(
                claimNumber, claimant.get().getClaimantId());
        if (claim.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("claim_not_found"));
        }

        Claim savedClaim = claim.get();
        return ResponseEntity.ok(new ClaimTrackingResponse(
                savedClaim.getClaimNumber(),
                savedClaim.getStatus(),
                savedClaim.getClaimType(),
                savedClaim.getIncidentDate(),
                savedClaim.getCreatedAt(),
                savedClaim.getUpdatedAt()));
    }

    private ClaimResponse toClaimResponse(Claim claim, Long claimantId) {
        return new ClaimResponse(
                claim.getClaimId(),
                claim.getClaimNumber(),
                claimantId,
                claim.getPolicyId(),
                claim.getMarketId(),
                claim.getClaimType(),
                claim.getStatus(),
                claim.getIncidentDate(),
                claim.getDescription(),
                claim.getEstimatedLoss(),
                claim.getCurrencyCode(),
                claim.getCreatedAt());
    }

    private boolean isValid(CreateClaimRequest request) {
        return request != null
                && request.policyId() != null && request.policyId() > 0
                && request.marketId() != null && request.marketId() > 0
                && !isBlank(request.claimType()) && request.claimType().trim().length() <= 30
                && request.incidentDate() != null
                && (request.estimatedLoss() == null || request.estimatedLoss().compareTo(BigDecimal.ZERO) >= 0)
                && request.currencyCode() != null && request.currencyCode().trim().matches("[A-Za-z]{3}");
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private boolean exceedsLength(String value, int maxLength) {
        return value != null && value.length() > maxLength;
    }

    public record CreateClaimantRequest(String phone, String address) {
    }

    public record ClaimantResponse(
            Long claimantId,
            String username,
            String phone,
            String address,
            LocalDateTime createdAt) {
    }

    public record CreateClaimRequest(
            Long policyId,
            Long marketId,
            String claimType,
            LocalDateTime incidentDate,
            String description,
            BigDecimal estimatedLoss,
            String currencyCode) {
    }

    public record ClaimResponse(
            Long claimId,
            String claimNumber,
            Long claimantId,
            Long policyId,
            Long marketId,
            String claimType,
            ClaimStatus status,
            LocalDateTime incidentDate,
            String description,
            BigDecimal estimatedLoss,
            String currencyCode,
            LocalDateTime createdAt) {
    }

    public record ClaimTrackingResponse(
            String claimNumber,
            ClaimStatus status,
            String claimType,
            LocalDateTime incidentDate,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
    }

    public record ErrorResponse(String error) {
    }
}
