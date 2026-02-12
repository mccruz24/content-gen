import { useEffect, useState } from 'react';

export interface OAuthResult {
  platform: 'shopify' | 'meta' | null;
  status: 'success' | 'error' | null;
  message?: string;
}

export function useOAuthCallback(): OAuthResult {
  const [result, setResult] = useState<OAuthResult>({ platform: null, status: null });

  useEffect(() => {
    // OAuth callbacks redirect to: {FRONTEND_URL}?oauth=shopify&status=success#/integrations
    // With HashRouter, query params before the # are in window.location.search
    const params = new URLSearchParams(window.location.search);
    const platform = params.get('oauth') as 'shopify' | 'meta' | null;
    const status = params.get('status') as 'success' | 'error' | null;
    const message = params.get('message') || undefined;

    if (platform && status) {
      setResult({ platform, status, message });
      // Clean up the URL — remove query params, keep the hash
      const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  return result;
}
