# Authentication & Authorization Guide - CronStruct API

## Overview

CronStruct uses session-based authentication with HTTP-only, secure cookies. Two separate authentication systems are in place:

1. **Admin Authentication** - For staff managing the platform
2. **Tenant Authentication** - For property tenants viewing leases and payments

## Default Credentials

A default super admin account is automatically created on first startup:

```
Code: Cron01
Password: Hj7q190L
Role: super_admin
```

The super admin has **unrestricted access** to all endpoints and can create, modify, and delete any resources.

## Admin Authentication

### Admin Login

**Request:**
```http
POST /api/auth/admin/login
Content-Type: application/json

{
  "code": "Cron01",
  "password": "Hj7q190L"
}
```

**Response (Success):**
```json
{
  "success": true,
  "admin": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "code": "Cron01",
    "name": "CronStruct Admin",
    "email": "admin@cronstruct.local",
    "role": "super_admin"
  }
}
```

**Response (Error):**
- `400` - Missing credentials
- `401` - Invalid code or password
- `403` - Account is inactive

Session cookie is automatically set in response headers. **Must include `credentials: 'include'`** in subsequent requests.

### Get Current Admin

**Request:**
```http
GET /api/auth/admin/me
```

**Response (Success):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "code": "Cron01",
  "name": "CronStruct Admin",
  "email": "admin@cronstruct.local",
  "role": "super_admin"
}
```

**Response (Error):**
- `401` - Not authenticated (no valid session)

### Admin Logout

**Request:**
```http
POST /api/auth/admin/logout
```

**Response:**
```json
{
  "success": true
}
```

Clears the session cookie.

## Tenant Authentication

### Tenant Login

**Request:**
```http
POST /api/auth/tenant/login
Content-Type: application/json

{
  "referenceCode": "CRON-A1B2C-D3E4F",
  "password": "aBc123xYz9"
}
```

**Response (Success):**
```json
{
  "success": true,
  "tenant": {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "referenceCode": "CRON-A1B2C-D3E4F",
    "name": "John Smith",
    "email": "john@example.com",
    "phoneNumber": "+1-555-0100",
    "isActive": true
  }
}
```

**Response (Error):**
- `400` - Missing credentials
- `401` - Invalid reference code or password
- `403` - Account is inactive

### Get Current Tenant

**Request:**
```http
GET /api/auth/tenant/me
```

**Response (Success):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440001",
  "referenceCode": "CRON-A1B2C-D3E4F",
  "name": "John Smith",
  "email": "john@example.com",
  "phoneNumber": "+1-555-0100",
  "status": "active",
  "isActive": true
}
```

**Response (Error):**
- `401` - Not authenticated (no valid session)

### Tenant Logout

**Request:**
```http
POST /api/auth/tenant/logout
```

**Response:**
```json
{
  "success": true
}
```

## Authorization & Roles

### Admin Roles

| Role | Description | Permissions |
|------|-------------|------------|
| `super_admin` | Full platform control | All operations, all endpoints |
| `finance` | Financial management | Invoice and payment management |
| `property` | Property management | Properties, units, and leases |
| `read_only` | View-only access | All GET endpoints only |

**Important:** Super admin (`super_admin` role) bypasses ALL permission checks and has unrestricted access to all endpoints and operations.

### Protected Endpoints

#### Admin-Only Endpoints
All `/api/admin/*` endpoints require:
- Valid admin session (via login)
- Admin must be active (`isActive: true`)

```javascript
// Examples of admin endpoints
GET     /api/admin/tenants                    // List all tenants
POST    /api/admin/tenants                    // Create tenant
GET     /api/admin/properties                 // List properties
POST    /api/admin/properties                 // Create property
GET     /api/admin/invoices                   // List invoices
POST    /api/admin/invoices                   // Create invoice
GET     /api/admin/users                      // List admins (super_admin only)
POST    /api/admin/users                      // Create admin (super_admin only)
```

#### Tenant-Only Endpoints
All `/api/tenant/*` endpoints require:
- Valid tenant session (via login)
- Tenant must be active (`isActive: true`)

```javascript
// Examples of tenant endpoints
GET     /api/tenant/leases                    // Get tenant's leases
GET     /api/tenant/invoices                  // Get tenant's invoices
GET     /api/tenant/payments                  // Get tenant's payments
POST    /api/tenant/proof-of-residence        // Upload proof document
```

## Session Management

### Session Details

- **Type:** HTTP-only cookies
- **Timeout:** 24 hours
- **Secure:** HTTPS only in production
- **SameSite:** 'lax' in development, 'none' in production

### Cookie Configuration

In development, cookies are automatically managed by the session system.

In production, ensure:
1. Backend is served over HTTPS (secure flag required for SameSite=none)
2. Frontend includes `credentials: 'include'` in requests
3. CORS headers allow your frontend domain

## Cross-Origin Authentication

When frontend and backend are on different origins:

### Fetch API
```javascript
// Login
const response = await fetch('https://api.cronstruct.com/api/auth/admin/login', {
  method: 'POST',
  credentials: 'include', // CRITICAL
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code: 'Cron01', password: 'Hj7q190L' })
});

// Subsequent requests
const meResponse = await fetch('https://api.cronstruct.com/api/auth/admin/me', {
  credentials: 'include' // CRITICAL
});
```

### Axios
```javascript
const api = axios.create({
  baseURL: 'https://api.cronstruct.com',
  withCredentials: true // CRITICAL
});

// All requests will automatically include credentials
```

## Audit Logging

All admin actions are logged to the `audit_log` table:

- **User ID:** Admin ID who performed the action
- **Action:** create, update, delete, approve, reject
- **Entity Type:** What was modified (tenant, invoice, property, etc.)
- **Entity ID:** ID of the modified resource
- **Changes:** JSON object of what changed
- **IP Address:** Admin's IP address
- **User Agent:** Browser/client information
- **Timestamp:** When the action occurred

Example audit log entry:
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440002",
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "action": "create",
  "entityType": "tenant",
  "entityId": "550e8400-e29b-41d4-a716-446655440001",
  "changes": {
    "email": "john@example.com",
    "name": "John Smith"
  },
  "ipAddress": "192.168.1.100",
  "userAgent": "Mozilla/5.0...",
  "createdAt": "2024-01-15T10:30:00.000Z"
}
```

## Error Responses

All error responses follow a consistent format:

```json
{
  "error": "Human-readable error message",
  "statusCode": 401
}
```

### Common Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Bad request (missing/invalid parameters) |
| 401 | Not authenticated or unauthorized |
| 403 | Forbidden (authenticated but permission denied) |
| 404 | Not found |
| 500 | Server error |

## Troubleshooting

### "Not authenticated" after login
- Verify `credentials: 'include'` is set on all requests
- Check browser cookies are being stored
- Ensure backend is sending correct CORS headers
- Verify session cookie has correct domain/path

### Cookies not being sent
- Check credentials mode in HTTP client
- Verify origin matches (protocol, domain, port)
- In production, ensure backend uses HTTPS
- Check if cookies are marked as Secure but using HTTP

### Invalid credentials error
- Verify code/referenceCode spelling (case-sensitive)
- Check password is correct
- Confirm admin/tenant is active (`isActive: true`)
- Ensure account hasn't been deactivated

### CORS errors
- Verify frontend origin is allowed by backend CORS config
- Check Access-Control headers in response
- Ensure credentials are being sent properly
- Try from a different origin to test CORS setup

## Security Best Practices

1. **Always use HTTPS in production** - Required for secure cookies
2. **Keep SESSION_SECRET private** - Generate a strong 32+ character secret
3. **Don't expose session IDs** - They're automatically managed
4. **Rotate super admin password** - Change Hj7q190L immediately after deployment
5. **Audit logs** - Review audit logs regularly for suspicious activity
6. **Session timeout** - Sessions expire after 24 hours
7. **CORS origin restrictions** - Restrict CORS to known domains in production

## Environment Variables

```env
# Session secret (min 32 characters, auto-generated in dev)
SESSION_SECRET=your-super-secure-32-char-minimum-secret-key

# Environment
NODE_ENV=production  # or development

# Optional: Restrict cookie to specific domain
COOKIE_DOMAIN=.cronstruct.com
```

## API Integration Examples

### Complete Login Flow (JavaScript/Fetch)

```javascript
// 1. Login
async function login(code, password) {
  const response = await fetch('/api/auth/admin/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, password })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error);
  }

  return response.json();
}

// 2. Get current user
async function getCurrentUser() {
  const response = await fetch('/api/auth/admin/me', {
    credentials: 'include'
  });

  if (response.status === 401) {
    return null; // Not logged in
  }

  return response.json();
}

// 3. Logout
async function logout() {
  await fetch('/api/auth/admin/logout', {
    method: 'POST',
    credentials: 'include'
  });
}

// Usage
try {
  const admin = await login('Cron01', 'Hj7q190L');
  console.log('Logged in as:', admin.admin.name);

  const current = await getCurrentUser();
  console.log('Current user:', current);

  await logout();
  console.log('Logged out');
} catch (error) {
  console.error('Auth error:', error.message);
}
```

---

For more information, see FRONTEND_INTEGRATION.md for frontend-specific guidance.
