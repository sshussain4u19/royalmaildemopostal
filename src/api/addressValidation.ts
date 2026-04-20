export interface AddressValidationRequest {
  line1: string;
  line2?: string;
  city: string;
  region: string;
  country: string;
  postalCode: string;
  textCase?: 'Upper' | 'Lower';
}

export interface ValidatedAddress {
  line1: string;
  line2: string;
  line3: string;
  city: string;
  region: string;
  country: string;
  postalCode: string;
}

export interface AddressValidationMessage {
  summary: string;
  details: string;
  refersTo: string;
  severity: string;
  source: string;
}

export interface AddressValidationResult {
  validatedAddresses: ValidatedAddress[];
  messages: AddressValidationMessage[];
  isValid: boolean;
  hasChanges: boolean;
  changes: string[];
}

const SUPPORTED_COUNTRIES = ['US', 'CA'];

export function isAddressValidationSupported(countryCode: string): boolean {
  return SUPPORTED_COUNTRIES.includes(countryCode);
}

export async function validateAddress(
  address: AddressValidationRequest
): Promise<AddressValidationResult> {
  const payload: Record<string, string> = {
    line1: address.line1,
    city: address.city,
    region: address.region,
    country: address.country,
    postalCode: address.postalCode,
  };
  if (address.line2) payload.line2 = address.line2;
  if (address.textCase) payload.textCase = address.textCase;

  const resp = await fetch('/api/address/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Address validation failed (${resp.status}): ${text}`);
  }

  const data = await resp.json();

  const validated: ValidatedAddress[] = (data.validatedAddresses || []).map(
    (a: Record<string, string>) => ({
      line1: a.line1 || '',
      line2: a.line2 || '',
      line3: a.line3 || '',
      city: a.city || '',
      region: a.region || '',
      country: a.country || '',
      postalCode: a.postalCode || '',
    })
  );

  const messages: AddressValidationMessage[] = (data.messages || []).map(
    (m: Record<string, string>) => ({
      summary: m.summary || '',
      details: m.details || '',
      refersTo: m.refersTo || '',
      severity: m.severity || '',
      source: m.source || '',
    })
  );

  const hasErrors = messages.some(
    (m) => m.severity === 'Error'
  );

  const changes: string[] = [];
  if (validated.length > 0) {
    const v = validated[0];
    if (v.line1 && v.line1 !== address.line1) changes.push(`Street: "${address.line1}" → "${v.line1}"`);
    if (v.city && v.city !== address.city) changes.push(`City: "${address.city}" → "${v.city}"`);
    if (v.region && v.region !== address.region) changes.push(`Region: "${address.region}" → "${v.region}"`);
    if (v.postalCode && v.postalCode !== address.postalCode) changes.push(`Postal Code: "${address.postalCode}" → "${v.postalCode}"`);
  }

  return {
    validatedAddresses: validated,
    messages,
    isValid: !hasErrors && validated.length > 0,
    hasChanges: changes.length > 0,
    changes,
  };
}
