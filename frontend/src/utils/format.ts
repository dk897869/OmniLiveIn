export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (!err || typeof err !== 'object') return fallback;
  const e = err as {
    status?: string | number;
    error?: string;
    data?: {
      message?: string;
      details?: Array<{ field?: string; message?: string }>;
    };
    message?: string;
  };
  if (e.data?.details && Array.isArray(e.data.details) && e.data.details[0]?.message) {
    return e.data.details[0].message;
  }
  if (e.data?.message) return e.data.message;
  if (e.status === 'FETCH_ERROR') {
    return 'Cannot reach server (network or CORS blocked). Check backend URL & CLIENT_URL.';
  }
  return e.message || e.error || fallback;
}
