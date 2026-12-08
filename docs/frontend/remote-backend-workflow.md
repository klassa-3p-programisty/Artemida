# ARTEMIDA Frontend — Remote Backend Workflow

## 1. Overview

Frontend developers can use the remote development backend without installing PostgreSQL, Redis or NestJS locally.

| Service | Address |
|---|---|
| Development server | https://artemida.mooo.com |
| Backend API | https://artemida.mooo.com/api |
| Swagger | https://artemida.mooo.com/docs |
| Health check | https://artemida.mooo.com/api/health |
| Local frontend | http://localhost:5178 |
| Authentication | Session cookies |
| Server protection | Nginx Basic Auth |

## 2. Install dependencies

From the repository root:

```bash
cd Frontend
npm ci
```

## 3. Environment variables

Create a `.env` file in the `Frontend` directory:

```dotenv
VITE_BACKEND_URL=/api
```

Use the relative `/api` path, not the remote hostname. Direct cross-origin requests can fail because of CORS, Basic Auth and session-cookie restrictions. Restart Vite after changing environment variables. Add the same non-secret setting to `.env.example`.

## 4. Configure Vite Proxy

Open `Frontend/vite.config.js` and use the following configuration. Preserve any additional project-specific plugins or settings.

```javascript
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
    plugins: [react()],
    server: {
        host: 'localhost',
        port: 5178,
        strictPort: true,
        proxy: {
            '/api': {
                target: 'https://artemida.mooo.com',
                changeOrigin: true,
                secure: true,
                auth: process.env.DEV_PROXY_USER + ':' + process.env.DEV_PROXY_PASSWORD,
                cookieDomainRewrite: '',
            },
        },
    },
})
```

| Option | Purpose |
|---|---|
| `host` | Restricts the development server to localhost |
| `port` | Local development port |
| `strictPort` | Prevents automatic port changes |
| `proxy` | Forwards matching API requests |
| `target` | Remote HTTPS server |
| `changeOrigin` | Sets the upstream Host header |
| `secure` | Keeps upstream TLS certificate verification enabled |
| `auth` | Supplies upstream Basic Auth credentials |
| `cookieDomainRewrite` | Removes an explicit cookie Domain attribute if present |

Do not remove the `/api` prefix in the proxy: Nginx handles that rewrite.

## 5. Start the development server

Request individual Basic Auth credentials from the server administrator. These are separate from ARTEMIDA application credentials.

### Windows — PowerShell

Run in the Frontend directory:

```powershell
$env:VITE_BACKEND_URL = "/api"
$env:DEV_PROXY_USER = Read-Host "Basic Auth username"
$env:DEV_PROXY_PASSWORD = Read-Host "Basic Auth password" -MaskInput
npm run dev
```

`-MaskInput` requires PowerShell 7.2 or later. For older Windows PowerShell versions, use:

```powershell
$secret = Read-Host "Basic Auth password" -AsSecureString
$env:DEV_PROXY_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
Remove-Variable secret
npm run dev
```

Set the username and API URL first, as above.

### Linux / macOS — Bash

```bash
export VITE_BACKEND_URL=/api
read -rp "Basic Auth username: " DEV_PROXY_USER
read -rsp "Basic Auth password: " DEV_PROXY_PASSWORD
echo
export DEV_PROXY_USER DEV_PROXY_PASSWORD
npm run dev
```

Enter credentials when prompted, not in the command itself. Environment variables are inherited by the Vite process and must be set again in a new terminal session. Stop any previous Vite process with Ctrl+C before restarting.

## 6. Verify connectivity

Open http://localhost:5178/api/health. Expect HTTP 200 and a JSON response containing the backend health status. HTML from React or a router warning indicates that the proxy is not intercepting the request.

Then open http://localhost:5178/login and sign in using a separate ARTEMIDA test account.

In DevTools > Network, the login request should be `POST http://localhost:5178/api/auth/login`, not a direct request to the remote domain.

## 7. Request architecture

```text
React (localhost:5178)
    | /api/* (same-origin)
    v
Vite Proxy (adds Basic Auth)
    | HTTPS
    v
Nginx (artemida.mooo.com)
    | rewrites API paths
    v
NestJS (127.0.0.1:3000)
    +-- PostgreSQL
    +-- Redis
```

Vite Proxy is used only during local development. In the deployed static frontend, Nginx handles `/api/*` directly.

## 8. API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Current session |
| POST | `/api/auth/change-password` | Change password |
| GET | `/api/dashboard` | Dashboard |
| GET | `/api/notifications` | Notifications |
| PATCH | `/api/notifications/:id/read` | Mark notification as read |
| PATCH | `/api/notifications/archive` | Archive notifications |
| PATCH | `/api/notifications/:id/archive` | Archive one notification |

Some endpoints are still under development. `/api/create` is intentionally blocked by Nginx. Consult Swagger for current request and response contracts.

## 9. API request examples

### Login

```javascript
const response = await fetch(
    import.meta.env.VITE_BACKEND_URL + '/auth/login',
    {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password }),
    }
);

const data = await response.json().catch(() => null);
if (!response.ok) {
    const error = new Error('Authentication failed');
    error.status = response.status;
    error.data = data;
    throw error;
}
return data;
```

### Current session

```javascript
const response = await fetch(
    import.meta.env.VITE_BACKEND_URL + '/auth/me',
    { credentials: 'include' }
);
```

Use `credentials: 'include'` for session-based requests. Check the actual response envelope before accessing fields such as `mustChangePassword`. Do not assume a missing flag means false.

## 10. HTTP status codes

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Successful creation or POST response |
| 400 | Invalid request |
| 401 | Missing or invalid authentication |
| 403 | Forbidden, potentially including mandatory password change |
| 404 | Resource not found |
| 405 | Method not allowed |
| 429 | Too many requests |
| 500 | Internal server error |
| 502 | Upstream backend unavailable |

Distinguish Nginx Basic Auth failures from application authentication failures. A 401 with `WWW-Authenticate: Basic` may indicate the development-server authentication layer.

## 11. Troubleshooting

| Symptom | Action |
|---|---|
| CORS error | Set `VITE_BACKEND_URL=/api`; ensure the browser requests localhost |
| 401 Unauthorized | Check proxy credentials, application credentials and session state |
| 404 Not Found | Check endpoint and `/api` prefix |
| 405 Method Not Allowed | Check method and API URL; avoid `/undefined/` |
| No routes matched `/api/health` | Save `vite.config.js`, restart Vite and verify the correct port |
| PARSE_ERROR in Vite config | Check JavaScript syntax; use the concatenation expression shown above |
| Port already in use | Stop the previous Vite process before restarting |
| 502 or proxy connection error | Check upstream availability and Vite terminal logs; contact administrator |

### Session cookies

Check `credentials: 'include'`, the login response's Set-Cookie header, DevTools Application > Cookies, browser cookie-blocking reasons and `/api/auth/me`. The backend uses Secure, HttpOnly session cookies with SameSite=Lax. If the browser rejects Secure cookies on HTTP localhost, coordinate local HTTPS setup with the administrator. Do not weaken the remote cookie policy.

A successful health check proves connectivity, not successful session persistence. Test login, session retrieval, mandatory password change and logout separately.

## 12. Security requirements

- Never commit Basic Auth credentials or real passwords.
- Never put credentials in variables prefixed with `VITE_`; these can be exposed in client bundles.
- Never send Basic Auth credentials directly from React.
- Keep upstream TLS certificate verification enabled.
- Do not store session tokens in localStorage.
- Do not share screenshots containing Authorization headers, cookies or passwords.
- Keep the authenticated Vite proxy bound to localhost; do not expose it to the network.
- Use individual developer Basic Auth accounts and separate test application accounts.

## 13. Developer checklist

- [ ] Dependencies installed.
- [ ] Local `.env` configured with `VITE_BACKEND_URL=/api`.
- [ ] Vite Proxy configured and credentials supplied.
- [ ] Vite starts successfully on port 5178.
- [ ] `/api/health` returns HTTP 200 and JSON.
- [ ] Login works and session cookie persists.
- [ ] `/api/auth/me` handles session state correctly.
- [ ] Mandatory password change and logout tested.
- [ ] No CORS errors.
- [ ] No confidential data committed to Git.

## 14. Production build

```bash
npm run build
```

For the deployed frontend, set `VITE_BACKEND_URL=/api` at build time. Vite Proxy is not included in the static build; Nginx handles API routing. Coordinate server configuration changes with the server administrator.

## 15. Verification Status

**Last verified:** December 8, 2026  
**Environment:** Windows, PowerShell, Vite Development Server  
**Local URL:** http://localhost:5178  
**Remote server:** https://artemida.mooo.com

### Integration Test Results

| Test | Status |
|---|---|
| Vite development server startup | PASS |
| Remote backend connectivity | PASS |
| Nginx Basic Auth | PASS |
| HTTPS certificate verification | PASS |
| API request forwarding | PASS |
| Backend health check | PASS |
| PostgreSQL connectivity | PASS |
| User authentication | PASS |
| Session cookie creation | PASS |
| Session cookie persistence | PASS |
| HttpOnly cookie attribute | PASS |
| Secure cookie attribute | PASS |
| SameSite=Lax cookie attribute | PASS |
| Backend session recognition | PASS |
| Mandatory password change enforcement | PASS |
| CORS compatibility | PASS |
| Password change workflow | PENDING |
| Logout and session invalidation | PENDING |
| Production build | PENDING |

### Confirmed Behavior

The Vite development proxy successfully forwards API requests to the remote ARTEMIDA backend.

User authentication returns HTTP 201, and the browser successfully stores the session cookie with HttpOnly, Secure and SameSite=Lax attributes.

The `/api/auth/me` endpoint recognizes the authenticated session and correctly restricts access when a mandatory password change is required.

No additional proxy servers or changes to the backend cookie security policy are required for the verified development workflow.

### Known Limitations

- The complete password change and logout workflows require additional testing.
- Frontend routing and authentication-related UI features are still under development.
- The dependency audit detected four development dependency vulnerabilities associated with ESLint and its dependencies.
- No known vulnerabilities were reported by `npm audit --omit=dev` during verification.
- Dependency security updates will be handled separately.

### Conclusion

Remote backend integration has been successfully verified for connectivity, authentication and session persistence in the tested environment.

## 15. Verification status

This workflow reflects the current development-server configuration and the frontend code reviewed during troubleshooting. The complete local proxy authentication and cookie lifecycle still require end-to-end verification. Swagger availability at `/docs` should also be checked if needed.
