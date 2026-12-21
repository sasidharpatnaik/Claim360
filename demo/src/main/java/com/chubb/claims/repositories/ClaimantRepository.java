package com.chubb.claims.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.chubb.claims.entities.Claimant;

public interface ClaimantRepository extends JpaRepository<Claimant, Long> {
    Optional<Claimant> findByUserUsername(String username);
}
