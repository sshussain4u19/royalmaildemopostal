import type { Country } from '../types';

export const countries: Country[] = [
  { code: 'GB', name: 'United Kingdom' },
  { code: 'IE', name: 'Ireland (Republic)' },
  { code: 'US', name: 'USA - Mainland' },
  { code: 'AU', name: 'Australia - Mainland' },
  { code: 'CA', name: 'Canada' },
  { code: 'FR', name: 'France - Mainland' },
  { code: 'DE', name: 'Germany' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'BE', name: 'Belgium' },
  { code: 'PT', name: 'Portugal' },
  { code: 'SE', name: 'Sweden' },
  { code: 'NO', name: 'Norway' },
  { code: 'DK', name: 'Denmark' },
  { code: 'JP', name: 'Japan' },
  { code: 'CN', name: 'China' },
  { code: 'IN', name: 'India' },
  { code: 'BR', name: 'Brazil' },
  { code: 'NZ', name: 'New Zealand' },
];

export const customsCategories = [
  'Commercial Sample',
  'Gift',
  'Mixed Content',
  'Returned Goods',
  'Sale of Goods',
  'Other',
] as const;
