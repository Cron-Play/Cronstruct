# Quick Start Guide - CronStruct Admin Dashboard

## Backend Setup (Already Done ✅)

The backend is fully configured and ready to use. Default admin account:

```
Code: Cron01
Password: Hj7q190L
Role: super_admin (full access)
```

## Frontend Setup (You Need to Do This!)

### ⚠️ Critical Configuration

All API requests **MUST** include `credentials: 'include'` or `withCredentials: true`

### Fetch API
```javascript
// Every request must include credentials
const response = await fetch('http://localhost:3000/api/admin/tenants', {
  credentials: 'include'  // ← REQUIRED
});
```

### Axios
```javascript
// Configure globally
const api = axios.create({
  baseURL: 'http://localhost:3000',
  withCredentials: true  // ← REQUIRED
});

// Or per request
await api.get('/api/admin/tenants', { withCredentials: true });
```

## Testing the Backend

### 1. Test Login
```bash
curl -X POST http://localhost:3000/api/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{"code":"Cron01","password":"Hj7q190L"}' \
  -c cookies.txt
```

Expected response:
```json
{
  "success": true,
  "admin": {
    "id": "...",
    "code": "Cron01",
    "name": "CronStruct Admin",
    "role": "super_admin",
    "email": "admin@cronstruct.local"
  }
}
```

### 2. Test Authenticated Request
```bash
curl -X GET http://localhost:3000/api/admin/tenants \
  -b cookies.txt
```

Expected response:
```json
{
  "tenants": [],
  "count": 0,
  "limit": 50,
  "offset": 0
}
```

### 3. Test Creating a Tenant
```bash
curl -X POST http://localhost:3000/api/admin/tenants \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","name":"John Smith"}' \
  -b cookies.txt
```

Expected response:
```json
{
  "success": true,
  "tenant": {
    "id": "...",
    "email": "john@example.com",
    "name": "John Smith",
    "referenceCode": "CRON-XXXXX-XXXXX",
    "isActive": true,
    "createdAt": "2024-01-15T..."
  },
  "credentials": {
    "referenceCode": "CRON-XXXXX-XXXXX",
    "password": "generatedPassword"
  }
}
```

## Available Admin Endpoints

### Authentication
- `POST /api/auth/admin/login` - Login with code and password
- `GET /api/auth/admin/me` - Get current admin info
- `POST /api/auth/admin/logout` - Logout

### Tenants
- `POST /api/admin/tenants` - Create tenant
- `GET /api/admin/tenants` - List tenants
- `GET /api/admin/tenants/:id` - Get tenant details
- `PATCH /api/admin/tenants/:id` - Update tenant
- `POST /api/admin/tenants/:id/deactivate` - Deactivate tenant

### Properties
- `POST /api/admin/properties` - Create property
- `GET /api/admin/properties` - List properties
- `GET /api/admin/properties/:id` - Get property details
- `PUT /api/admin/properties/:id` - Update property
- `DELETE /api/admin/properties/:id` - Delete property

### Units
- `POST /api/admin/units` - Create unit
- `GET /api/admin/units` - List units
- `GET /api/admin/units/:id` - Get unit details
- `PUT /api/admin/units/:id` - Update unit
- `DELETE /api/admin/units/:id` - Delete unit

### Leases
- `POST /api/admin/leases` - Create lease
- `GET /api/admin/leases` - List leases
- `PUT /api/admin/leases/:id` - Update lease
- `DELETE /api/admin/leases/:id` - Delete lease

### Invoices
- `POST /api/admin/invoices` - Create invoice
- `GET /api/admin/invoices` - List invoices
- `PUT /api/admin/invoices/:id` - Update invoice
- `DELETE /api/admin/invoices/:id` - Delete invoice

### Payments
- `POST /api/admin/payments` - Record payment
- `GET /api/admin/payments` - List payments

### Admin Users (super_admin only)
- `POST /api/admin/users` - Create admin
- `GET /api/admin/users` - List admins
- `PUT /api/admin/users/:id` - Update admin
- `DELETE /api/admin/users/:id` - Deactivate admin

## Common Request Examples

### Login
```javascript
const response = await fetch('http://localhost:3000/api/auth/admin/login', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    code: 'Cron01',
    password: 'Hj7q190L'
  })
});
const data = await response.json();
console.log('Logged in as:', data.admin.name);
```

### Create Tenant
```javascript
const response = await fetch('http://localhost:3000/api/admin/tenants', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'john@example.com',
    name: 'John Smith',
    phoneNumber: '+1-555-0100'
  })
});
const tenant = await response.json();
console.log('Created tenant:', tenant.credentials.referenceCode);
```

### Get Tenants
```javascript
const response = await fetch('http://localhost:3000/api/admin/tenants', {
  credentials: 'include'
});
const data = await response.json();
console.log('Tenants:', data.tenants);
```

### Logout
```javascript
await fetch('http://localhost:3000/api/auth/admin/logout', {
  method: 'POST',
  credentials: 'include'
});
console.log('Logged out');
```

## Environment Variables

### Development (localhost)
```env
NODE_ENV=development
CORS_ORIGIN=http://localhost:3001  # Your frontend URL
```

### Production
```env
NODE_ENV=production
SESSION_SECRET=your-secure-32-char-secret
CORS_ORIGIN=https://app.yourdomain.com
COOKIE_DOMAIN=.yourdomain.com
```

## Troubleshooting

### Getting 401 "Not authenticated"?
1. Check you're sending `credentials: 'include'` with requests
2. Check browser DevTools → Network → Response Headers for `Set-Cookie`
3. Check browser DevTools → Application → Cookies for session cookie
4. See `SESSION_TROUBLESHOOTING.md` for detailed debugging

### Getting CORS errors?
1. Backend is configured for CORS
2. Ensure frontend and backend URLs are correct
3. Ensure `credentials: 'include'` is set
4. Check `Access-Control-Allow-Origin` header in response

### Not seeing Set-Cookie header?
1. Backend may not be creating session properly
2. Check backend logs for error messages
3. Verify you're on the correct backend URL

## Next Steps

1. **Choose your frontend framework:** See `FRONTEND_API_EXAMPLES.md`
2. **Copy example code:** Adapt for your needs
3. **Add `credentials: 'include'`:** To ALL fetch/axios requests
4. **Test login:** Verify you can authenticate
5. **Test CRUD:** Create/read/update/delete resources
6. **Deploy:** Backend is production-ready

## Full Documentation

- `AUTHENTICATION.md` - Complete auth guide
- `SESSION_TROUBLESHOOTING.md` - Debugging guide
- `FRONTEND_API_EXAMPLES.md` - Code examples for different frameworks
- `FRONTEND_INTEGRATION.md` - Integration guide

## Support

If something isn't working:

1. Check the relevant documentation file above
2. Test with cURL to isolate frontend vs backend issue
3. Check backend logs for error messages
4. Verify `credentials: 'include'` is in frontend code
5. Clear browser cookies and try again

---

**Backend Status:** ✅ Ready
**Frontend Status:** ⚠️ Requires `credentials: 'include'` configuration
**Default Admin:** Cron01 / Hj7q190L (super_admin - full access)
