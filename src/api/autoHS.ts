import type { HSCodeResult } from '../types';
import { getAccessToken, clearTokenCache, markAuthFailure } from './auth';

interface ClassifyRequestItem {
  product_title: string;
  cod: string;
  image_url: string;
  product_url: string;
  price: string;
  product_category: string;
  product_description: string;
  attributes: Record<string, string>[];
}

const CONFIDENCE_MAP: Record<string, number> = {
  HIGH: 0.9,
  MID: 0.75,
  LOW: 0.4,
};

/**
 * Calls the Avalara AutoHS classify API to get HS code predictions.
 * Uses depth=full, api_version=v1, prediction_mode=standard.
 * When confidence is low (< 0.7), SelfServe should be triggered.
 */
export async function lookupAutoHS(
  description: string,
  destinationCountryCode?: string,
  price?: string,
  signal?: AbortSignal
): Promise<{
  results: HSCodeResult[];
  needsSelfServe: boolean;
}> {
  const token = await getAccessToken();

  const requestItem: ClassifyRequestItem = {
    product_title: description,
    cod: destinationCountryCode || 'US',
    image_url: 'https://placeholder.com/image.jpg',
    product_url: 'https://placeholder.com/product',
    price: price || '$10',
    product_category: '',
    product_description: '',
    attributes: [{}],
  };

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };

  let response = await fetch(
    '/api/classify?depth=full&api_version=v1&prediction_mode=standard',
    {
      method: 'POST',
      headers,
      body: JSON.stringify([requestItem]),
      signal,
    }
  );

  if (response.status === 401) {
    console.warn('[AutoHS] 401 — refreshing token and retrying');
    clearTokenCache();
    try {
      headers.Authorization = `Bearer ${await getAccessToken()}`;
    } catch {
      markAuthFailure();
      throw new Error('AutoHS: unable to refresh authentication token. Please wait and try again.');
    }
    response = await fetch(
      '/api/classify?depth=full&api_version=v1&prediction_mode=standard',
      { method: 'POST', headers, body: JSON.stringify([requestItem]), signal }
    );
  }

  if (!response.ok) {
    const text = await response.text();
    console.error('AutoHS classify failed:', response.status, text);
    throw new Error(`Classification failed (${response.status}): ${text}`);
  }

  const data: Array<{
    code: string | number;
    confidence: string;
    description: string;
  }> = await response.json();

  const results: HSCodeResult[] = data.map((item) => {
    const confidenceStr = (item.confidence || '').toUpperCase();
    const rawDesc = item.description || description;
    const parts = rawDesc.split('\t').filter(Boolean);
    const shortDescription = parts.length > 1 ? parts.slice(-2).join(' - ') : rawDesc;

    return {
      code: String(item.code),
      description: shortDescription,
      confidence: CONFIDENCE_MAP[confidenceStr] ?? 0.4,
    };
  });

  const highestConfidence = results.length > 0
    ? Math.max(...results.map((r) => r.confidence))
    : 0;

  return {
    results,
    needsSelfServe: highestConfidence < 0.7,
  };
}
