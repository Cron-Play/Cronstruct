# Frontend API Usage Examples

Ready-to-use code snippets for frontend developers integrating with CronStruct API.

## Quick Start - Vanilla JavaScript (Fetch)

```javascript
// api.js - Create a helper for all API calls
const API_URL = 'http://localhost:3000'; // Change for production

async function apiCall(endpoint, options = {}) {
  const url = `${API_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    credentials: 'include' // ← CRITICAL: Send cookies
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'API error');
  }

  return response.json();
}

// Login
export async function adminLogin(code, password) {
  return apiCall('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, password })
  });
}

// Get current admin
export async function getCurrentAdmin() {
  try {
    return await apiCall('/api/auth/admin/me');
  } catch {
    return null; // Not logged in
  }
}

// Logout
export async function adminLogout() {
  return apiCall('/api/auth/admin/logout', { method: 'POST' });
}

// Create tenant
export async function createTenant(email, name, phoneNumber) {
  return apiCall('/api/admin/tenants', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name, phoneNumber })
  });
}

// Get all tenants
export async function getTenants() {
  return apiCall('/api/admin/tenants');
}

// Create property
export async function createProperty(name, address, city, totalUnits) {
  return apiCall('/api/admin/properties', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, address, city, totalUnits })
  });
}

// Get all properties
export async function getProperties() {
  return apiCall('/api/admin/properties');
}
```

**Usage:**
```javascript
import * as api from './api.js';

// Login
const admin = await api.adminLogin('Cron01', 'Hj7q190L');
console.log('Logged in as:', admin.admin.name);

// Create tenant
const tenant = await api.createTenant(
  'john@example.com',
  'John Smith',
  '+1-555-0100'
);
console.log('Created tenant:', tenant.credentials.referenceCode);

// List tenants
const tenants = await api.getTenants();
console.log('Tenants:', tenants.tenants);

// Logout
await api.adminLogout();
```

---

## React with Axios

```javascript
// api.js
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000',
  withCredentials: true // ← CRITICAL: Send cookies
});

// Admin auth
export const adminLogin = (code, password) =>
  api.post('/api/auth/admin/login', { code, password });

export const getCurrentAdmin = () =>
  api.get('/api/auth/admin/me').catch(() => null);

export const adminLogout = () =>
  api.post('/api/auth/admin/logout');

// Tenants
export const getTenants = () =>
  api.get('/api/admin/tenants');

export const createTenant = (email, name, phoneNumber) =>
  api.post('/api/admin/tenants', { email, name, phoneNumber });

export const updateTenant = (id, updates) =>
  api.patch(`/api/admin/tenants/${id}`, updates);

export const deactivateTenant = (id) =>
  api.post(`/api/admin/tenants/${id}/deactivate`);

// Properties
export const getProperties = () =>
  api.get('/api/admin/properties');

export const createProperty = (name, address, city, totalUnits, postalCode) =>
  api.post('/api/admin/properties', {
    name, address, city, totalUnits, postalCode
  });

export const updateProperty = (id, updates) =>
  api.put(`/api/admin/properties/${id}`, updates);

export const deleteProperty = (id) =>
  api.delete(`/api/admin/properties/${id}`);

// Units
export const getUnits = () =>
  api.get('/api/admin/units');

export const createUnit = (propertyId, unitNumber, monthlyRent, status) =>
  api.post('/api/admin/units', {
    propertyId, unitNumber, monthlyRent, status
  });

export const updateUnit = (id, updates) =>
  api.put(`/api/admin/units/${id}`, updates);

export const deleteUnit = (id) =>
  api.delete(`/api/admin/units/${id}`);

// Invoices
export const getInvoices = () =>
  api.get('/api/admin/invoices');

export const createInvoice = (tenantId, amount, dueDate) =>
  api.post('/api/admin/invoices', {
    tenantId, amount, dueDate, type: 'rent'
  });

// Leases
export const getLeases = () =>
  api.get('/api/admin/leases');

export const createLease = (tenantId, propertyId, startDate, endDate, monthlyRent) =>
  api.post('/api/admin/leases', {
    tenantId, propertyId, startDate, endDate, monthlyRent
  });

export default api;
```

**React Component:**
```jsx
import { useState, useEffect } from 'react';
import * as api from './api.js';

export function AdminDashboard() {
  const [admin, setAdmin] = useState(null);
  const [code, setCode] = useState('Cron01');
  const [password, setPassword] = useState('Hj7q190L');
  const [tenants, setTenants] = useState([]);
  const [error, setError] = useState(null);

  // Check if logged in
  useEffect(() => {
    checkAuth();
  }, []);

  // Check current auth status
  async function checkAuth() {
    try {
      const { data } = await api.getCurrentAdmin();
      setAdmin(data);
      loadTenants();
    } catch {
      setAdmin(null);
    }
  }

  // Login
  async function handleLogin(e) {
    e.preventDefault();
    try {
      const { data } = await api.adminLogin(code, password);
      setAdmin(data.admin);
      setError(null);
      loadTenants();
    } catch (err) {
      setError(err.message);
    }
  }

  // Load tenants
  async function loadTenants() {
    try {
      const { data } = await api.getTenants();
      setTenants(data.tenants);
    } catch (err) {
      setError('Failed to load tenants');
    }
  }

  // Create tenant
  async function handleCreateTenant(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    try {
      await api.createTenant(
        formData.get('email'),
        formData.get('name'),
        formData.get('phone')
      );
      await loadTenants();
      e.target.reset();
    } catch (err) {
      setError(err.message);
    }
  }

  // Logout
  async function handleLogout() {
    try {
      await api.adminLogout();
      setAdmin(null);
      setTenants([]);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!admin) {
    return (
      <div className="login">
        <h1>Admin Login</h1>
        {error && <div className="error">{error}</div>}
        <form onSubmit={handleLogin}>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          <button type="submit">Login</button>
        </form>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="header">
        <h1>Welcome, {admin.name}</h1>
        <button onClick={handleLogout}>Logout</button>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="section">
        <h2>Create Tenant</h2>
        <form onSubmit={handleCreateTenant}>
          <input
            name="email"
            type="email"
            placeholder="Email"
            required
          />
          <input
            name="name"
            type="text"
            placeholder="Name"
            required
          />
          <input
            name="phone"
            type="tel"
            placeholder="Phone (optional)"
          />
          <button type="submit">Create</button>
        </form>
      </div>

      <div className="section">
        <h2>Tenants ({tenants.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Reference Code</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>{t.email}</td>
                <td>{t.referenceCode}</td>
                <td>{t.isActive ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

---

## Vue 3 with Axios

```javascript
// api.ts
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000',
  withCredentials: true
});

export default api;
```

```vue
<script setup lang="ts">
import { ref, onMounted } from 'vue';
import api from '@/api';

const admin = ref(null);
const code = ref('Cron01');
const password = ref('Hj7q190L');
const tenants = ref([]);
const error = ref('');

onMounted(async () => {
  await checkAuth();
});

async function checkAuth() {
  try {
    const { data } = await api.get('/api/auth/admin/me');
    admin.value = data;
    await loadTenants();
  } catch {
    admin.value = null;
  }
}

async function handleLogin() {
  try {
    const { data } = await api.post('/api/auth/admin/login', {
      code: code.value,
      password: password.value
    });
    admin.value = data.admin;
    error.value = '';
    await loadTenants();
  } catch (err: any) {
    error.value = err.response?.data?.error || 'Login failed';
  }
}

async function loadTenants() {
  try {
    const { data } = await api.get('/api/admin/tenants');
    tenants.value = data.tenants;
  } catch (err: any) {
    error.value = 'Failed to load tenants';
  }
}

async function handleLogout() {
  try {
    await api.post('/api/auth/admin/logout');
    admin.value = null;
    tenants.value = [];
  } catch (err: any) {
    error.value = err.response?.data?.error || 'Logout failed';
  }
}
</script>

<template>
  <div v-if="!admin" class="login">
    <h1>Admin Login</h1>
    <div v-if="error" class="error">{{ error }}</div>
    <form @submit.prevent="handleLogin">
      <input v-model="code" type="text" placeholder="Code" />
      <input v-model="password" type="password" placeholder="Password" />
      <button type="submit">Login</button>
    </form>
  </div>

  <div v-else class="dashboard">
    <div class="header">
      <h1>Welcome, {{ admin.name }}</h1>
      <button @click="handleLogout">Logout</button>
    </div>

    <div v-if="error" class="error">{{ error }}</div>

    <div class="section">
      <h2>Tenants ({{ tenants.length }})</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Reference Code</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tenant in tenants" :key="tenant.id">
            <td>{{ tenant.name }}</td>
            <td>{{ tenant.email }}</td>
            <td>{{ tenant.referenceCode }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
```

---

## SvelteKit

```typescript
// src/lib/api.ts
export const API_URL = 'http://localhost:3000';

export async function apiCall(
  endpoint: string,
  options: RequestInit = {}
) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: 'include' // ← CRITICAL
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error);
  }

  return response.json();
}

export async function login(code: string, password: string) {
  return apiCall('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, password })
  });
}

export async function getCurrentAdmin() {
  try {
    return await apiCall('/api/auth/admin/me');
  } catch {
    return null;
  }
}

export async function logout() {
  return apiCall('/api/auth/admin/logout', { method: 'POST' });
}

export async function getTenants() {
  return apiCall('/api/admin/tenants');
}

export async function createTenant(
  email: string,
  name: string,
  phoneNumber?: string
) {
  return apiCall('/api/admin/tenants', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name, phoneNumber })
  });
}
```

```svelte
<!-- src/routes/admin/+page.svelte -->
<script>
  import { onMount } from 'svelte';
  import * as api from '$lib/api';

  let admin = null;
  let code = 'Cron01';
  let password = 'Hj7q190L';
  let tenants = [];
  let error = '';

  onMount(async () => {
    admin = await api.getCurrentAdmin();
    if (admin) {
      await loadTenants();
    }
  });

  async function handleLogin(e) {
    e.preventDefault();
    try {
      const { admin: a } = await api.login(code, password);
      admin = a;
      error = '';
      await loadTenants();
    } catch (err) {
      error = err.message;
    }
  }

  async function loadTenants() {
    try {
      const { tenants: t } = await api.getTenants();
      tenants = t;
    } catch (err) {
      error = 'Failed to load tenants';
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
      admin = null;
      tenants = [];
    } catch (err) {
      error = err.message;
    }
  }
</script>

{#if !admin}
  <div class="login">
    <h1>Admin Login</h1>
    {#if error}
      <div class="error">{error}</div>
    {/if}
    <form on:submit={handleLogin}>
      <input bind:value={code} type="text" placeholder="Code" />
      <input bind:value={password} type="password" placeholder="Password" />
      <button type="submit">Login</button>
    </form>
  </div>
{:else}
  <div class="dashboard">
    <div class="header">
      <h1>Welcome, {admin.name}</h1>
      <button on:click={handleLogout}>Logout</button>
    </div>

    {#if error}
      <div class="error">{error}</div>
    {/if}

    <h2>Tenants ({tenants.length})</h2>
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Email</th>
          <th>Reference Code</th>
        </tr>
      </thead>
      <tbody>
        {#each tenants as tenant (tenant.id)}
          <tr>
            <td>{tenant.name}</td>
            <td>{tenant.email}</td>
            <td>{tenant.referenceCode}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}

<style>
  /* Add your styles here */
</style>
```

---

## Angular

```typescript
// services/api.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private apiUrl = 'http://localhost:3000';

  constructor(private http: HttpClient) {}

  login(code: string, password: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/auth/admin/login`, {
      code, password
    });
  }

  getCurrentAdmin(): Observable<any> {
    return this.http.get(`${this.apiUrl}/api/auth/admin/me`);
  }

  logout(): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/auth/admin/logout`, {});
  }

  getTenants(): Observable<any> {
    return this.http.get(`${this.apiUrl}/api/admin/tenants`);
  }

  createTenant(email: string, name: string, phoneNumber?: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/admin/tenants`, {
      email, name, phoneNumber
    });
  }
}
```

**Don't forget HttpClientModule with credentials:**
```typescript
// app.module.ts
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';

@NgModule({
  imports: [HttpClientModule],
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: CredentialsInterceptor,
      multi: true
    }
  ]
})
export class AppModule { }
```

```typescript
// interceptors/credentials.interceptor.ts
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable()
export class CredentialsInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(
      req.clone({
        withCredentials: true  // ← CRITICAL
      })
    );
  }
}
```

---

## Key Points for All Frameworks

1. **Always use `credentials: 'include'` (Fetch) or `withCredentials: true` (Axios/HTTP)**
2. **Set it globally if possible** (create API instance/interceptor)
3. **Don't add Authorization headers** - Session cookie handles auth
4. **First login to get session**, then subsequent requests will be authenticated
5. **If you get 401 errors**, check that credentials are being sent

---

**Need Help?** See SESSION_TROUBLESHOOTING.md for detailed debugging guide.
