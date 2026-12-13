# Nginx and frontend integration

[Back to documentation index](README.md)

Nginx terminates HTTPS, serves the compiled single-page application and forwards approved API requests to the backend. SPA routing requires an appropriate fallback to the frontend entry point. The frontend uses `/api` as a relative API base.

For local frontend development, Vite can proxy `/api` to an authorized development backend. Use credentials supplied through the approved onboarding channel and environment variables, never committed source. Preserve certificate verification and follow the project's frontend development instructions.

An infrastructure access gate is separate from application authentication. CORS is not an authorization mechanism. The live virtual host, route policy and access configuration are maintained internally.
