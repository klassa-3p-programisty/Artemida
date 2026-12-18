# Nginx and frontend integration

[Back to documentation index](README.md)

Nginx terminates HTTPS, serves the compiled single-page application and forwards approved API requests to the backend. SPA routing requires an appropriate fallback to the frontend entry point. The frontend uses `/api` as a relative API base.

The checked-in [virtual host example](configs/nginx-artemida.conf) permits only `/api/auth`, `/api/dashboard`, `/api/notifications`, `/api/calendar`, `/api/classes` and `/api/subjects` (with a following slash or end of path). It removes the `/api/` prefix before forwarding to the backend. Thus `/api/calendar/events` reaches `/calendar/events`, and `/api/subjects?classId=1` reaches `/subjects?classId=1`, with the original query string preserved. Keep the restricted allowlist and the catch-all 403 rules; do not substitute a general `/api/` proxy. Nginx Basic Auth and the application's session/role checks remain independent requirements.

Calendar and BE-012 deployment require the authorized infrastructure operator to merge the `calendar|classes|subjects` allowlist additions into the maintained virtual host, validate it with `nginx -t`, and reload it through the existing deployment procedure. Updating the backend alone does not enable its browser-facing routes. Repository changes do not change or reload the live VPS.

Swagger UI is direct backend `/api`, exposed by the proxy at `/docs/` (`/docs` redirects there). OpenAPI JSON is `/api-json` on both origins. These routes retain the Basic Auth gate. The host forwards `X-Forwarded-Proto` on both Swagger paths; the backend selects same-origin server `/api` behind Nginx and `/` for direct requests, so Try it out uses the correct API prefix. `/api/api` is denied, not a Swagger URL. On the recorded host use `https://artemida.mooo.com/docs/` and `https://artemida.mooo.com/api-json`; local backend defaults are `http://localhost:3000/api` and `http://localhost:3000/api-json`.

The committed Calendar integration suite can exercise the HTTPS virtual host using an isolated local Nginx binary, temporary certificate/auth files and loopback ports. It checks a session-authenticated Calendar response, both Swagger/schema routes, missing Basic Auth, missing application session and rejected unapproved routes. See [the implementation report](../backend/calendar-implementation.md) for reproduction and results. Local verification does not establish that the maintained live VPS configuration has been updated; that remains a deployment requirement.

For local frontend development, Vite can proxy `/api` to an authorized development backend. Use credentials supplied through the approved onboarding channel and environment variables, never committed source. Preserve certificate verification and follow the project's frontend development instructions.

An infrastructure access gate is separate from application authentication. CORS is not an authorization mechanism. The live virtual host, route policy and access configuration are maintained internally.
