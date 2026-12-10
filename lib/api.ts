const getApiBaseUrl = () => {
  const envUrl =
    process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  // Guard against deprecated Render service URLs
  if (
    envUrl &&
    !envUrl.includes('three60-backend-l6nc.onrender.com') &&
    !envUrl.includes('three60-backend-a17m.onrender.com') &&
    !envUrl.includes('three60-backend-4sv4.onrender.com')
  ) {
    return envUrl;
  }
  return typeof window !== 'undefined' &&
    window.location.hostname === 'localhost'
    ? 'http://localhost:5001'
    : 'https://api.360degreeglobalestate.org';
};

export const API_BASE_URL = getApiBaseUrl();

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token =
    typeof window !== 'undefined' ? localStorage.getItem('admin_jwt') : null;
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('admin_jwt');
      localStorage.removeItem('admin_user');
    }
    let errorMsg = `Request failed with status ${res.status}`;
    try {
      const errData = await res.json();
      errorMsg = errData.message || errData.error || errorMsg;
    } catch (_) {}
    throw new Error(errorMsg);
  }

  return res.json();
}

export default apiRequest;
