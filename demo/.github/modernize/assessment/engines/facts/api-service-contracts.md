# API & Service Communication Contracts

Claims 360 exposes versionless synchronous REST endpoints for authentication, claimant claims, staff claim review, administration, and policy RAG. The API calls SQL Server and a local Ollama service synchronously.

## Service Catalog

| Service | Port | Category | Purpose |
|---|---:|---|---|
| Claims 360 API (`demo` Maven module) | 8081 | API Layer | Authentication, role management, claimant and staff claim workflows, and policy RAG |
| Ollama (external dependency) | 11434 | Infrastructure | Generates embeddings and RAG responses |
| SQL Server (external dependency) | 1433 | Infrastructure | Persists users and claims and stores/searches document vectors |

The repository contains one Maven application. Ollama and SQL Server are configured as external dependencies; no Docker Compose service definitions are present.

## API Endpoints Inventory

All paths are relative to the Claims 360 API root. The API does not use URL or header versioning. Protected endpoints return 401 for missing or invalid JWTs and 403 when the caller's role is not permitted.

| Service / Controller | Method | Path | Request Type | Response Type |
|---|---|---|---|---|
| AuthController | POST | `/auth/token` | `TokenRequest` body | `TokenResponse` (200); `ErrorResponse` (400, 401) |
| UserController | POST | `/auth/register` | `RegisterRequest` body | `RegisterResponse` (201); `ErrorResponse` (400, 409) |
| UserController | GET | `/admin/profile` | None | `ProfileResponse` (200) |
| UserController | PUT | `/admin/users/{userId}/role` | `userId` path; `ChangeRoleRequest` body | `RegisterResponse` (200); `ErrorResponse` (400, 404) |
| UserController | GET | `/claimant/profile` | None | `ProfileResponse` (200) |
| ClaimController | POST | `/claimant/profile` | `CreateClaimantRequest` body | `ClaimantResponse` (201); `ErrorResponse` (400, 404, 409) |
| ClaimController | POST | `/claimant/claims` | `CreateClaimRequest` body | `ClaimResponse` (201); `ErrorResponse` (400, 404, 409) |
| ClaimController | GET | `/claimant/claims` | None | List of `ClaimResponse` (200); `ErrorResponse` (404) |
| ClaimController | GET | `/claimant/claims/{claimNumber}` | `claimNumber` path | `ClaimTrackingResponse` (200); `ErrorResponse` (404) |
| UserController | GET | `/staff/profile` | None | `ProfileResponse` (200) |
| StaffController | GET | `/staff/claims` | None | List of `StaffClaimResponse` (200) |
| StaffController | GET | `/staff/claims/{claimNumber}` | `claimNumber` path | `StaffClaimResponse` (200); `ErrorResponse` (404) |
| StaffController | PATCH | `/staff/claims/{claimNumber}/status` | `claimNumber` path; `UpdateClaimStatusRequest` body | `StaffClaimResponse` (200); `ErrorResponse` (400, 404, 409) |
| RagController | POST | `/api/rag/ingest` | `Map<String, String>` body with `text` | Text response (200) |
| RagController | POST | `/api/rag/ask` | `Map<String, String>` body with `question` | Text response (200) |

For staff status updates, allowed transitions are `SUBMITTED` → `UNDER_REVIEW` → `APPROVED` or `REJECTED`, and `APPROVED` → `SETTLED`. Invalid transitions return 409. RAG endpoints can also return framework error responses when an underlying model or database call fails.

## Management & Observability Endpoints

| Service | Endpoint | Custom Metrics |
|---|---|---|
| Claims 360 API | None configured | None found; Actuator and custom metrics are not configured |

## DTOs & Contracts

| API area | Request contracts | Response contracts |
|---|---|---|
| Authentication | `AuthController.TokenRequest` | `AuthController.TokenResponse`, `AuthController.ErrorResponse` |
| Registration and roles | `UserController.RegisterRequest`, `UserController.ChangeRoleRequest` | `UserController.RegisterResponse`, `UserController.ProfileResponse`, `UserController.ErrorResponse` |
| Claimant profile and claims | `ClaimController.CreateClaimantRequest`, `ClaimController.CreateClaimRequest` | `ClaimController.ClaimantResponse`, `ClaimController.ClaimResponse`, `ClaimController.ClaimTrackingResponse`, `ClaimController.ErrorResponse` |
| Staff claim review | `StaffController.UpdateClaimStatusRequest` | `StaffController.StaffClaimResponse`, `StaffController.ErrorResponse` |
| RAG | `Map<String, String>` request bodies | Plain text responses |

Named request and response DTOs are Java records and are immutable. RAG currently uses string-keyed maps rather than dedicated request records. `Claim`, `Claimant`, and `User` are service-level entities; `ClaimStatus` is the status enum. Spring MVC uses Jackson serialization. No OpenAPI/Swagger, protobuf, or GraphQL contracts were found.

## Communication Patterns

- Client-to-API communication is synchronous REST over HTTP. Controllers call local services and Spring Data repositories synchronously.
- RAG ingestion chunks document text, requests an embedding from Ollama, and writes the vector to SQL Server. RAG questions request an embedding, search SQL Server with vector distance, then call Ollama chat when matching content is found. If no results are found, the API returns a no-relevant-information response.
- Claim, user, and claimant persistence uses Spring Data JPA with the Microsoft SQL Server JDBC driver. Vector insert/search queries are native SQL.
- Ollama and SQL Server are accessed using configured local service URLs; there is no service discovery, message broker, or API gateway in the repository.
- No explicit retry, circuit-breaker, or fallback policy is configured for Ollama or SQL Server calls. Errors propagate through the request path.
- Authentication uses stateless bearer JWTs. `/auth/token` and `/auth/register` are public; other requests require a valid token. Authorization is role-based: `/admin/**` and `/api/rag/ingest` require `ADMIN`; `/claimant/**` requires `claimants`; `/staff/**` requires `claims_staff`; `/api/rag/ask` permits `claims_staff` and `claimants` (not `ADMIN`). The JWT roles claim is mapped to Spring Security roles.
- The API does not configure inbound HTTPS/TLS. SQL Server connectivity is configured with encryption enabled and server-certificate trust enabled.

## Service Technology Matrix

| Service | Web | Data Access | Discovery | Gateway | Actuator | Cache | Metrics |
|---|---|---|---|---|---|---|---|
| Claims 360 API | Spring MVC | Spring Data JPA, SQL Server JDBC | None | None | None | None | None |
| Ollama (external) | HTTP API | N/A | Direct local URL | None | N/A | N/A | Not configured |
| SQL Server (external) | N/A | SQL Server | Direct JDBC URL | None | N/A | N/A | Not configured |

## Service Communication Sequence

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Client as "API Client"
    participant Security as "Spring Security"
    participant RagController as "RAG Controller"
    participant RagService as "RAG Service"
    participant EmbeddingService as "Embedding Service"
    participant Ollama as "Ollama"
    participant DocumentRepository as "Document Repository"
    participant SQLServer as "SQL Server"

    Client->>Security: POST /api/rag/ask with bearer JWT
    alt Missing or invalid JWT
        Security-->>Client: 401 Unauthorized
    else Authenticated role is not permitted
        Security-->>Client: 403 Forbidden
    else Claimant or claims staff role
        Security->>RagController: Forward authorized request
        RagController->>RagService: askQuestion(question)
        RagService->>EmbeddingService: Generate query embedding
        EmbeddingService->>Ollama: Request embedding
        Ollama-->>EmbeddingService: 768-dimensional vector
        EmbeddingService-->>RagService: Return vector
        RagService->>DocumentRepository: Search similar documents
        DocumentRepository->>SQLServer: Execute VECTOR_DISTANCE query
        SQLServer-->>DocumentRepository: Matching document content
        DocumentRepository-->>RagService: Search results
        alt No matching documents
            RagService-->>RagController: No relevant information found
        else Matching documents found
            RagService->>Ollama: Generate answer from context and question
            Ollama-->>RagService: Answer text
            RagService-->>RagController: Return answer
        end
        RagController-->>Client: 200 text response
    end
```
