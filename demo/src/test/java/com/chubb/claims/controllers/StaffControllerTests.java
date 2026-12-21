package com.chubb.claims.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.chubb.claims.entities.Claim;
import com.chubb.claims.entities.ClaimStatus;
import com.chubb.claims.entities.Claimant;
import com.chubb.claims.repositories.ClaimRepository;

class StaffControllerTests {

    private ClaimRepository claimRepository;
    private StaffController staffController;

    @BeforeEach
    void setUp() {
        claimRepository = org.mockito.Mockito.mock(ClaimRepository.class);
        staffController = new StaffController(claimRepository);
        when(claimRepository.save(any(Claim.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void allowsClaimsToProgressThroughReviewAndSettlement() {
        Claim claim = claimWithStatus(ClaimStatus.SUBMITTED);
        when(claimRepository.findByClaimNumber(claim.getClaimNumber()))
                .thenReturn(Optional.of(claim));

        assertStatusUpdate(claim, ClaimStatus.UNDER_REVIEW);
        assertStatusUpdate(claim, ClaimStatus.APPROVED);
        assertStatusUpdate(claim, ClaimStatus.SETTLED);
    }

    @Test
    void allowsRejectionAfterReview() {
        Claim claim = claimWithStatus(ClaimStatus.UNDER_REVIEW);
        when(claimRepository.findByClaimNumber(claim.getClaimNumber()))
                .thenReturn(Optional.of(claim));

        ResponseEntity<?> response = staffController.updateClaimStatus(
                claim.getClaimNumber(),
                new StaffController.UpdateClaimStatusRequest(ClaimStatus.REJECTED));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(ClaimStatus.REJECTED, claim.getStatus());
    }

    @Test
    void rejectsSkippingTheReviewWorkflow() {
        Claim claim = claimWithStatus(ClaimStatus.SUBMITTED);
        when(claimRepository.findByClaimNumber(claim.getClaimNumber()))
                .thenReturn(Optional.of(claim));

        ResponseEntity<?> response = staffController.updateClaimStatus(
                claim.getClaimNumber(),
                new StaffController.UpdateClaimStatusRequest(ClaimStatus.SETTLED));

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals(ClaimStatus.SUBMITTED, claim.getStatus());
        verify(claimRepository, never()).save(any(Claim.class));
    }

    private void assertStatusUpdate(Claim claim, ClaimStatus status) {
        ResponseEntity<?> response = staffController.updateClaimStatus(
                claim.getClaimNumber(),
                new StaffController.UpdateClaimStatusRequest(status));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        StaffController.StaffClaimResponse body =
                assertInstanceOf(StaffController.StaffClaimResponse.class, response.getBody());
        assertEquals(status, body.status());
    }

    private Claim claimWithStatus(ClaimStatus status) {
        Claimant claimant = new Claimant();
        claimant.setClaimantId(42L);

        Claim claim = new Claim();
        claim.setClaimNumber("CLM-test");
        claim.setClaimant(claimant);
        claim.setStatus(status);
        return claim;
    }
}
