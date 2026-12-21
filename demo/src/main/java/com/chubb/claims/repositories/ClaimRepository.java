package com.chubb.claims.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;

import com.chubb.claims.entities.Claim;
import java.util.List;
import java.util.Optional;

public interface ClaimRepository extends JpaRepository<Claim, Long> {
    @EntityGraph(attributePaths = "claimant")
    Optional<Claim> findByClaimNumber(String claimNumber);

    @EntityGraph(attributePaths = "claimant")
    List<Claim> findAllByOrderByCreatedAtDesc();

    List<Claim> findByClaimantClaimantIdOrderByCreatedAtDesc(Long claimantId);

    Optional<Claim> findByClaimNumberAndClaimantClaimantId(String claimNumber, Long claimantId);

    List<Claim> findByStatus(String status);

    boolean existsByClaimNumber(String claimNumber);

}
