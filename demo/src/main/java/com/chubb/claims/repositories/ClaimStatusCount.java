package com.chubb.claims.repositories;

import com.chubb.claims.entities.ClaimStatus;

public interface ClaimStatusCount {
    ClaimStatus getStatus();

    Long getCount();
}
