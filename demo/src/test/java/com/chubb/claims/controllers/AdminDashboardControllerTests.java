package com.chubb.claims.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.chubb.claims.entities.ClaimStatus;
import com.chubb.claims.entities.User;
import com.chubb.claims.repositories.ClaimRepository;
import com.chubb.claims.repositories.ClaimStatusCount;
import com.chubb.claims.repositories.UserRepository;

class AdminDashboardControllerTests {

    private ClaimRepository claimRepository;
    private UserRepository userRepository;
    private AdminDashboardController controller;

    @BeforeEach
    void setUp() {
        claimRepository = mock(ClaimRepository.class);
        userRepository = mock(UserRepository.class);
        controller = new AdminDashboardController(claimRepository, userRepository);
    }

    @Test
    void returnsLiveTotalsAndEveryClaimStatusIncludingEmptyStatuses() {
        ClaimStatusCount submitted = mock(ClaimStatusCount.class);
        when(submitted.getStatus()).thenReturn(ClaimStatus.SUBMITTED);
        when(submitted.getCount()).thenReturn(3L);
        when(claimRepository.countClaimsByStatus()).thenReturn(List.of(submitted));
        when(claimRepository.count()).thenReturn(3L);
        when(userRepository.countByRole("claimants")).thenReturn(4L);
        when(userRepository.countByRole("claims_staff")).thenReturn(2L);
        when(userRepository.countByRole("NORMAL")).thenReturn(8L);

        AdminDashboardController.DashboardSummary summary = controller.getSummary();

        assertEquals(3L, summary.totalClaims());
        assertEquals(4L, summary.totalClaimants());
        assertEquals(2L, summary.totalStaff());
        assertEquals(8L, summary.totalNormalUsers());
        assertEquals(ClaimStatus.values().length, summary.claimsByStatus().size());
        assertEquals(3L, summary.claimsByStatus().get(0).count());
        assertEquals(0L, summary.claimsByStatus().get(1).count());
    }

    @Test
    void returnsOnlySafeUserDetailsForTheRequestedRole() {
        User user = User.builder()
                .userId(7L)
                .username("alex")
                .email("alex@example.com")
                .firstName("Alex")
                .lastName("Morgan")
                .role("claims_staff")
                .status("ACTIVE")
                .passwordHash("must-not-be-returned")
                .build();
        when(userRepository.findByRoleOrderByUsernameAsc("claims_staff")).thenReturn(List.of(user));

        var response = controller.getUsersByRole("claims_staff");

        assertEquals(200, response.getStatusCode().value());
        @SuppressWarnings("unchecked")
        List<AdminDashboardController.AdminUserSummary> users =
                (List<AdminDashboardController.AdminUserSummary>) response.getBody();
        assertEquals(1, users.size());
        assertEquals("alex", users.get(0).username());
        assertEquals("alex@example.com", users.get(0).email());
        assertEquals("claims_staff", users.get(0).role());
    }

    @Test
    void rejectsUnsupportedRolesWithoutQueryingUsers() {
        var response = controller.getUsersByRole("ADMIN");

        assertEquals(400, response.getStatusCode().value());
        assertEquals(
                "invalid_role",
                assertInstanceOf(AdminDashboardController.ErrorResponse.class, response.getBody()).error());
        verify(userRepository, never()).findByRoleOrderByUsernameAsc("ADMIN");
    }
}
