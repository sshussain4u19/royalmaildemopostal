import type { DutyQuote } from '../types';

interface QuotingItemParams {
  hsCode: string;
  itemValue: number;
  quantity: number;
  itemWeight: number;
  description?: string;
  countryOfOrigin?: string;
}

interface QuotingParams {
  destinationCountry: string;
  destinationRegion?: string;
  hsCode: string;
  itemValue: number;
  quantity: number;
  itemWeight: number;
  description?: string;
  countryOfOrigin?: string;
  currency?: string;
  additionalItems?: QuotingItemParams[];
}

const COMPANY_ID = 2764893;

const DEFAULT_REGIONS: Record<string, string> = {
  US: 'CA', CA: 'ON', GB: 'ENG', DE: 'BY', FR: 'IDF',
  AU: 'NSW', CN: 'SH', JP: 'TK', IN: 'MH', BR: 'SP', MX: 'CMX',
};

interface ClassParam {
  name: string;
  value: string;
  unit?: string;
}

const LIQUID_KEYWORDS = [
  'beverage', 'drink', 'juice', 'water', 'soda', 'cola', 'lemonade',
  'beer', 'wine', 'champagne', 'prosecco', 'cider', 'lager', 'ale', 'stout',
  'gin', 'rum', 'vodka', 'whisky', 'whiskey', 'brandy', 'tequila', 'bourbon', 'cognac', 'liquor', 'spirit',
  'perfume', 'aftershave', 'cologne', 'fragrance', 'eau de parfum', 'eau de toilette',
  'nail varnish', 'nail polish', 'nail gel',
  'oil', 'vinegar', 'sauce', 'syrup', 'honey',
  'shampoo', 'conditioner', 'lotion', 'cream', 'serum', 'moisturiser', 'moisturizer',
  'liquid', 'fluid', 'solution', 'tincture', 'elixir', 'extract',
  'milk', 'yoghurt', 'yogurt',
  'ink', 'dye', 'paint',
];

function isLiquidItem(description: string): boolean {
  if (!description) return false;
  const desc = description.toLowerCase();
  return LIQUID_KEYWORDS.some(kw => desc.includes(kw));
}

function buildClassificationParameters(
  item: { hsCode: string; itemValue: number; itemWeight: number; description?: string; countryOfOrigin?: string },
  currency: string,
): ClassParam[] {
  const cp: ClassParam[] = [
    { name: 'coo', value: item.countryOfOrigin || 'GB' },
    { name: 'price', value: item.itemValue.toFixed(2), unit: currency },
  ];

  if (item.hsCode) {
    cp.push({ name: 'hs_code', value: item.hsCode });
  }

  if (item.itemWeight > 0) {
    if (isLiquidItem(item.description || '')) {
      const litres = item.itemWeight / 1000;
      cp.push({ name: 'volume', value: litres.toFixed(2), unit: 'l' });
      console.debug('[Quoting] liquid detected — converted %dg to %sL volume', item.itemWeight, litres.toFixed(2));
    } else {
      cp.push({ name: 'weight', value: (item.itemWeight / 1000).toFixed(2), unit: 'kg' });
    }
  }

  return cp;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapQuoteResponse(data: any, currency: string): DutyQuote {
  let totalDuty = 0;
  let totalTax = 0;

  if (data.lines) {
    for (const line of data.lines) {
      if (line.costLines) {
        for (const cl of line.costLines) {
          const type = (cl.type || '').toUpperCase();
          if (type === 'DUTY') totalDuty += cl.value || 0;
          if (type === 'TAX') totalTax += cl.value || 0;
        }
      }

      // Fallback: try calculationSummary when costLines didn't yield values
      if (totalDuty === 0 && line.calculationSummary?.dutyCalculationSummary) {
        for (const s of line.calculationSummary.dutyCalculationSummary) {
          if ((s.name || '').toUpperCase() === 'DUTY') {
            totalDuty += parseFloat(s.value) || 0;
          }
        }
      }
      if (totalTax === 0 && line.calculationSummary?.taxCalculationSummary) {
        for (const s of line.calculationSummary.taxCalculationSummary) {
          if ((s.name || '').toUpperCase() === 'TAX') {
            totalTax += parseFloat(s.value) || 0;
          }
        }
      }
    }
  }

  totalDuty = Math.round(totalDuty * 100) / 100;
  totalTax = Math.round(totalTax * 100) / 100;

  return {
    duty: totalDuty,
    tax: totalTax,
    total: Math.round((totalDuty + totalTax) * 100) / 100,
    currency,
  };
}

/**
 * Calls the Avalara Cross-Border Quoting API to calculate duty and tax.
 * Modeled after the avalaraprepay LandedCostService implementation.
 */
export async function getDutyQuote(params: QuotingParams): Promise<DutyQuote> {
  const currency = params.currency || 'GBP';

  const allItems: { hsCode: string; itemValue: number; quantity: number; itemWeight: number; description?: string; countryOfOrigin?: string }[] = [
    {
      hsCode: params.hsCode,
      itemValue: params.itemValue,
      quantity: params.quantity,
      itemWeight: params.itemWeight,
      description: params.description,
      countryOfOrigin: params.countryOfOrigin,
    },
    ...(params.additionalItems || []),
  ];

  const lines = allItems.map((item, idx) => ({
    lineNumber: idx + 1,
    quantity: item.quantity,
    item: {
      itemCode: `ITEM-${idx + 1}`,
      description: item.description || '',
      classificationParameters: buildClassificationParameters(item, currency),
    },
  }));

  const request = {
    id: Math.random().toString(36).substring(2, 10),
    companyId: COMPANY_ID,
    currency,
    shipFrom: {
      country: 'GB',
    },
    shipTo: {
      country: params.destinationCountry,
      region: params.destinationRegion || DEFAULT_REGIONS[params.destinationCountry] || 'XX',
    },
    lines,
    type: 'QUOTE_ENHANCED10',
    shipmentType: 'postal',
  };

  const response = await fetch('/api/quote', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('Quote API failed:', response.status, text);
    throw new Error(`Quoting failed (${response.status})`);
  }

  const data = await response.json();
  return mapQuoteResponse(data, currency);
}
