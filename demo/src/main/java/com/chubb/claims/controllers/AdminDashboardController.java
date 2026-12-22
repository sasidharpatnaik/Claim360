package com.chubb.claims.controllers;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.chubb.claims.entities.ClaimStatus;
import com.chubb.claims.repositories.ClaimRepository;
import com.chubb.claims.repositories.ClaimStatusCount;
import com.chubb.claims.repositories.UserRepository;

@RestController
public class AdminDashboardController {

    private final ClaimRepository claimRepository;
    private final UserRepository userRepository;

    public AdminDashboardController(ClaimRepository claimRepository, UserRepository userRepository) {
        this.claimRepository = claimRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/admin/dashboard/summary")
    public DashboardSummary getSummary() {
        Map<ClaimStatus, ClaimStatusCount> claimCounts = claimRepository.countClaimsByStatus()
                .stream()
                .collect(Collectors.toMap(ClaimStatusCount::getStatus, Function.identity()));
        List<ClaimStatusSummary> claimsByStatus = Arrays.stream(ClaimStatus.values())
                .map(status -> new ClaimStatusSummary(
                        status,
                        claimCounts.containsKey(status) ? claimCounts.get(status).getCount() : 0L))
                .toList();

        return new DashboardSummary(
                claimRepository.count(),
                userRepository.countByRole("claimants"),
                userRepository.countByRole("claims_staff"),
                userRepository.countByRole("NORMAL"),
                claimsByStatus);
    }

    @GetMapping("/admin/users")
    public ResponseEntity<?> getUsersByRole(@RequestParam String role) {
        if (!isSupportedUserRole(role)) {
            return ResponseEntity.badRequest().body(new ErrorResponse("invalid_role"));
        }

        List<AdminUserSummary> users = userRepository.findByRoleOrderByUsernameAsc(role)
                .stream()
                .map(user -> new AdminUserSummary(
                        user.getUserId(),
                        user.getUsername(),
                        user.getEmail(),
                        user.getFirstName(),
                        user.getLastName(),
                        user.getRole(),
                        user.getStatus()))
                .toList();
        return ResponseEntity.ok(users);
    }

    private boolean isSupportedUserRole(String role) {
        return "claimants".equals(role) || "claims_staff".equals(role) || "NORMAL".equals(role);
    }

    public record ClaimStatusSummary(ClaimStatus status, long count) {
    }

    public record AdminUserSummary(
            Long userId,
            String username,
            String email,
            String firstName,
            String lastName,
            String role,
            String status) {
    }

    public record ErrorResponse(String error) {
    }

    public record DashboardSummary(
            long totalClaims,
            long totalClaimants,
            long totalStaff,
            long totalNormalUsers,
            List<ClaimStatusSummary> claimsByStatus) {
    }
}
