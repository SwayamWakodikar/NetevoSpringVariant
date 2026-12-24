<div align="center">

# NetevoSpring

**A modular, multi-service Spring Boot backend for authentication, user management, and collaborative workspaces.**

[![Java](https://img.shields.io/badge/Java-27-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.0-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Maven](https://img.shields.io/badge/Maven-Multi--Module-C71A36?style=for-the-badge&logo=apachemaven&logoColor=white)](https://maven.apache.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![JWT](https://img.shields.io/badge/Auth-JJWT%200.13.0-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](https://github.com/jwtk/jjwt)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## Overview

**NetevoSpring** (`com.netevo.spring`) is a Maven multi-module microservices backend built on **Java 27** and **Spring Boot 4.1.0**. It separates core platform capabilities—stateless JWT authentication, user profile management, and multi-tenant workspace ownership—into independently deployable services backed by **PostgreSQL** (configured for Supabase).

### Key Capabilities

- **Stateless JWT Authentication** — Registration, credential login (via email or username), BCrypt password hashing, and sliding-expiration token validation using HMAC-SHA signed JWTs (`jjwt 0.13.0`).
- **Profile Management** — Protected user profile retrieval and updates with uniqueness enforcement on email and username.
- **Workspace Isolation & Ownership** — Owner-scoped workspace creation, listing, retrieval, and deletion enforced via Spring Security filters.
- **Consistent Error & Validation Handling** — Bean Validation (`jakarta.validation`) with structured JSON error payloads (`ErrorResponse`).

---

## Architecture

Each service operates independently on its own port and validates incoming `Authorization: Bearer <token>` headers statelessly against a shared Base64-encoded HMAC signing secret (`jwt.secret`).

```mermaid
flowchart LR
    Client["Client / API Consumer"]

    subgraph Services["NetevoSpring Microservices"]
        Auth["auth.service\nPort 8081"]
        User["user.service\nPort 8082"]
        Workspace["workspace.service\nPort 8083"]
        Collab["collab.service\nPort 8084"]
        Notif["notification-service\n(Scaffolded)"]
    end

    DB[("PostgreSQL / Supabase\nusers • workspaces • workspace_members • projects")]

    Client -->|"/api/auth/*"| Auth
    Client -->|"/api/user/* (Bearer JWT)"| User
    Client -->|"/api/workspace/* (Bearer JWT)"| Workspace
    Client -->|"WebSocket"| Collab

    Auth --> DB
    User --> DB
    Workspace --> DB
    Collab --> DB
```

### Module Matrix

| Module | Default Port | Responsibility | Status | Entry Point |
| :--- | :---: | :--- | :--- | :--- |
| **`auth.service`** | `8081` | User registration, login, BCrypt hashing, JWT issuance & sliding validation | Active | [`Main.java`](auth.service/src/main/java/com/netevo/spring/Main.java) |
| **`user.service`** | `8082` | Authenticated user profile retrieval & updates | Active | [`Main.java`](user.service/src/main/java/com/netevo/spring/Main.java) |
| **`workspace.service`** | `8083` | Workspace CRUD, ownership checks, membership, project & task domain models | Active (Core CRUD) | [`Main.java`](workspace.service/src/main/java/com/netevo/spring/Main.java) |
| **`collab.service`** | `8084` | Real-time collaboration & WebSocket support | In Progress | [`Main.java`](collab.service/src/main/java/com/netevo/spring/Main.java) |
| **`notification-service`** | — | Asynchronous / user notifications | Scaffolded | [`Main.java`](notification-service/src/main/java/com/netevo/spring/Main.java) |

> **Development Status Notes:**
> - In `workspace.service`, workspace creation, listing, lookup, and deletion are implemented; `PUT /api/workspace/{id}` (rename) and the `membership` / `project` submodules (`membershipController`, `MembershipService`, `project` entity) are scaffolded for upcoming iterations.
> - In `auth.service`, `RateLimitingFilter` and `TokenRevocationService` are stubbed placeholders ready for implementation.
> - `auth.service`, `user.service`, `workspace.service`, and `collab.service` all include multi-stage Dockerfiles built from the repository root. `collab.service/pom.xml` still needs `spring-boot-maven-plugin` (`repackage`) added to produce an executable fat JAR, and `infrastructure/Docker/docker-compose.yaml` is currently a placeholder.

---

## Tech Stack

| Layer | Technology | Version / Details |
| :--- | :--- | :--- |
| **Language** | Java (OpenJDK / Eclipse Temurin) | `27` |
| **Framework** | Spring Boot (Web, Data JPA, Security, Validation, Actuator) | `4.1.0` |
| **Authentication** | JJWT (`jjwt-api`, `jjwt-impl`, `jjwt-gson`) & BCrypt | `0.13.0` |
| **Database** | PostgreSQL Driver (Supabase Pooler compatible) | `42.7.13` |
| **Build Tool** | Apache Maven (Multi-module POM) | `3.10+` |
| **Containers** | Docker (Multi-stage JDK 27 build / JRE 27 runtime) | `eclipse-temurin:27` |

---

## Project Structure

```text
NetevoSpring/
├── pom.xml                                  # Parent Maven aggregator & Java 27 properties
├── auth.service/                            # Authentication & JWT issuance service (:8081)
│   ├── Dockerfile                           # Multi-stage Maven + Temurin 27 JRE image
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/netevo/spring/
│       │   ├── config/                      # BCrypt PasswordEncoder, RateLimitingFilter (stub)
│       │   ├── controller/                  # AuthController (/api/auth/*)
│       │   ├── dto/                         # Register, Login, Validate, ErrorResponse DTOs
│       │   ├── entity/                      # User JPA entity (users table)
│       │   ├── exception/                   # GlobalExceptionHandler & domain exceptions
│       │   ├── repository/                  # UserRepository
│       │   └── service/                     # AuthService, JwtService, TokenRevocationService (stub)
│       └── test/java/com/netevo/spring/     # Unit tests (AuthService, JwtService, RateLimitingFilter)
├── user.service/                            # User profile service (:8082)
│   ├── Dockerfile                           # Multi-stage Maven + Temurin 27 JRE image
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/netevo/spring/
│       │   ├── controller/                  # UserController (/api/user/*)
│       │   ├── dto/                         # UserRequest, UserResponse, PublicUserResponse, ErrorResponse
│       │   ├── entity/                      # User JPA entity
│       │   ├── exception/                   # GlobalExceptionHandler
│       │   ├── repository/                  # UserRepository
│       │   ├── security/                    # SecurityConfig, JwtAuthenticationFilter, SecurityErrorWriter
│       │   └── service/                     # UserService, JwtService
│       └── test/java/com/netevo/spring/     # Unit tests (UserService, JwtAuthenticationFilter)
├── workspace.service/                       # Workspace, membership, project & task service (:8083)
│   ├── Dockerfile                           # Multi-stage Maven + Temurin 27 JRE image
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/netevo/spring/
│       │   ├── workspace/                   # Workspace controller, service, repository, entity, DTOs
│       │   ├── membership/                  # WorkspaceMember entity, WorkspaceRole enum, DTOs & stubs
│       │   ├── project/                     # Project JPA entity
│       │   ├── task/                        # Task service
│       │   ├── security/                    # SecurityConfig, JwtAuthenticationFilter, SecurityErrorWriter
│       │   ├── service/                     # JwtService
│       │   ├── dto/                         # ErrorResponse
│       │   └── exception/                   # GlobalExceptionHandler
│       └── test/java/com/netevo/spring/     # Unit tests (MembershipService, JwtAuthenticationFilter)
├── collab.service/                          # Real-time collaboration & WebSocket service (:8084)
│   ├── Dockerfile                           # Multi-stage Maven + Temurin 27 JRE image
│   ├── pom.xml
│   └── src/main/java/com/netevo/spring/
│       ├── config/                          # SecurityConfig, WebSocketConfig
│       └── websocket/                       # EchoHandler
├── notification-service/                    # Notification microservice scaffold
│   ├── pom.xml
│   └── src/main/java/com/netevo/spring/Main.java
└── infrastructure/
    └── Docker/
        └── docker-compose.yaml              # Compose orchestration scaffold
```

---

## Getting Started

### Prerequisites

- **JDK 27** (`java -version` should report 27)
- **Apache Maven 3.10+**
- **PostgreSQL 15+** or a **Supabase** PostgreSQL project
- **Docker** *(optional, for containerized builds)*

### 1. Clone the Repository

```bash
git clone https://github.com/SwayamWakodikar/NetevoSpringVariant.git
cd NetevoSpringVariant
```

### 2. Configure Environment & Properties

Each active service reads database and JWT settings from `src/main/resources/application.properties`. Before deploying or committing changes, override sensitive values via environment variables or local profile configuration:

```properties
# Example configuration (override with environment variables in production)
server.port=8081

spring.datasource.url=jdbc:postgresql://<HOST>:5432/<DATABASE>
spring.datasource.username=<DB_USERNAME>
spring.datasource.password=<DB_PASSWORD>
spring.datasource.driver-class-name=org.postgresql.Driver

spring.jpa.hibernate.ddl-auto=update

# Must match across auth.service, user.service, and workspace.service (Base64-encoded HMAC key)
jwt.secret=<BASE64_ENCODED_256_BIT_SECRET>
```

> [!IMPORTANT]
> Never commit production database passwords or signing keys to version control. Ensure `jwt.secret` is identical across `auth.service`, `user.service`, and `workspace.service` so tokens issued by `auth.service` verify cleanly across all downstream services.

### 3. Build & Test

Build all modules from the repository root:

```bash
mvn clean compile
```

Run the unit test suites across all modules:

```bash
mvn test
```

Package runnable JARs:

```bash
mvn clean package -DskipTests
```

### 4. Run Services Locally

Start each service in a separate terminal window:

```bash
# Terminal 1 — Auth Service (http://localhost:8081)
mvn -pl auth.service spring-boot:run

# Terminal 2 — User Service (http://localhost:8082)
mvn -pl user.service spring-boot:run

# Terminal 3 — Workspace Service (http://localhost:8083)
mvn -pl workspace.service spring-boot:run

# Terminal 4 — Collab Service (http://localhost:8084)
mvn -pl collab.service spring-boot:run
```

Alternatively, run the packaged JAR directly:

```bash
java -jar auth.service/target/auth.service-1.0-SNAPSHOT.jar
```

### 5. Run with Docker

Always run `docker build` from the **repository root** (`NetevoSpring/`), because the multi-stage Dockerfiles reference the parent `pom.xml` and the service directory relative to the root context.

Build the service images:

```bash
docker build -f auth.service/Dockerfile -t auth.service .
docker build -f user.service/Dockerfile -t user.service .
docker build -f workspace.service/Dockerfile -t workspace.service .
docker build -f collab.service/Dockerfile -t collab.service .
```

> **Note:** `user.service`, `workspace.service`, and `collab.service` install the parent POM non-recursively (`mvn -B -N -f pom.xml install`) before building the target module directly (`mvn -B -f <service>/pom.xml package -DskipTests`), so Maven does not fail on sibling modules that are not copied into the build stage.

Run a container (example for `auth.service` on port `8081`; repeat with `8082` for `user.service`, `8083` for `workspace.service`, or `8084` for `collab.service`):

```bash
docker run -d --name auth-service -p 8081:8081 \
  -e SPRING_DATASOURCE_URL="jdbc:postgresql://<HOST>:5432/<DATABASE>" \
  -e SPRING_DATASOURCE_USERNAME="<DB_USERNAME>" \
  -e SPRING_DATASOURCE_PASSWORD="<DB_PASSWORD>" \
  -e JWT_SECRET="<BASE64_ENCODED_256_BIT_SECRET>" \
  auth.service
```

Check container logs:

```bash
docker logs -f auth-service
```

*(Before running `collab.service` in Docker, add `spring-boot-maven-plugin` with the `repackage` goal to `collab.service/pom.xml` so the generated JAR is executable.)*

---

## API Reference

All protected endpoints require a valid JWT passed via the `Authorization` header:

```http
Authorization: Bearer <jwt_token>
```

### Auth Service (`:8081`) — `/api/auth`

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/auth/health` | Public | Service health check (`"In Good Condition"`) |
| `POST` | `/api/auth/register` | Public | Register a new user and return a JWT |
| `POST` | `/api/auth/login` | Public | Authenticate by email or username and return a Bearer JWT |
| `POST` | `/api/auth/validate` | Public | Verify a JWT and issue a refreshed token (sliding expiration) |

<details>
<summary><strong>Request & Response Examples — Auth Service</strong></summary>

#### `POST /api/auth/register`

Validation rules:
- `email`: Required, valid email format, max 254 characters
- `username`: Required, 3–30 characters, matches `^[a-zA-Z0-9._-]+$`
- `password`: Required, 8–72 characters

```json
// Request
{
  "email": "jane.doe@example.com",
  "username": "jane_doe",
  "password": "strongPassword123"
}

// Response (200 OK)
{
  "token": "eyJhbGciOiJIUzI1NiJ9..."
}
```

#### `POST /api/auth/login`

`identity` accepts either the registered `email` or `username`.

```json
// Request
{
  "identity": "jane_doe",
  "password": "strongPassword123"
}

// Response (200 OK)
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "token_type": "Bearer"
}
```

#### `POST /api/auth/validate`

```json
// Request
{
  "token": "eyJhbGciOiJIUzI1NiJ9..."
}

// Response (200 OK)
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "token_type": "Bearer"
}
```

</details>

---

### User Service (`:8082`) — `/api/user`

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/user/health` | Public | Service health check (`"Good Health"`) |
| `GET` | `/api/user/me` | Bearer JWT | Fetch the authenticated user's profile |
| `PUT` | `/api/user/me` | Bearer JWT | Update the authenticated user's email and username |
| `GET` | `/api/user/{id}` | Bearer JWT | Fetch a user profile by UUID |

<details>
<summary><strong>Request & Response Examples — User Service</strong></summary>

#### `GET /api/user/me`

```json
// Response (200 OK)
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "jane.doe@example.com",
  "username": "jane_doe"
}
```

#### `PUT /api/user/me`

```json
// Request
{
  "updateEmail": "jane.updated@example.com",
  "updateUsername": "jane_updated"
}

// Response (200 OK)
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "jane.updated@example.com",
  "username": "jane_updated"
}
```

</details>

---

### Workspace Service (`:8083`) — `/api/workspace`

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/workspace/health` | Public | Service health check (`"Working"`) |
| `POST` | `/api/workspace` | Bearer JWT | Create a workspace owned by the authenticated user |
| `GET` | `/api/workspace` | Bearer JWT | List all workspaces owned by the authenticated user |
| `GET` | `/api/workspace/{id}` | Bearer JWT | Get workspace details (owner-only access) |
| `PUT` | `/api/workspace/{id}` | Bearer JWT | Rename workspace *(pending implementation)* |
| `DELETE` | `/api/workspace/{id}` | Bearer JWT | Delete a workspace (owner-only, returns `204 No Content`) |

<details>
<summary><strong>Request & Response Examples — Workspace Service</strong></summary>

#### `POST /api/workspace`

```json
// Request
{
  "workspaceName": "Engineering Core"
}

// Response (200 OK)
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "workspaceName": "Engineering Core",
  "ownerId": "550e8400-e29b-41d4-a716-446655440000",
  "createdAt": "2026-12-16T18:00:00Z"
}
```

</details>

---

### Standard Error Payload

Validation and domain exceptions in `auth.service` return a unified `ErrorResponse` JSON structure:

```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "timestamp": "2026-12-16T18:05:00Z",
  "fieldErrors": {
    "email": "Invalid email format"
  }
}
```

---

## Database Schema

Hibernate JPA (`spring.jpa.hibernate.ddl-auto=update`) manages the following PostgreSQL tables:

| Table | Primary Key | Key Columns |
| :--- | :--- | :--- |
| `users` | `id` (`UUID`) | `email` (unique), `username` (unique), `password` (BCrypt), `created_at` |
| `workspaces` | `id` (`UUID`) | `owner_id` (`UUID`), `name`, `created_at` |
| `workspace_members` | `(workspace_id, user_id)` | `role` (`OWNER` \| `MEMBER` \| `ADMIN`), `joined_at` |
| `projects` | `id` (`UUID`) | `workspace_id` (`UUID`), `created_by` (`UUID`), `name`, `description`, `created_at` |

---

## Roadmap

- [ ] Implement `PUT /api/workspace/{id}` workspace renaming
- [ ] Complete `membership` (`WorkspaceMember` management & RBAC with `WorkspaceRole`) and `project` endpoints in `workspace.service`
- [ ] Implement `RateLimitingFilter` and `TokenRevocationService` in `auth.service`
- [ ] Build out `notification-service` with Spring Boot
- [x] Add multi-stage Dockerfiles for `user.service`, `workspace.service`, and `collab.service`
- [ ] Add `spring-boot-maven-plugin` (`repackage`) to `collab.service/pom.xml` and expand WebSocket collaboration handlers
- [ ] Finalize `docker-compose.yaml` for one-command local orchestration
- [ ] Externalize secrets via `.env` / Spring profiles
