package com.chubb.claims.entities;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Table(
    name = "claims",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_claims_claim_number",
            columnNames = "claim_number"
        )
    }
)
public class Claim {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "claim_id")
    private Long claimId;

    @Column(
        name = "claim_number",
        length = 50,
        nullable = false,
        unique = true
    )
    private String claimNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
        name = "claimant_id",
        nullable = false,
        foreignKey = @ForeignKey(name = "fk_claim_claimant")
    )
    private Claimant claimant;

    @Column(name = "policy_id", nullable = false)
    private Long policyId;

    @Column(name = "market_id", nullable = false)
    private Long marketId;

    @Column(name = "claim_type", length = 30, nullable = false)
    private String claimType;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 40, nullable = false)
    @Builder.Default
    private ClaimStatus status = ClaimStatus.SUBMITTED;

    @Column(name = "incident_date", nullable = false)
    private LocalDateTime incidentDate;

    @Column(name = "description", columnDefinition = "VARCHAR(MAX)")
    private String description;

    @Column(name = "estimated_loss", precision = 19, scale = 4)
    private BigDecimal estimatedLoss;

    @Column(name = "currency_code", length = 3, nullable = false)
    private String currencyCode;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now(ZoneOffset.UTC);
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now(ZoneOffset.UTC);
    }

}
