export interface Country {
  code: string;
  name: string;
}

export type ParcelSize = 'letter' | 'large-letter' | 'small-parcel' | 'medium-parcel' | 'tube' | 'large-parcel';

export interface SizeOption {
  id: ParcelSize;
  label: string;
  maxWeight: string;
  priceFrom: string;
  description: string;
  maxDimension: string;
  maxCombined: string;
}

export interface WeightOption {
  label: string;
  grams: number;
  price: string | null;
}

export interface SendingService {
  id: string;
  name: string;
  deliveryTime: string;
  carrier: 'Royal Mail' | 'Parcelforce';
  price: string;
  hasTracking: boolean;
  hasDeliveryPhoto: boolean;
  hasSignature: boolean;
  hasGuarantee: boolean;
  note?: string;
  applicableSizes?: string[];
  maxWeight?: number;
  domestic?: boolean;
}

export interface ValueCoverage {
  id: string;
  upTo: string;
  price: string;
}

export interface DestinationAddress {
  recipientName: string;
  companyName: string;
  addressLine1: string;
  addressLine2: string;
  townCity: string;
  county: string;
  postcode: string;
  country: string;
}

export interface CustomsItem {
  description: string;
  tariffCode: string;
  countryOfOrigin: string;
  quantity: number;
  weightGrams: number;
  weightUnit: 'grams' | 'kilograms';
  value: number;
}

export type CustomsCategory =
  | ''
  | 'Commercial Sample'
  | 'Gift'
  | 'Mixed Content'
  | 'Returned Goods'
  | 'Sale of Goods'
  | 'Other';

export interface HSCodeResult {
  code: string;
  description: string;
  confidence: number;
}

export interface SelfServeResult {
  code: string;
  description: string;
}

// SelfServe Classification API types
export interface SelfServeAttr {
  id: string;
  name: string;
  path: string | null;
  value: string;
  number: number | null;
  kindOf: string;
  def: string;
  frequency: number;
  part: boolean;
}

export interface SelfServeInteraction {
  id: string;
  name: string;
  label: string;
  category: string;
  type: 'SELECTION' | 'VALUED';
  heading: string;
  attrs: SelfServeAttr[];
  headings: string;
  inputType: string;
  selectedString: string;
  unSelectedString: string | null;
  selectedDefinition: string;
  ruleMismatch: boolean;
  hasOther: boolean;
  language: string;
  semanticAmbiguity: boolean;
  answerIsOther: boolean;
  answeredWithRule: boolean;
}

export interface SelfServeResponse {
  txId: string;
  languageCode: string;
  productDescription: string;
  currentItemName: string;
  currentSIP: string;
  currentItemDef: string;
  hsCode: string;
  assumedInteractions: SelfServeInteraction[];
  knownInteractions: SelfServeInteraction[];
  orderedInteractions: SelfServeInteraction[];
  currentItemInteraction: SelfServeInteraction | null;
  currentQuestionInteraction: SelfServeInteraction | null;
  potentialHeadings: string[];
  rational: string;
  duration: number;
  systemError: string | null;
  mixedContentError: string | null;
  multiItemError: string | null;
  itemOutOfScopeError: string | null;
  errorDetail: string | null;
  dataVersion: string;
  schedule: string;
}

export interface DutyQuote {
  duty: number;
  tax: number;
  total: number;
  currency: string;
}

export interface ScheduleNode {
  code: string;
  description: string;
  selfDescription: string;
  children: ScheduleNode[];
  isLeaf: boolean;
}

export interface SenderDetails {
  name: string;
  companyName: string;
  addressLine1: string;
  addressLine2: string;
  townCity: string;
  county: string;
  postcode: string;
  email: string;
  phone: string;
}

export interface OrderState {
  step: number;
  destination: string;
  parcelSize: ParcelSize | null;
  weightGrams: number | null;
  selectedService: string | null;
  valueCoverage: string | null;
  address: DestinationAddress;
  customsCategory: CustomsCategory;
  customsItems: CustomsItem[];
  sender: SenderDetails;
}
