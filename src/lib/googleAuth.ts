import firebaseConfig from '../../firebase-applet-config.json';

export interface WorkspaceUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

// Least-privilege scopes (SEC-08): Drive API is used solely for files.list metadata search
// (id, name, modifiedTime, webViewLink) via drive.metadata.readonly; spreadsheet read/write uses spreadsheets.
export const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
] as const;

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
  expires_in?: number;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GisTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GisTokenClient;
  revoke?: (token: string, callback?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

// In-memory cache ONLY (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedUser: WorkspaceUser | null = null;
let tokenExpiresAt = 0;

function getOAuthClientId(): string {
  const fromEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID ?? '').trim()
      : '';
  return fromEnv || String(firebaseConfig.oAuthClientId ?? '').trim();
}

let gisScriptPromise: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In hanya tersedia di browser.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) {
    return gisScriptPromise;
  }

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisScriptPromise = null;
          reject(new Error('Gagal memuat Google Identity Services.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Gagal memuat Google Identity Services. Periksa koneksi internet Anda.'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

async function fetchGoogleUserProfile(accessToken: string): Promise<WorkspaceUser> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      return {
        uid: 'google-workspace-user',
        displayName: 'Akun Google Workspace',
        email: null,
        photoURL: null,
      };
    }
    const data = (await res.json()) as {
      sub?: string;
      name?: string;
      email?: string;
      picture?: string;
    };
    return {
      uid: data.sub || 'google-workspace-user',
      displayName: data.name ?? data.email ?? 'Akun Google Workspace',
      email: data.email ?? null,
      photoURL: data.picture ?? null,
    };
  } catch {
    return {
      uid: 'google-workspace-user',
      displayName: 'Akun Google Workspace',
      email: null,
      photoURL: null,
    };
  }
}

export const initAuth = (
  onAuthSuccess?: (user: WorkspaceUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  const token = getAccessToken();
  if (token && cachedUser) {
    onAuthSuccess?.(cachedUser, token);
  } else {
    onAuthFailure?.();
  }
  return () => {
    // No persistent listener required for in-memory GIS session
  };
};

export const googleSignIn = async (): Promise<{
  user: WorkspaceUser;
  accessToken: string;
} | null> => {
  const clientId = getOAuthClientId();
  if (!clientId) {
    throw new Error('Google OAuth Client ID belum dikonfigurasi.');
  }

  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services belum siap. Silakan coba lagi.');
  }

  const tokenResp = await new Promise<GisTokenResponse>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Gagal mendapatkan token akses Google Workspace.'
            )
          );
          return;
        }
        resolve(response);
      },
      error_callback: (err) => {
        reject(new Error(err.message || 'Jendela login Google ditutup atau dibatalkan.'));
      },
    });
    client.requestAccessToken({ prompt: 'consent select_account' });
  });

  const accessToken = tokenResp.access_token!;
  const expiresInSec = Math.max(60, Number(tokenResp.expires_in) || 3500);
  cachedAccessToken = accessToken;
  tokenExpiresAt = Date.now() + expiresInSec * 1000;
  cachedUser = await fetchGoogleUserProfile(accessToken);

  return { user: cachedUser, accessToken };
};

export const getAccessToken = (): string | null => {
  if (cachedAccessToken && tokenExpiresAt > 0 && Date.now() >= tokenExpiresAt) {
    cachedAccessToken = null;
    cachedUser = null;
    tokenExpiresAt = 0;
  }
  return cachedAccessToken;
};

export const clearCachedToken = () => {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
};

export const logout = async () => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedUser = null;
  tokenExpiresAt = 0;
  if (tokenToRevoke && typeof window !== 'undefined' && window.google?.accounts?.oauth2?.revoke) {
    await new Promise<void>((resolve) => {
      window.google!.accounts!.oauth2!.revoke!(tokenToRevoke, () => resolve());
    });
  }
};
