# Frontend Integration Guide - CronStruct API

## Cross-Origin Authentication with Cookies

The CronStruct backend API uses session-based authentication with HTTP-only cookies. When integrating a frontend application running on a different origin (different domain or port), ensure you configure your HTTP client to send credentials with each request.

### Configuration for Different Frameworks

#### Fetch API
```javascript
// Example: Login request
const response = await fetch('http://api.cronstruct.local:3000/api/auth/admin/login', {
  method: 'POST',
  credentials: 'include', // CRITICAL: Include cookies in cross-origin requests
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    code: 'Cron01',
    password: 'Hj7q190L',
  }),
});

// Example: Subsequent authenticated request
const tenants = await fetch('http://api.cronstruct.local:3000/api/admin/tenants', {
  method: 'GET',
  credentials: 'include', // CRITICAL: Include cookies in all authenticated requests
  headers: {
    'Content-Type': 'application/json',
  },
});
```

#### Axios
```javascript
// Configure default instance
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://api.cronstruct.local:3000',
  withCredentials: true, // CRITICAL: Send cookies with requests
});

// Login
await api.post('/api/auth/admin/login', {
  code: 'Cron01',
  password: 'Hj7q190L',
});

// Authenticated request
const { data } = await api.get('/api/admin/tenants');
```

#### React Query / TanStack Query
```javascript
import { QueryClient } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
    },
  },
});

// Fetch with credentials
const fetchWithAuth = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    credentials: 'include', // CRITICAL: Include cookies
  });
  return response.json();
};
```

### API Authentication Flow

#### 1. Tenant Login
```http
POST /api/auth/tenant/login
Content-Type: application/json

{
  "referenceCode": "CRON-A1B2C-D3E4F",
  "password": "generatedPassword"
}
```

**Response:**
```json
{
  "success": true,
  "tenant": {
    "id": "uuid",
    "referenceCode": "CRON-A1B2C-D3E4F",
    "name": "Tenant Name",
    "email": "tenant@example.com"
  }
}
```

Session cookie is automatically set in the response headers. Include `credentials: 'include'` in subsequent requests.

#### 2. Admin Login
```http
POST /api/auth/admin/login
Content-Type: application/json

{
  "code": "Cron01",
  "password": "Hj7q190L"
}
```

**Response:**
```json
{
  "success": true,
  "admin": {
    "id": "uuid",
    "code": "Cron01",
    "name": "CronStruct Admin",
    "email": "admin@cronstruct.local",
    "role": "super_admin"
  }
}
```

#### 3. Get Current User
```http
GET /api/auth/admin/me
Authorization: Bearer <session_cookie>
```

**Response:**
```json
{
  "id": "uuid",
  "code": "Cron01",
  "name": "CronStruct Admin",
  "email": "admin@cronstruct.local",
  "role": "super_admin"
}
```

#### 4. Logout
```http
POST /api/auth/admin/logout
```

Clears the session cookie on the server side.

### Environment Variables (Backend)

Configure these in your `.env` file:

```env
# Session configuration
SESSION_SECRET=your-secret-key-with-at-least-32-chars

# Cookie domain (optional, for cross-subdomain cookies)
# COOKIE_DOMAIN=.cronstruct.local

# Environment
NODE_ENV=development  # or production
```

### Important Security Notes

1. **credentials: 'include'** is REQUIRED for all authenticated requests when the frontend and backend are on different origins
2. Session cookies are **HTTP-only**, meaning JavaScript cannot access them (prevents XSS attacks)
3. In production:
   - Use HTTPS (secure: true)
   - Set `SameSite=None` and `Secure` flags
   - Restrict origins to specific domains
   - Use a strong SESSION_SECRET

### CORS Headers

The backend automatically includes these headers in all responses:

```
Access-Control-Allow-Origin: <frontend-origin>
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With
```

### Troubleshooting

**Issue: "Not authenticated" error after successful login**
- Ensure `credentials: 'include'` is set on all requests
- Check browser console for cookie errors
- Verify the backend is setting session cookies correctly

**Issue: Cookies not being sent in requests**
- Check that credentials mode is set to 'include'
- Verify the origins match (protocol, domain, port)
- Check if the cookie is marked as `Secure` but you're using HTTP

**Issue: CORS errors**
- Ensure the frontend origin is allowed by the backend CORS configuration
- If needed, set `origin: true` in the CORS configuration for development

### Testing with cURL

```bash
# Login
curl -i -X POST http://localhost:3000/api/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{"code":"Cron01","password":"Hj7q190L"}' \
  -c cookies.txt

# Authenticated request (using saved cookies)
curl -i -X GET http://localhost:3000/api/admin/tenants \
  -b cookies.txt
```

### Testing with Postman

1. In Postman settings, enable "Automatically follow redirects"
2. In each request, ensure "Send cookies with the request" is enabled
3. Use the same collection/environment for all requests to maintain session

---

For more information about authentication, see the main README or contact the development team.
