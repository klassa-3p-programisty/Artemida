# Server architecture

[Back to documentation index](README.md)

ARTEMIDA uses a React/Vite frontend, a NestJS backend with Prisma, PostgreSQL for persistent application data and Redis for sessions. Nginx serves static frontend assets and proxies API requests over HTTPS. Docker builds the application and runs backend infrastructure services. Releases are initiated manually by authorized operators.

```mermaid
flowchart LR
    Browser -->|HTTPS| N[Nginx]
    N --> F[React frontend]
    N --> B[NestJS API]
    B --> P[(PostgreSQL)]
    B --> R[(Redis)]
    G[Git source] --> D[Manual deployment]
    D --> F
    D --> B
```

Frontend assets and backend runtime are separate release artifacts. Database data is independent of the replaceable backend container. This diagram is conceptual; it does not describe the live network or host inventory.
