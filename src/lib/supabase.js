// Tiny Supabase client (no extra dependency): sign-in, table access, RPC and photo upload.
// The URL and the publishable key are meant to be public. Access is enforced by
// row level security rules in the database, not by hiding these values.

const SUPABASE_URL = 'https://vpmhvjhuqggtybsadqzi.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_R30G-CiuX8zbA0dCQ0cEMg_QxoLnfQL';
const SESSION_KEY = 'family_sb_session_v1';

// The shared account that every family member signs in to. Its password is the family code.
export const FAMILY_EMAIL = 'family-access@example.com';

const readSession = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeSession = (session) => {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage can be unavailable (private mode). The session then lasts until the page closes.
  }
};

let memorySession = readSession();

const setSession = (session) => {
  memorySession = session;
  writeSession(session);
};

const toSession = (body) => ({
  access_token: body.access_token,
  refresh_token: body.refresh_token,
  expires_at: body.expires_at || Math.floor(Date.now() / 1000) + (body.expires_in || 3600),
  user: { id: body.user?.id, email: body.user?.email },
});

const errorFrom = async (res) => {
  let message = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    message = body.msg || body.message || body.error_description || body.error || message;
  } catch {
    // keep the status text
  }
  const err = new Error(message);
  err.status = res.status;
  return err;
};

const authHeaders = (token) => ({
  apikey: PUBLISHABLE_KEY,
  Authorization: `Bearer ${token || PUBLISHABLE_KEY}`,
});

export const getSession = () => memorySession;

export async function signIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw await errorFrom(res);
  const session = toSession(await res.json());
  setSession(session);
  return session;
}

let refreshing = null;

async function refreshSession() {
  if (!memorySession?.refresh_token) throw new Error('no session');
  if (!refreshing) {
    const refreshToken = memorySession.refresh_token;
    refreshing = fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) {
          setSession(null);
          throw await errorFrom(res);
        }
        const session = toSession(await res.json());
        setSession(session);
        return session;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function signOut() {
  const token = memorySession?.access_token;
  setSession(null);
  if (!token) return;
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: authHeaders(token) });
  } catch {
    // The local session is already gone; the server copy expires by itself.
  }
}

// Authenticated request with one automatic token refresh.
async function request(path, options = {}) {
  if (!memorySession) throw new Error('not signed in');
  if (memorySession.expires_at - 60 < Date.now() / 1000) await refreshSession();
  const send = () => fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: { ...authHeaders(memorySession.access_token), ...(options.headers || {}) },
  });
  let res = await send();
  if (res.status === 401) {
    await refreshSession();
    res = await send();
  }
  if (!res.ok) throw await errorFrom(res);
  return res;
}

const json = { 'Content-Type': 'application/json' };

export async function selectRows(table, query = 'select=*') {
  const res = await request(`/rest/v1/${table}?${query}`);
  return res.json();
}

export async function upsertRow(table, row) {
  await request(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...json, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(row),
  });
}

export async function insertRow(table, row) {
  await request(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...json, Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
}

export async function updateRow(table, id, patch) {
  await request(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { ...json, Prefer: 'return=minimal' },
    body: JSON.stringify(patch),
  });
}

// Asks the e-mail function to send any vote e-mails that are due (super admin only; the 10-minute schedule does the same).
export async function pollMailRun() {
  if (!memorySession) throw new Error('not signed in');
  if (memorySession.expires_at - 60 < Date.now() / 1000) await refreshSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/poll-mail`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${memorySession.access_token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

// Asks the backup function to e-mail a full backup to the super admin(s) now (the weekly schedule does the same).
export async function backupMailRun() {
  if (!memorySession) throw new Error('not signed in');
  if (memorySession.expires_at - 60 < Date.now() / 1000) await refreshSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/backup-mail`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${memorySession.access_token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

// Member-account actions (sign-up, e-mail code, approval, password reset) run in an Edge Function.
// authed=false is for the public actions (forgot password).
export async function accountCall(action, body = {}, authed = true) {
  let token = PUBLISHABLE_KEY;
  if (authed) {
    if (!memorySession) throw new Error('not signed in');
    if (memorySession.expires_at - 60 < Date.now() / 1000) await refreshSession();
    token = memorySession.access_token;
  }
  const res = await fetch(`${SUPABASE_URL}/functions/v1/account-auth`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function deleteRow(table, id) {
  await request(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
}

export async function rpc(name, args = {}) {
  const res = await request(`/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify(args),
  });
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// Uploads an image blob and returns its public address.
export async function uploadPhoto(blob) {
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const name = `${crypto.randomUUID()}.${ext}`;
  await request(`/storage/v1/object/photos/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type, 'x-upsert': 'false' },
    body: blob,
  });
  return `${SUPABASE_URL}/storage/v1/object/public/photos/${name}`;
}

// ===== Two-step verification (authenticator app, TOTP) for admins =====
const authCall = async (path, options = {}) => {
  const res = await request(`/auth/v1${path}`, options);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

// Verified authenticator factors of the signed-in user.
export async function mfaFactors() {
  const user = await authCall('/user');
  return (user?.factors || []).filter((f) => f.factor_type === 'totp' && f.status === 'verified');
}

// Starts enrolling an authenticator app. Returns { id, qr (svg markup), secret }.
export async function mfaEnroll() {
  // Remove half-finished attempts first, otherwise a new enrolment is refused.
  const user = await authCall('/user');
  for (const f of user?.factors || []) {
    if (f.status !== 'verified') await authCall(`/factors/${f.id}`, { method: 'DELETE' }).catch(() => {});
  }
  const body = await authCall('/factors', {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ factor_type: 'totp', friendly_name: `app-${Date.now()}` }),
  });
  return { id: body.id, qr: body.totp?.qr_code || '', secret: body.totp?.secret || '' };
}

// Checks a 6 digit code. On success the session is upgraded (aal2).
export async function mfaVerify(factorId, code) {
  const ch = await authCall(`/factors/${factorId}/challenge`, { method: 'POST', headers: json, body: '{}' });
  const res = await fetch(`${SUPABASE_URL}/auth/v1/factors/${factorId}/verify`, {
    method: 'POST',
    headers: { ...authHeaders(memorySession.access_token), ...json },
    body: JSON.stringify({ challenge_id: ch.id, code: String(code).trim() }),
  });
  if (!res.ok) throw await errorFrom(res);
  setSession(toSession(await res.json()));
}

export async function mfaRemove(factorId) {
  await authCall(`/factors/${factorId}`, { method: 'DELETE' });
}

// Sends a test e-mail to the super admin through the notification function.
export async function notifyTest() {
  if (!memorySession) throw new Error('not signed in');
  if (memorySession.expires_at - 60 < Date.now() / 1000) await refreshSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-notify`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${memorySession.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'test' }),
  });
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

// A family-code visitor uploads a photo into the shared family/ folder; it only goes live when the super admin approves.
export async function uploadFamilyPhoto(blob) {
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const name = `family/${crypto.randomUUID()}.${ext}`;
  await request(`/storage/v1/object/photos/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type, 'x-upsert': 'false' },
    body: blob,
  });
  return `${SUPABASE_URL}/storage/v1/object/public/photos/${name}`;
}

// An account holder uploads a photo into their own folder (u_<their id>/). It only goes live once the super admin approves the change.
export async function uploadOwnPhoto(blob) {
  let uid = memorySession?.user?.id;
  if (!uid) {
    try { uid = JSON.parse(atob(memorySession.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch { /* handled below */ }
  }
  if (!uid) throw new Error('not signed in');
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const name = `u_${uid}/${crypto.randomUUID()}.${ext}`;
  await request(`/storage/v1/object/photos/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type, 'x-upsert': 'false' },
    body: blob,
  });
  return `${SUPABASE_URL}/storage/v1/object/public/photos/${name}`;
}
