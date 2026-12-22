package com.chubb.claims.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;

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

    @Query("select c.status as status, count(c) as count from Claim c group by c.status")
    List<ClaimStatusCount> countClaimsByStatus();

    List<Claim> findByStatus(String status);

    boolean existsByClaimNumber(String claimNumber);

}
