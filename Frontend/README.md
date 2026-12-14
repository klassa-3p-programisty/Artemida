# Frontend README updates — remote backend integration

The existing `Frontend/README.md` should be retained. Replace sections 5, 7 and 8 with the text below, and update the outdated troubleshooting bullets in section 11.

## Replace section 5 with:

## 5. Environment files and remote API configuration

The frontend connects to the ARTEMIDA development backend through the **Vite development proxy**. Frontend developers do not need to run NestJS, PostgreSQL, or Redis locally.

The repository already includes `Frontend/.env.example` and a proxy configuration in `Frontend/vite.config.js`.

From `Artemida/Frontend`, create your local environment file:

```powershell
Copy-Item .env.example .env
```

On Linux/macOS, use `cp .env.example .env` instead.

Your `.env` must contain:

```dotenv
VITE_BACKEND_URL=/api
```

Use the relative `/api` path. Do not set `VITE_BACKEND_URL` to `https://artemida.mooo.com`: browser requests must go to the local Vite proxy to avoid cross-origin issues with Basic Auth and session cookies.

**Development API:** `https://artemida.mooo.com/api` (accessed through the local proxy)

**Local application:** `http://localhost:5178`

**Proxy health check:** `http://localhost:5178/api/health`

The remote development server is protected by **Nginx Basic Auth**. Ask the server administrator for developer credentials. These are different from your ARTEMIDA application login and password.

For full configuration and troubleshooting instructions, see [Remote Backend Workflow](../docs/frontend/remote-backend-workflow.md).

**Security:** Never commit `.env`, passwords, session cookies or Basic Auth credentials. Do not use the `VITE_` prefix for secret values because Vite exposes those variables to browser code.

## Replace section 7 with:

## 7. Start the development server

Run the following commands from `Artemida/Frontend` **in the same terminal session**.

### Windows PowerShell

```powershell
$env:DEV_PROXY_USER = Read-Host "Basic Auth username"
$secret = Read-Host "Basic Auth password" -AsSecureString
$env:DEV_PROXY_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
Remove-Variable secret
npm run dev
```

### Linux / macOS

```bash
read -rp "Basic Auth username: " DEV_PROXY_USER
read -rsp "Basic Auth password: " DEV_PROXY_PASSWORD
echo
export DEV_PROXY_USER DEV_PROXY_PASSWORD
npm run dev
```

The Vite development server uses port **5178** with `strictPort: true`. Open `http://localhost:5178/login`.

The proxy forwards `/api/*` over HTTPS to the ARTEMIDA development server and supplies Nginx Basic Auth credentials on the server side. Do not put these credentials in frontend source code or `VITE_` variables.

If port 5178 is in use, stop the other process; Vite is configured not to switch ports automatically. Stop Vite with **Ctrl+C**. Restart it after editing `.env` or `vite.config.js`.

## Replace section 8 with:

## 8. Verify the backend connection and authentication

1. Start Vite using the instructions above.
2. Open `http://localhost:5178/api/health`. A working proxy returns **HTTP 200** with JSON containing `"status": "ok"` and backend/database health information.
3. Open `http://localhost:5178/login` and sign in with an **ARTEMIDA test account**, not the Nginx Basic Auth credentials.
4. Open browser DevTools → **Network** and verify that login sends `POST http://localhost:5178/api/auth/login` (not a direct request to the remote host). A successful login currently returns **201 Created** and a `Set-Cookie` header.
5. In DevTools → **Application** → **Cookies**, verify that the `connect.sid` cookie was stored. It should be marked **HttpOnly**, **Secure** and **SameSite=Lax**.
6. Request `http://localhost:5178/api/auth/me`. A response indicating **Password change required** means the backend recognized the session but requires the user to change their initial password. This is not a proxy error.

API requests that use sessions must set `credentials: 'include'` in `fetch`.

Note: A successful login does not guarantee every application page is implemented. Dashboard and first-login routing are separate frontend features. Logout and the complete session lifecycle should be tested independently.

See the [Remote Backend Workflow](../docs/frontend/remote-backend-workflow.md) for additional examples and security guidance.

## Update section 11 (Troubleshooting):

Replace the obsolete port and API-related bullets with:

- **Port 5178 is already in use:** Stop the other process. The Vite configuration uses `strictPort: true` and does not automatically select another port.
- **`/api/health` renders React HTML or says “No routes matched”:** Verify `Frontend/vite.config.js` is up to date, restart Vite, and open `http://localhost:5178/api/health`.
- **API requests use `/undefined/` or the wrong hostname:** Ensure the local `.env` contains `VITE_BACKEND_URL=/api`, then restart Vite.
- **HTTP 401 with `WWW-Authenticate: Basic`:** Check the `DEV_PROXY_USER` and `DEV_PROXY_PASSWORD` values supplied in the terminal. They are separate from ARTEMIDA account credentials.
- **HTTP 403 with “Password change required”:** The application session exists, but the account needs to change its initial password. Follow the first-login flow.
- **Login succeeds but the page is blank:** Check browser routing and the application's current implementation. A missing dashboard or first-login route is not necessarily a proxy failure.
- **Session is missing after login:** Check `credentials: 'include'`, the `Set-Cookie` response header, and the browser's cookie storage. Do not disable Secure/HttpOnly flags to work around a local configuration problem.
- **`npm audit` reports issues:** Review the report and distinguish development dependencies from production dependencies using `npm audit --omit=dev`. Do not run `npm audit fix --force` without reviewing dependency changes.
