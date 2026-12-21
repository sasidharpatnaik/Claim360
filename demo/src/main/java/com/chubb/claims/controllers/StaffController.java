package com.chubb.claims.controllers;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.chubb.claims.entities.Claim;
import com.chubb.claims.entities.ClaimStatus;
import com.chubb.claims.repositories.ClaimRepository;

@RestController
@RequestMapping("/staff/claims")
public class StaffController {

    private final ClaimRepository claimRepository;

    public StaffController(ClaimRepository claimRepository) {
        this.claimRepository = claimRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<StaffClaimResponse> listClaims() {
        return claimRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/{claimNumber}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getClaim(@PathVariable String claimNumber) {
        return claimRepository.findByClaimNumber(claimNumber)
                .<ResponseEntity<?>>map(claim -> ResponseEntity.ok(toResponse(claim)))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(new ErrorResponse("claim_not_found")));
    }

    @PatchMapping("/{claimNumber}/status")
    @Transactional
    public ResponseEntity<?> updateClaimStatus(
            @PathVariable String claimNumber,
            @RequestBody(required = false) UpdateClaimStatusRequest request) {
        if (request == null || request.status() == null) {
            return ResponseEntity.badRequest().body(new ErrorResponse("invalid_request"));
        }

        Optional<Claim> claimResult = claimRepository.findByClaimNumber(claimNumber);
        if (claimResult.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse("claim_not_found"));
        }

        Claim claim = claimResult.get();
        if (!canTransitionTo(claim.getStatus(), request.status())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new ErrorResponse("invalid_status_transition"));
        }

        claim.setStatus(request.status());
        return ResponseEntity.ok(toResponse(claimRepository.save(claim)));
    }

    private boolean canTransitionTo(ClaimStatus current, ClaimStatus next) {
        return switch (current) {
            case SUBMITTED -> next == ClaimStatus.UNDER_REVIEW;
            case UNDER_REVIEW -> next == ClaimStatus.APPROVED || next == ClaimStatus.REJECTED;
            case APPROVED -> next == ClaimStatus.SETTLED;
            default -> false;
        };
    }

    private StaffClaimResponse toResponse(Claim claim) {
        return new StaffClaimResponse(
                claim.getClaimId(),
                claim.getClaimNumber(),
                claim.getClaimant().getClaimantId(),
                claim.getPolicyId(),
                claim.getMarketId(),
                claim.getClaimType(),
                claim.getStatus(),
                claim.getIncidentDate(),
                claim.getDescription(),
                claim.getEstimatedLoss(),
                claim.getCurrencyCode(),
                claim.getCreatedAt(),
                claim.getUpdatedAt());
    }

    public record UpdateClaimStatusRequest(ClaimStatus status) {
    }

    public record StaffClaimResponse(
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
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
    }

    public record ErrorResponse(String error) {
    }
}
