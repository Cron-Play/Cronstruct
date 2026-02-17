# Session & Cookie Troubleshooting Guide

## Problem: "Not authenticated" errors after login

If you're seeing "Not authenticated" errors on admin endpoints even after a successful login, the session cookie is likely not being sent with subsequent requests. This is a **frontend configuration issue**, not a backend issue.

## Root Cause

When the frontend and backend are on different origins (different ports, domains, or protocols), browsers have strict rules about sending cookies:

1. **Login request:** Creates session cookie ✅
2. **Subsequent requests:** Cookies NOT automatically sent ❌
   - Browser blocks cross-origin cookies by default
   - Frontend must explicitly request to send cookies

## Solution: Frontend Configuration

### Critical Requirement: `credentials: 'include'`

Every single API request must include `credentials: 'include'` to send the session cookie.

### Fetch API (Correct)

```javascript
// ✅ CORRECT - Will send session cookie
const response = await fetch('http://api.localhost:3000/api/admin/tenants', {
  method: 'GET',
  credentials: 'include'  // CRITICAL
});
```

```javascript
// ❌ WRONG - Will NOT send session cookie
const response = await fetch('http://api.localhost:3000/api/admin/tenants', {
  method: 'GET'
  // Missing: credentials: 'include'
});
```

### Axios (Correct)

```javascript
// ✅ CORRECT - Configure globally
const api = axios.create({
  baseURL: 'http://api.localhost:3000',
  withCredentials: true  // CRITICAL
});

// All requests now include credentials
await api.get('/api/admin/tenants');
```

```javascript
// ✅ CORRECT - Per request
await axios.get('http://api.localhost:3000/api/admin/tenants', {
  withCredentials: true  // CRITICAL
});
```

### React Query / TanStack Query (Correct)

```javascript
import { QueryClient } from '@tanstack/react-query';

const api = axios.create({
  baseURL: 'http://api.localhost:3000',
  withCredentials: true  // CRITICAL
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey }) => {
        const { data } = await api.get(queryKey[0]);
        return data;
      },
    },
  },
});
```

### SvelteKit (Correct)

```javascript
// hooks.server.js
export async function handle({ event, resolve }) {
  return resolve(event);
}

// In your components
const response = await fetch('/api/admin/tenants', {
  credentials: 'include'  // CRITICAL
});
```

## Debugging: Check Browser DevTools

### 1. Check Request Headers
- Open Browser DevTools → Network tab
- Make a request (e.g., login)
- Click the request in the Network tab
- Look for the **Request Headers**:
  - Should see `Cookie:` header with session ID (after login)
  - If missing: Check if `credentials: 'include'` is set in frontend

### 2. Check Response Headers
- After login, look at the **Response Headers**:
  - Should see `Set-Cookie:` header
  - Example: `Set-Cookie: sessionId=abc123xyz; Path=/; HttpOnly; SameSite=None`
  - If missing: Session is not being created

### 3. Check Browser Cookies
- DevTools → Application/Storage → Cookies
- Select your API domain (e.g., `localhost` or `api.cronstruct.com`)
- Should see a cookie (name varies, often `sessionId`)
- If missing: Cookies not being set or blocked by browser

## Common Issues & Solutions

### Issue 1: "Not authenticated" on all admin endpoints after login

**Symptom:**
- Login returns `{ success: true, admin: {...} }` ✅
- GET /api/admin/tenants returns `{ error: "Not authenticated" }` ❌

**Cause:** Frontend not sending session cookie with requests

**Fix:** Add `credentials: 'include'` to all fetch/axios requests

### Issue 2: Cookies not appearing in browser

**Symptom:**
- Login succeeds
- DevTools → Application → Cookies shows nothing

**Cause:** One of several issues:

**Solution A: Check frontend is using HTTPS in production**
- In production with `secure: true` (HTTPS required)
- Cookies won't be sent over HTTP
- Use HTTPS for both frontend and backend

**Solution B: Check domain/port in development**
- In development, `localhost:3000` and `localhost:3001` are different origins
- Cookies might not be set properly due to domain restrictions
- Browser DevTools → Network → Response Headers should show `Set-Cookie`

**Solution C: Check SameSite attribute**
- In development (different ports): Should be `SameSite=None` or no restriction
- Check if cookie shows `SameSite=Strict` (wrong for cross-origin)

### Issue 3: Cookies set but not sent with requests

**Symptom:**
- Cookies appear in browser DevTools
- But GET requests don't include them

**Cause:** Frontend not sending credentials

**Fix:**
```javascript
// ✅ Correct
fetch(url, { credentials: 'include' })

// ❌ Wrong
fetch(url)
fetch(url, { credentials: 'same-origin' })
```

### Issue 4: CORS errors when sending credentials

**Symptom:**
```
Access to XMLHttpRequest at 'http://api.localhost:3000/api/admin/tenants'
from origin 'http://localhost:3001' has been blocked by CORS policy:
The value of the 'Access-Control-Allow-Credentials' header in the response must be "true"
```

**Cause:** Backend CORS not configured for credentials

**Status:** ✅ **Already fixed in backend**
- Backend has `credentials: true` in CORS config
- This should not be an issue

**Troubleshoot:**
- Check backend is returning `Access-Control-Allow-Credentials: true` header
- Check browser is actually sending credentials with request

## Backend Session Configuration

The backend is already configured correctly:

### Development (Different Ports)
```javascript
// src/index.ts
cookie: {
  secure: false,           // HTTP allowed
  httpOnly: true,          // JavaScript cannot access
  sameSite: false,         // No cross-site restriction
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
}
```

### Production (HTTPS)
```javascript
cookie: {
  secure: true,            // HTTPS required
  httpOnly: true,          // JavaScript cannot access
  sameSite: 'none',        // Allow cross-origin
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
}
```

## Complete Working Example

### Frontend (Fetch)

```javascript
// Login
async function login() {
  const response = await fetch('http://localhost:3000/api/auth/admin/login', {
    method: 'POST',
    credentials: 'include',  // ← CRITICAL
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: 'Cron01',
      password: 'Hj7q190L'
    })
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.json();
}

// Get current user
async function getCurrentUser() {
  const response = await fetch('http://localhost:3000/api/auth/admin/me', {
    credentials: 'include'  // ← CRITICAL
  });

  return response.json();
}

// Create tenant
async function createTenant(tenantData) {
  const response = await fetch('http://localhost:3000/api/admin/tenants', {
    method: 'POST',
    credentials: 'include',  // ← CRITICAL
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tenantData)
  });

  return response.json();
}

// Usage
try {
  await login();
  const user = await getCurrentUser();
  console.log('Logged in as:', user.name);

  const tenant = await createTenant({
    email: 'john@example.com',
    name: 'John Doe'
  });
  console.log('Created tenant:', tenant);
} catch (error) {
  console.error('Error:', error);
}
```

### Frontend (Axios)

```javascript
import axios from 'axios';

// Create instance with credentials
const api = axios.create({
  baseURL: 'http://localhost:3000',
  withCredentials: true  // ← CRITICAL
});

// Login
async function login() {
  const { data } = await api.post('/api/auth/admin/login', {
    code: 'Cron01',
    password: 'Hj7q190L'
  });
  return data;
}

// Get current user
async function getCurrentUser() {
  const { data } = await api.get('/api/auth/admin/me');
  return data;
}

// Create tenant
async function createTenant(tenantData) {
  const { data } = await api.post('/api/admin/tenants', tenantData);
  return data;
}

// Usage
try {
  await login();
  const user = await getCurrentUser();
  console.log('Logged in as:', user.name);

  const tenant = await createTenant({
    email: 'john@example.com',
    name: 'John Doe'
  });
  console.log('Created tenant:', tenant);
} catch (error) {
  console.error('Error:', error);
}
```

## Testing with cURL

```bash
# Login and save cookies
curl -i -X POST http://localhost:3000/api/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{"code":"Cron01","password":"Hj7q190L"}' \
  -c cookies.txt

# Use saved cookies in subsequent requests
curl -i -X GET http://localhost:3000/api/admin/tenants \
  -b cookies.txt
```

## Testing with Postman

1. **Manage Cookies:**
   - Postman → Settings → General
   - Enable "automatically follow redirects"

2. **In Request:**
   - Check that "Send cookies with the request" is enabled
   - Cookies will be automatically sent

3. **Login First:**
   - Send POST /api/auth/admin/login
   - Postman will save the session cookie

4. **Subsequent Requests:**
   - Session cookie will be automatically sent
   - No need to manually add Authorization header

## Backend Logging

Check backend logs to diagnose:

```bash
# Log from login request
Admin login attempt { origin: 'http://localhost:3001' }
Admin login successful - session created { adminId: 'xxx' }

# Log from admin request without credentials
Admin authentication failed: no session { path: '/api/admin/tenants' }

# Log from admin request with credentials
Admin auth verified { adminId: 'xxx', code: 'Cron01', role: 'super_admin' }
```

If you see "no session" logs, it means the frontend is not sending the cookie. Check frontend code for `credentials: 'include'`.

## Production Deployment

### Requirements:
1. **HTTPS:** Backend must use HTTPS (secure: true requires this)
2. **Certificate:** Valid SSL/TLS certificate
3. **Domain:** Set `COOKIE_DOMAIN` environment variable if using subdomains
4. **CORS:** Set `CORS_ORIGIN` to specific frontend domain

### Environment Variables:
```env
NODE_ENV=production
SESSION_SECRET=your-32-char-minimum-secret-key
CORS_ORIGIN=https://cronstruct.com,https://app.cronstruct.com
COOKIE_DOMAIN=.cronstruct.com
```

## Still Not Working?

1. **Check backend logs** - Look for "Admin authentication failed: no session"
2. **Check browser DevTools Network tab** - Verify Set-Cookie header in response
3. **Check browser DevTools Application/Cookies** - Verify cookie is stored
4. **Verify frontend code** - Ensure `credentials: 'include'` is present
5. **Check browser console** - Look for CORS errors
6. **Test with cURL** - Verify backend works correctly

If still stuck, enable verbose logging:
```javascript
// Add to frontend requests
console.log('Request headers:', new Headers({credentials: 'include'}));

// Backend will log auth attempts
app.logger.info({ path: request.url }, 'Admin request');
```

---

**Bottom Line:** Sessions work when frontend sends `credentials: 'include'` with every request. Without it, the browser won't send the cookie, and every request will appear unauthenticated.
