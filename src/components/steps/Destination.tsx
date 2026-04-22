import { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronDown, Loader2, HelpCircle, CheckCircle2, AlertCircle, Calculator, ChevronRight, X, MessageSquare, ShieldAlert, TriangleAlert, ArrowRight } from 'lucide-react';
import type {
  OrderState, CustomsCategory, CustomsItem, HSCodeResult,
  DutyQuote, SelfServeResponse, SelfServeInteraction, SelfServeAttr, DestinationAddress, ScheduleNode,
} from '../../types';
import { countries, customsCategories } from '../../data/countries';
import { lookupAutoHS } from '../../api/autoHS';
import DpsPartyCheck, { type DpsCheckAggregate } from '../DpsPartyCheck';
import { startSelfServeClassification, continueSelfServeClassification, getImportSchedule } from '../../api/selfServe';
import { getDutyQuote } from '../../api/quoting';
import { checkItemAgainstRules, type ItemCheckResult } from '../../data/prohibitedItems';
import { checkCountryRestrictions, type CountryWarning } from '../../data/countryRules';
import { validateAddress, isAddressValidationSupported, type AddressValidationResult } from '../../api/addressValidation';

const DEFAULT_ADDRESSES: Record<string, DestinationAddress> = {
  US: { recipientName: 'John Smith', companyName: '', addressLine1: '1000 Main Street', addressLine2: 'Suite 200', townCity: 'Los Angeles', county: 'California', postcode: '90001', country: 'USA - Mainland' },
  CA: { recipientName: 'Jane Doe', companyName: '', addressLine1: '100 Queen Street West', addressLine2: '', townCity: 'Toronto', county: 'Ontario', postcode: 'M5H 2N2', country: 'Canada' },
  AU: { recipientName: 'James Wilson', companyName: '', addressLine1: '1 George Street', addressLine2: '', townCity: 'Sydney', county: 'New South Wales', postcode: '2000', country: 'Australia - Mainland' },
  FR: { recipientName: 'Marie Dupont', companyName: '', addressLine1: '10 Rue de Rivoli', addressLine2: '', townCity: 'Paris', county: 'Île-de-France', postcode: '75001', country: 'France - Mainland' },
  DE: { recipientName: 'Hans Mueller', companyName: '', addressLine1: '1 Friedrichstraße', addressLine2: '', townCity: 'Berlin', county: 'Berlin', postcode: '10117', country: 'Germany' },
  ES: { recipientName: 'Carlos Garcia', companyName: '', addressLine1: '1 Gran Vía', addressLine2: '', townCity: 'Madrid', county: 'Madrid', postcode: '28013', country: 'Spain' },
  IT: { recipientName: 'Marco Rossi', companyName: '', addressLine1: '1 Via del Corso', addressLine2: '', townCity: 'Rome', county: 'Lazio', postcode: '00186', country: 'Italy' },
  NL: { recipientName: 'Jan de Vries', companyName: '', addressLine1: '1 Damrak', addressLine2: '', townCity: 'Amsterdam', county: 'North Holland', postcode: '1012 LG', country: 'Netherlands' },
  JP: { recipientName: 'Taro Yamada', companyName: '', addressLine1: '1-1 Marunouchi', addressLine2: 'Chiyoda-ku', townCity: 'Tokyo', county: 'Tokyo', postcode: '100-0005', country: 'Japan' },
  CN: { recipientName: 'Wei Zhang', companyName: '', addressLine1: '1 Nanjing Road', addressLine2: 'Huangpu District', townCity: 'Shanghai', county: 'Shanghai', postcode: '200001', country: 'China' },
  IN: { recipientName: 'Raj Patel', companyName: '', addressLine1: '1 MG Road', addressLine2: '', townCity: 'Mumbai', county: 'Maharashtra', postcode: '400001', country: 'India' },
  BR: { recipientName: 'Pedro Silva', companyName: '', addressLine1: '1 Avenida Paulista', addressLine2: '', townCity: 'São Paulo', county: 'São Paulo', postcode: '01310-100', country: 'Brazil' },
  NZ: { recipientName: 'Sarah Brown', companyName: '', addressLine1: '1 Queen Street', addressLine2: '', townCity: 'Auckland', county: 'Auckland', postcode: '1010', country: 'New Zealand' },
  IE: { recipientName: 'Sean Murphy', companyName: '', addressLine1: '1 O\'Connell Street', addressLine2: '', townCity: 'Dublin', county: 'Dublin', postcode: 'D01 T2E8', country: 'Ireland (Republic)' },
  GB: { recipientName: 'David Jones', companyName: '', addressLine1: '1 Oxford Street', addressLine2: '', townCity: 'London', county: 'Greater London', postcode: 'W1D 1BS', country: 'United Kingdom' },
  BE: { recipientName: 'Luc Dubois', companyName: '', addressLine1: '1 Grand Place', addressLine2: '', townCity: 'Brussels', county: 'Brussels', postcode: '1000', country: 'Belgium' },
  PT: { recipientName: 'João Santos', companyName: '', addressLine1: '1 Rua Augusta', addressLine2: '', townCity: 'Lisbon', county: 'Lisbon', postcode: '1100-048', country: 'Portugal' },
  SE: { recipientName: 'Erik Johansson', companyName: '', addressLine1: '1 Drottninggatan', addressLine2: '', townCity: 'Stockholm', county: 'Stockholm', postcode: '111 51', country: 'Sweden' },
  NO: { recipientName: 'Lars Hansen', companyName: '', addressLine1: '1 Karl Johans gate', addressLine2: '', townCity: 'Oslo', county: 'Oslo', postcode: '0154', country: 'Norway' },
  DK: { recipientName: 'Mads Nielsen', companyName: '', addressLine1: '1 Strøget', addressLine2: '', townCity: 'Copenhagen', county: 'Capital Region', postcode: '1050', country: 'Denmark' },
};

interface DestinationProps {
  order: OrderState;
  onUpdate: (updates: Partial<OrderState>) => void;
  onNext: () => void;
  onPrev: () => void;
  onDutyQuote: (quote: DutyQuote | null) => void;
  dutyInfo: DutyQuote | null;
}

export default function Destination({ order, onUpdate, onNext, onPrev, onDutyQuote, dutyInfo }: DestinationProps) {
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [isOriginOpen, setIsOriginOpen] = useState(false);
  const [hsLoading, setHsLoading] = useState(false);
  const [hsResults, setHsResults] = useState<HSCodeResult[]>([]);
  const [hsConfidence, setHsConfidence] = useState<'high' | 'low' | null>(null);
  const [hsError, setHsError] = useState<string | null>(null);
  const [dutyLoading, setDutyLoading] = useState(false);

  // SelfServe state
  const [selfServeOpen, setSelfServeOpen] = useState(false);
  const [selfServeLoading, setSelfServeLoading] = useState(false);
  const [selfServeTxId, setSelfServeTxId] = useState<string | null>(null);
  const [selfServeQuestion, setSelfServeQuestion] = useState<SelfServeInteraction | null>(null);
  const [selfServeHsCode, setSelfServeHsCode] = useState<string | null>(null);
  const [selfServeRounds, setSelfServeRounds] = useState(0);
  const [selfServeError, setSelfServeError] = useState<string | null>(null);
  const [selfServeHistory, setSelfServeHistory] = useState<Array<{ question: string; answer: string }>>([]);
  const [scheduleNodes, setScheduleNodes] = useState<ScheduleNode[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const [itemWarnings, setItemWarnings] = useState<ItemCheckResult[]>([]);
  const [countryWarnings, setCountryWarnings] = useState<CountryWarning[]>([]);

  // Address validation state
  const [addrValidating, setAddrValidating] = useState(false);
  const [addrValidation, setAddrValidation] = useState<AddressValidationResult | null>(null);
  const [addrValidationError, setAddrValidationError] = useState<string | null>(null);

  // Denied Party Screening (recipient only — sender is screened on the Sender step).
  const [recipientDps, setRecipientDps] = useState<DpsCheckAggregate | null>(null);
  const [ackRecipientManualReview, setAckRecipientManualReview] = useState(false);

  const descriptionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tracks the in-flight AutoHS classify request so we can abort it if the
  // user keeps typing before the response comes back.
  const hsAbortRef = useRef<AbortController | null>(null);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const originDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target as Node)) {
        setIsCategoryOpen(false);
      }
      if (originDropdownRef.current && !originDropdownRef.current.contains(e.target as Node)) {
        setIsOriginOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Abort any pending AutoHS classify call on unmount.
  useEffect(() => {
    return () => {
      if (descriptionTimeoutRef.current) {
        clearTimeout(descriptionTimeoutRef.current);
        descriptionTimeoutRef.current = null;
      }
      if (hsAbortRef.current) {
        hsAbortRef.current.abort();
        hsAbortRef.current = null;
      }
    };
  }, []);

  // Auto-fill default address when destination country is set and address is empty
  useEffect(() => {
    if (!order.destination) return;
    const destCountry = countries.find(c => c.name === order.destination);
    if (!destCountry) return;
    const defaultAddr = DEFAULT_ADDRESSES[destCountry.code];
    if (!defaultAddr) return;

    const addrEmpty = !order.address.recipientName && !order.address.addressLine1 && !order.address.townCity;
    if (addrEmpty) {
      onUpdate({ address: { ...defaultAddr } });
    }
  }, [order.destination]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore classification + duty state when component remounts (e.g. after Previous navigation)
  const hasRestoredRef = useRef(false);
  useEffect(() => {
    if (hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const item = order.customsItems[0];
    if (item?.tariffCode) {
      setHsResults([{ code: item.tariffCode, description: item.description || `HS ${item.tariffCode}`, confidence: 1 }]);
      setHsConfidence('high');
    }
    if (dutyInfo) {
      setDutyResult(dutyInfo);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-check country-specific restrictions when HS code or destination changes
  useEffect(() => {
    if (hsResults.length === 0 || hsConfidence !== 'high') {
      setCountryWarnings([]);
      return;
    }
    const destCountry = countries.find(c => c.name === order.destination);
    if (!destCountry) return;

    const code = hsResults[0].code;
    const desc = order.customsItems[0]?.description || '';
    const warnings = checkCountryRestrictions(code, destCountry.code, desc);
    setCountryWarnings(warnings);
  }, [hsResults, hsConfidence, order.destination, order.customsItems]);

  const [activeItemIndex, setActiveItemIndex] = useState(0);

  const emptyItem: CustomsItem = {
    description: '',
    tariffCode: '',
    countryOfOrigin: '',
    quantity: 1,
    weightGrams: order.weightGrams || 750,
    weightUnit: 'grams' as const,
    value: 0,
  };

  const currentItem = order.customsItems[activeItemIndex] || emptyItem;

  // Refs to avoid stale closures in debounced callbacks
  const currentItemRef = useRef(currentItem);
  currentItemRef.current = currentItem;
  const activeItemIndexRef = useRef(activeItemIndex);
  activeItemIndexRef.current = activeItemIndex;

  const updateItem = useCallback((updates: Partial<CustomsItem>) => {
    const idx = activeItemIndexRef.current;
    const items = [...order.customsItems];
    items[idx] = { ...(items[idx] || emptyItem), ...updates };
    onUpdate({ customsItems: items });
  }, [onUpdate, order.customsItems]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAddItem = () => {
    const items = [...order.customsItems, { ...emptyItem }];
    onUpdate({ customsItems: items });
    setActiveItemIndex(items.length - 1);
    resetSelfServe();
    setHsResults([]);
    setHsConfidence(null);
    setHsError(null);
    setItemWarnings([]);
    setCountryWarnings([]);
    setDutyResult(null);
  };

  const handleRemoveItem = (idx: number) => {
    if (order.customsItems.length <= 1) return;
    const items = order.customsItems.filter((_, i) => i !== idx);
    onUpdate({ customsItems: items });
    if (activeItemIndex >= items.length) {
      setActiveItemIndex(items.length - 1);
    } else if (idx < activeItemIndex) {
      setActiveItemIndex(activeItemIndex - 1);
    }
    if (idx === activeItemIndex) {
      resetSelfServe();
      setHsResults([]);
      setHsConfidence(null);
      setItemWarnings([]);
      setCountryWarnings([]);
      setDutyResult(null);
    }
  };

  const handleSwitchItem = (idx: number) => {
    if (idx === activeItemIndex) return;
    setActiveItemIndex(idx);
    resetSelfServe();
    setDutyResult(null);
    const item = order.customsItems[idx];
    if (item?.tariffCode) {
      setHsResults([{ code: item.tariffCode, description: item.description || `HS ${item.tariffCode}`, confidence: 1 }]);
      setHsConfidence('high');
    } else {
      setHsResults([]);
      setHsConfidence(null);
    }
    setHsError(null);
    setItemWarnings(item ? checkItemAgainstRules(item.description) : []);
  };

  // Keep refs to latest callbacks for use in async/timeout closures
  const updateItemRef = useRef(updateItem);
  updateItemRef.current = updateItem;

  const resetSelfServe = () => {
    setSelfServeOpen(false);
    setSelfServeLoading(false);
    setSelfServeTxId(null);
    setSelfServeQuestion(null);
    setSelfServeHsCode(null);
    setSelfServeRounds(0);
    setSelfServeError(null);
    setSelfServeHistory([]);
    setScheduleNodes([]);
    setScheduleLoading(false);
  };

  const processSelfServeResponse = useCallback((data: SelfServeResponse, round: number) => {
    console.debug('[processSelfServeResponse] round:', round, {
      hsCode: data.hsCode,
      txId: data.txId,
      hasQuestion: !!data.currentQuestionInteraction,
      potentialHeadings: data.potentialHeadings,
      systemError: data.systemError,
      errorDetail: data.errorDetail,
    });

    // Only treat explicitly non-empty error fields as real errors.
    // The API often populates errorDetail with metadata even on success.
    const isTrueError = (v: string | null | undefined): v is string =>
      typeof v === 'string' && v.trim().length > 0;

    // Only systemError and multiItemError are blocking (per ClassyVue2 / eccn-app).
    // mixedContentError is informational — the API often returns results alongside it.
    if (isTrueError(data.systemError)) {
      setSelfServeLoading(false);
      const detail = isTrueError(data.errorDetail) ? ` (${data.errorDetail})` : '';
      setSelfServeError(`${data.systemError}${detail}`);
      console.error('[SelfServe] SYSTEM ERROR — full response:', JSON.stringify(data));
      return;
    }
    if (isTrueError(data.multiItemError)) {
      setSelfServeLoading(false);
      setSelfServeError(data.multiItemError);
      return;
    }

    setSelfServeTxId(data.txId);
    setSelfServeRounds(round);

    if (data.hsCode && data.hsCode.length > 0) {
      setSelfServeHsCode(data.hsCode);
      setSelfServeQuestion(null);
      setSelfServeLoading(false);
      fetchScheduleForCode(data.hsCode);
      return;
    }

    if (data.currentQuestionInteraction) {
      const q = data.currentQuestionInteraction;
      console.debug('[SelfServe] question type:', q.type, 'label:', q.label, 'id:', q.id);
      const selectableAttrs = q.attrs.filter(a => a.name !== 'other');
      const hasOtherAttr = q.hasOther && q.attrs.some(a => a.name === 'other');

      if (selectableAttrs.length === 0 && !hasOtherAttr) {
        setSelfServeLoading(false);
        setSelfServeError('No selectable options available — try a more specific description');
        return;
      }

      setSelfServeQuestion(q);
      setSelfServeLoading(false);
      return;
    }

    // Fallback: use potentialHeadings when no more questions
    if (data.potentialHeadings && data.potentialHeadings.length > 0) {
      const bestCode = data.potentialHeadings[0];
      console.debug('[SelfServe] using potentialHeadings:', data.potentialHeadings);
      setSelfServeHsCode(bestCode);
      setSelfServeQuestion(null);
      setSelfServeLoading(false);
      fetchScheduleForCode(bestCode);
      return;
    }

    setSelfServeLoading(false);
        setSelfServeError('We couldn\'t find a match — please describe your item differently or enter the tariff code manually');
  }, []);

  const fetchScheduleForCode = useCallback(async (hsCode: string) => {
    const destCountry = countries.find(c => c.name === order.destination);
    const destCode = destCountry?.code || 'US';

    setScheduleLoading(true);
    setScheduleNodes([]);
    try {
      const leaves = await getImportSchedule(hsCode, 'GB', destCode);
      setScheduleNodes(leaves);
      if (leaves.length === 0) {
        setHsResults([{ code: hsCode, description: `HS ${hsCode}`, confidence: 1 }]);
        setHsConfidence('high');
        setSelfServeOpen(false);
        updateItemRef.current({ tariffCode: hsCode });
      }
    } catch {
      setHsResults([{ code: hsCode, description: `HS ${hsCode}`, confidence: 1 }]);
      setHsConfidence('high');
      setSelfServeOpen(false);
      updateItemRef.current({ tariffCode: hsCode });
    } finally {
      setScheduleLoading(false);
    }
  }, [order.destination]);

  const handleSelectScheduleNode = (node: ScheduleNode) => {
    const desc = [node.selfDescription, node.description].filter(Boolean).join(' — ') || `HS ${node.code}`;
    updateItem({ tariffCode: node.code });
    setHsResults([{ code: node.code, description: desc, confidence: 1 }]);
    setHsConfidence('high');
    setScheduleNodes([]);
    setSelfServeHsCode(node.code);
    setSelfServeOpen(false);
    setDutyResult(null);
  };

  const triggerSelfServe = useCallback(async (description: string, _hsCode6: string) => {
    setSelfServeLoading(true);
    setSelfServeError(null);
    try {
      const destCountry = countries.find(c => c.name === order.destination);
      const destCode = destCountry?.code || 'US';

      const data = await startSelfServeClassification(description, destCode);
      processSelfServeResponse(data, 1);
    } catch (err) {
      setSelfServeLoading(false);
      setSelfServeError(err instanceof Error ? err.message : 'Item identification failed — please try again');
      console.error('SelfServe START error:', err);
    }
  }, [order.destination, processSelfServeResponse]);

  const triggerSelfServeRef = useRef(triggerSelfServe);
  triggerSelfServeRef.current = triggerSelfServe;

  const handleSelfServeAnswer = async (interactionId: string, attr: SelfServeAttr) => {
    if (!selfServeTxId) {
      setSelfServeError('Session expired — please try again');
      return;
    }

    const q = selfServeQuestion;
    const qType = q?.type ?? 'SELECTION';

    // Build values array based on question type
    let values: { first: string | number; second: string }[];

    if (qType === 'VALUED' && q) {
      // VALUED (composition): send ALL attrs with the selected one at 100% and others at 0%
      values = q.attrs.map(a => ({
        first: a.id === attr.id ? 100 : 0,
        second: a.id,
      }));
    } else {
      // SELECTION: send single value { first: attrId, second: attrName }
      values = [{ first: attr.id, second: attr.name }];
    }

    console.debug('[SelfServe] answer:', { questionType: qType, selectedAttr: attr.name, values });

    const questionLabel = q
      ? q.label.replace(/_/g, ' ')
      : `Question ${selfServeRounds}`;
    setSelfServeHistory(prev => [...prev, { question: questionLabel, answer: attr.name }]);

    setSelfServeLoading(true);
    setSelfServeQuestion(null);
    setSelfServeError(null);

    try {
      const data = await continueSelfServeClassification(
        selfServeTxId, interactionId, values,
      );
      processSelfServeResponse(data, selfServeRounds + 1);
    } catch (err) {
      setSelfServeLoading(false);
      setSelfServeError(err instanceof Error ? err.message : 'Something went wrong — please try again');
      console.error('SelfServe CONTINUE error:', err);
    }
  };

  // Auto-scroll chat container internally (without moving the page)
  useEffect(() => {
    if (!selfServeOpen) return;
    const container = chatScrollRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [selfServeOpen, selfServeHistory, selfServeQuestion, selfServeLoading, selfServeHsCode, selfServeError, scheduleNodes, scheduleLoading]);

  const handleDescriptionChange = (description: string) => {
    updateItem({ description });

    // Cancel any pending debounce AND any in-flight classify request so a
    // stale response can't clobber the UI after the user keeps typing.
    if (descriptionTimeoutRef.current) {
      clearTimeout(descriptionTimeoutRef.current);
      descriptionTimeoutRef.current = null;
    }
    if (hsAbortRef.current) {
      hsAbortRef.current.abort();
      hsAbortRef.current = null;
    }

    setHsResults([]);
    setHsConfidence(null);
    setHsError(null);
    setHsLoading(false);
    resetSelfServe();

    setItemWarnings(checkItemAgainstRules(description));

    if (description.trim().length < 3) return;

    // Wait until the user pauses typing before firing classification,
    // so we don't spam the AutoHS API on every keystroke.
    descriptionTimeoutRef.current = setTimeout(async () => {
      const controller = new AbortController();
      hsAbortRef.current = controller;

      setHsLoading(true);
      setHsError(null);
      try {
        const destCountry = countries.find(c => c.name === order.destination);
        const item = currentItemRef.current;
        const priceStr = item.value > 0 ? `$${item.value.toFixed(2)}` : undefined;
        const result = await lookupAutoHS(description, destCountry?.code, priceStr, controller.signal);

        // If a newer keystroke aborted/replaced this request while it was in
        // flight, ignore the stale response.
        if (controller.signal.aborted || hsAbortRef.current !== controller) return;

        setHsResults(result.results);

        if (!result.needsSelfServe && result.results.length > 0) {
          setHsConfidence('high');
          const bestResult = result.results[0];
          updateItemRef.current({ description, tariffCode: bestResult.code });
        } else {
          setHsConfidence('low');
          if (result.results.length > 0) {
            updateItemRef.current({ description, tariffCode: result.results[0].code });
          }

          // Auto-launch guided classification when confidence is low
          if (result.results.length > 0) {
            const hsCode6 = String(result.results[0].code).substring(0, 6);
            resetSelfServe();
            setSelfServeOpen(true);
            triggerSelfServeRef.current(description, hsCode6);
          }
        }
      } catch (err) {
        // Aborts are expected when the user keeps typing — swallow them.
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setHsConfidence(null);
        setHsError(err instanceof Error ? err.message : 'Classification failed');
      } finally {
        if (hsAbortRef.current === controller) {
          hsAbortRef.current = null;
          setHsLoading(false);
        }
      }
    }, 1200);
  };

  const handleSelectHsResult = (result: HSCodeResult) => {
    updateItem({ tariffCode: result.code });
    setHsConfidence('high');
    resetSelfServe();
  };

  const handleValueChange = (value: number) => {
    updateItem({ value });
  };

  const handleQuantityChange = (quantity: number) => {
    updateItem({ quantity });
  };

  const handleTariffManualChange = (tariffCode: string) => {
    updateItem({ tariffCode });
  };

  const [dutyError, setDutyError] = useState<string | null>(null);
  const [dutyResult, setDutyResult] = useState<DutyQuote | null>(null);

  const handleConfirmAndCalculate = async () => {
    setDutyError(null);
    setDutyResult(null);

    if (recipientDps?.status === 'failed') {
      setDutyError(
        'Recipient is on a denied-party list — shipment is blocked. Review the screening panel above.'
      );
      return;
    }
    if (recipientDps?.status === 'manual_review' && !ackRecipientManualReview) {
      setDutyError(
        'Recipient has a potential denied-party match. Please review and acknowledge the screening panel above before proceeding.'
      );
      return;
    }

    const item = currentItemRef.current;

    console.debug('[DutyCalc] triggered with item:', {
      tariffCode: item.tariffCode,
      value: item.value,
      quantity: item.quantity,
      description: item.description,
      destination: order.destination,
    });

    if (!item.tariffCode) {
      setDutyError('A tariff code is required — classify an item or enter one manually');
      return;
    }
    if (!item.value || item.value <= 0) {
      setDutyError('Please enter an item value greater than zero');
      return;
    }
    if (item.quantity < 1) {
      setDutyError('Quantity must be at least 1');
      return;
    }

    const destCountry = countries.find(c => c.name === order.destination);
    if (!destCountry) {
      setDutyError('Destination country is required');
      return;
    }

    setDutyLoading(true);
    try {
      const originCountry = item.countryOfOrigin
        ? (countries.find(c => c.name === item.countryOfOrigin)?.code || 'GB')
        : 'GB';

      const additionalItems = order.customsItems
        .filter((_, i) => i !== activeItemIndexRef.current)
        .filter(it => it.tariffCode && it.value > 0)
        .map(it => ({
          hsCode: it.tariffCode,
          itemValue: it.value,
          quantity: it.quantity,
          itemWeight: it.weightGrams,
          description: it.description,
          countryOfOrigin: it.countryOfOrigin
            ? (countries.find(c => c.name === it.countryOfOrigin)?.code || 'GB')
            : 'GB',
        }));

      console.debug('[DutyCalc] calling getDutyQuote:', {
        destinationCountry: destCountry.code,
        hsCode: item.tariffCode,
        itemValue: item.value,
        quantity: item.quantity,
        originCountry,
        additionalItems: additionalItems.length,
      });

      const quote = await getDutyQuote({
        destinationCountry: destCountry.code,
        hsCode: item.tariffCode,
        itemValue: item.value,
        quantity: item.quantity,
        itemWeight: item.weightGrams,
        description: item.description,
        countryOfOrigin: originCountry,
        currency: 'GBP',
        additionalItems,
      });

      console.debug('[DutyCalc] quote result:', quote);
      setDutyResult(quote);
      onDutyQuote(quote);
    } catch (err) {
      onDutyQuote(null);
      setDutyError(err instanceof Error ? err.message : 'Duty calculation failed — please try again');
      console.error('[DutyCalc] Quote API error:', err);
    } finally {
      setDutyLoading(false);
    }
  };

  const lastValidatedAddrRef = useRef<string>('');

  const updateAddress = (field: string, value: string) => {
    onUpdate({
      address: { ...order.address, [field]: value },
    });
  };

  const destCountryForValidation = countries.find(c => c.name === order.destination);
  const canValidateAddress = destCountryForValidation && isAddressValidationSupported(destCountryForValidation.code);

  const getAddrFingerprint = useCallback(() => {
    const a = order.address;
    return `${a.addressLine1}|${a.addressLine2}|${a.townCity}|${a.county}|${a.postcode}|${destCountryForValidation?.code || ''}`;
  }, [order.address, destCountryForValidation]);

  // Fires when user leaves any address input field
  const handleAddressBlur = useCallback(async () => {
    if (!canValidateAddress || !destCountryForValidation) return;
    const addr = order.address;
    if (!addr.addressLine1 || !addr.townCity) return;

    const fingerprint = getAddrFingerprint();
    if (fingerprint === lastValidatedAddrRef.current) return;

    lastValidatedAddrRef.current = fingerprint;
    setAddrValidating(true);
    setAddrValidation(null);
    setAddrValidationError(null);

    try {
      const result = await validateAddress({
        line1: addr.addressLine1,
        line2: addr.addressLine2 || undefined,
        city: addr.townCity,
        region: addr.county,
        country: destCountryForValidation.code,
        postalCode: addr.postcode,
      });
      setAddrValidation(result);
    } catch (err) {
      setAddrValidationError(err instanceof Error ? err.message : 'Address validation failed');
    } finally {
      setAddrValidating(false);
    }
  }, [canValidateAddress, destCountryForValidation, order.address, getAddrFingerprint]);

  const handleAcceptValidatedAddress = () => {
    if (!addrValidation || addrValidation.validatedAddresses.length === 0) return;
    const v = addrValidation.validatedAddresses[0];
    const newAddr = {
      ...order.address,
      addressLine1: v.line1 || order.address.addressLine1,
      addressLine2: v.line2 || order.address.addressLine2,
      townCity: v.city || order.address.townCity,
      county: v.region || order.address.county,
      postcode: v.postalCode || order.address.postcode,
    };
    lastValidatedAddrRef.current = `${newAddr.addressLine1}|${newAddr.addressLine2}|${newAddr.townCity}|${newAddr.county}|${newAddr.postcode}|${destCountryForValidation?.code || ''}`;
    onUpdate({ address: newAddr });
    setAddrValidation(null);
  };

  const itemWeight = currentItem.quantity * currentItem.weightGrams;
  const itemValue = currentItem.quantity * currentItem.value;
  const totalWeight = order.customsItems.reduce((sum, it) => sum + it.quantity * it.weightGrams, 0);
  const totalValue = order.customsItems.reduce((sum, it) => sum + it.quantity * it.value, 0);

  const dpsBlocks = recipientDps?.status === 'failed';
  const dpsRequiresAck = recipientDps?.status === 'manual_review' && !ackRecipientManualReview;

  const canContinue =
    !!order.address.recipientName &&
    !!order.address.addressLine1 &&
    !!order.address.townCity &&
    !!order.customsCategory &&
    !!currentItem.description &&
    !!currentItem.tariffCode &&
    currentItem.value > 0 &&
    !dpsBlocks &&
    !dpsRequiresAck;

  const handleOpenSelfServe = () => {
    resetSelfServe();
    setSelfServeOpen(true);
    if (hsResults.length > 0) {
      const hsCode6 = String(hsResults[0].code).substring(0, 6);
      triggerSelfServe(currentItem.description, hsCode6);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-rm-dark mb-6">Where's your item going?</h1>

      {/* Destination Address */}
      <div className="bg-white border border-rm-border rounded-lg p-6 mb-6">
        <div className="flex items-start justify-between mb-6">
          <h2 className="text-lg font-bold text-rm-dark">Destination address</h2>
          <span className="text-rm-red text-sm">*indicates a required field</span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Recipient name</label>
            <input
              type="text"
              value={order.address.recipientName}
              onChange={(e) => updateAddress('recipientName', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
            <p className="text-rm-red text-xs mt-0.5">* (Recipient name or company name is required)</p>
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Or company name</label>
            <input
              type="text"
              value={order.address.companyName}
              onChange={(e) => updateAddress('companyName', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">
              Address line 1 <span className="text-rm-red">*</span>
            </label>
            <input
              type="text"
              value={order.address.addressLine1}
              onChange={(e) => updateAddress('addressLine1', e.target.value)}
              onBlur={handleAddressBlur}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Address line 2</label>
            <input
              type="text"
              value={order.address.addressLine2}
              onChange={(e) => updateAddress('addressLine2', e.target.value)}
              onBlur={handleAddressBlur}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
        </div>

        <div className="text-right mb-4">
          <a href="#" className="text-rm-blue text-sm hover:underline">
            Add another address line
          </a>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">
              Town / City <span className="text-rm-red">*</span>
            </label>
            <input
              type="text"
              value={order.address.townCity}
              onChange={(e) => updateAddress('townCity', e.target.value)}
              onBlur={handleAddressBlur}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">County</label>
            <input
              type="text"
              value={order.address.county}
              onChange={(e) => updateAddress('county', e.target.value)}
              onBlur={handleAddressBlur}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-2">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Postcode</label>
            <input
              type="text"
              value={order.address.postcode}
              onChange={(e) => updateAddress('postcode', e.target.value)}
              onBlur={handleAddressBlur}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Country</label>
            <input
              type="text"
              value={order.destination}
              disabled
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm bg-gray-50 text-rm-gray"
            />
          </div>
        </div>

        <div className="text-right mb-4">
          <a href="#" className="text-rm-blue text-sm hover:underline">
            Change destination country?
          </a>
        </div>

        {/* Address Validation — US & Canada only (auto-triggered) */}
        {canValidateAddress && (
          <div className="border-t border-rm-border pt-4">
            {addrValidating && (
              <div className="flex items-center gap-2 text-sm text-rm-gray">
                <Loader2 size={14} className="animate-spin" />
                <span>Validating address...</span>
              </div>
            )}

            {addrValidationError && !addrValidating && (
              <div className="flex items-center gap-2 text-sm text-rm-red">
                <AlertCircle size={16} />
                <span>{addrValidationError}</span>
              </div>
            )}

            {addrValidation && !addrValidating && (
              <>
                {addrValidation.isValid && !addrValidation.hasChanges && (
                  <div className="flex items-center gap-2 px-4 py-3 bg-green-50 border border-green-200 rounded-lg">
                    <CheckCircle2 size={18} className="text-green-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-green-800">Address Verified</p>
                      <p className="text-xs text-green-600">The address is valid and matches postal records.</p>
                    </div>
                  </div>
                )}

                {addrValidation.isValid && addrValidation.hasChanges && (
                  <div className="border border-amber-200 rounded-lg overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border-b border-amber-200">
                      <AlertCircle size={16} className="text-amber-600 flex-shrink-0" />
                      <span className="text-sm font-semibold text-amber-800">Address Corrections Suggested</span>
                    </div>
                    <div className="px-4 py-3 bg-white space-y-1.5">
                      {addrValidation.changes.map((change, i) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <ArrowRight size={12} className="text-amber-500 flex-shrink-0" />
                          <span className="text-rm-dark">{change}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-t border-amber-200">
                      <button
                        type="button"
                        onClick={handleAcceptValidatedAddress}
                        className="inline-flex items-center gap-1.5 bg-rm-green text-white font-semibold px-4 py-1.5 rounded text-sm hover:bg-green-700 transition-colors"
                      >
                        <CheckCircle2 size={14} />
                        Accept Corrections
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          lastValidatedAddrRef.current = `${order.address.addressLine1}|${order.address.addressLine2}|${order.address.townCity}|${order.address.county}|${order.address.postcode}|${destCountryForValidation?.code || ''}`;
                          setAddrValidation(null);
                        }}
                        className="text-sm text-rm-gray hover:text-rm-dark transition-colors"
                      >
                        Keep Original
                      </button>
                    </div>
                  </div>
                )}

                {!addrValidation.isValid && (
                  <div className="border border-red-200 rounded-lg overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-red-50 border-b border-red-200">
                      <AlertCircle size={16} className="text-red-600 flex-shrink-0" />
                      <span className="text-sm font-semibold text-red-800">Address Could Not Be Verified</span>
                    </div>
                    <div className="px-4 py-3 bg-white space-y-1.5">
                      {addrValidation.messages.filter(m => m.severity === 'Error').map((m, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm">
                          <span className="mt-1 w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                          <span className="text-red-700">{m.summary}{m.details ? ` — ${m.details}` : ''}</span>
                        </div>
                      ))}
                      {addrValidation.messages.filter(m => m.severity === 'Error').length === 0 && (
                        <p className="text-sm text-red-700">The address could not be matched to a valid postal address. Please check and correct the details above.</p>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <DpsPartyCheck
        label="Recipient screening (denied party lists)"
        parties={[
          {
            name: order.address.recipientName,
            companyName: order.address.companyName,
            country: countries.find((c) => c.name === order.destination)?.code,
            address: [
              order.address.addressLine1,
              order.address.addressLine2,
              order.address.townCity,
              order.address.county,
              order.address.postcode,
            ]
              .filter(Boolean)
              .join(', '),
            partyType: 'recipient',
          },
        ]}
        onStatusChange={(agg) => {
          setRecipientDps(agg);
          if (agg?.status !== 'manual_review') setAckRecipientManualReview(false);
        }}
      />

      {recipientDps?.status === 'manual_review' && (
        <label className="mt-3 mb-6 flex items-start gap-2 text-sm bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 cursor-pointer">
          <input
            type="checkbox"
            checked={ackRecipientManualReview}
            onChange={(e) => setAckRecipientManualReview(e.target.checked)}
            className="mt-0.5"
          />
          <span className="text-amber-900">
            This recipient has a potential match on a denied-party list. I have reviewed
            the matches above and accept responsibility to proceed with shipping.
          </span>
        </label>
      )}

      {recipientDps?.status === 'failed' && (
        <div className="mt-3 mb-6 text-sm bg-red-50 border border-red-300 rounded-lg px-4 py-3 text-red-900 font-semibold">
          Recipient is a high-confidence match on a denied-party list. Shipment is blocked —
          expand the screening panel above to see the matched listing(s).
        </div>
      )}

      {(!recipientDps || recipientDps.status === 'passed') && <div className="mb-6" />}

      {/* Customs Declaration */}
      <div className="bg-white border border-rm-border rounded-lg p-6">
        <div className="flex items-start justify-between mb-4">
          <h2 className="text-lg font-bold text-rm-dark">What does your package contain?</h2>
          <span className="text-rm-red text-sm">*indicates a required field</span>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 text-sm text-rm-dark">
          <p>
            The destination you are sending to means that we need a bit more information about your items.
            This mean you may get additional labels to print, and the information may be sent electronically
            to the relevant authorities at the destination.{' '}
            <a href="#" className="text-rm-blue hover:underline">
              Get more help with providing item details and sending items abroad.
            </a>
          </p>
        </div>

        {/* Customs category */}
        <div className="flex items-center gap-4 mb-6">
          <label className="text-sm font-bold text-rm-dark min-w-[160px]">
            Customs declaration category <span className="text-rm-red">*</span>
          </label>
          <div className="relative flex-1" ref={categoryDropdownRef}>
            <button
              type="button"
              onClick={() => setIsCategoryOpen(!isCategoryOpen)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-left flex items-center justify-between hover:border-rm-dark transition-colors bg-white text-sm"
            >
              <span className={order.customsCategory ? 'text-rm-dark' : 'text-rm-gray'}>
                {order.customsCategory || 'Please select...'}
              </span>
              <ChevronDown
                size={18}
                className={`text-rm-gray transition-transform ${isCategoryOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isCategoryOpen && (
              <div className="absolute z-50 w-full bg-white border border-rm-border rounded-b shadow-lg">
                {customsCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onUpdate({ customsCategory: cat as CustomsCategory });
                      setIsCategoryOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-green-50 transition-colors ${
                      order.customsCategory === cat ? 'font-bold' : ''
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="text-rm-gray hover:text-rm-dark">
            <HelpCircle size={20} />
          </button>
        </div>

        {/* Item tabs */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {order.customsItems.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSwitchItem(idx)}
              className={`relative px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                idx === activeItemIndex
                  ? 'bg-rm-green text-white'
                  : 'bg-gray-100 text-rm-dark hover:bg-gray-200'
              }`}
            >
              Item {idx + 1}
              {item.description && idx !== activeItemIndex && (
                <span className="ml-1 text-xs opacity-70">({item.description.substring(0, 12)}{item.description.length > 12 ? '...' : ''})</span>
              )}
              {order.customsItems.length > 1 && idx === activeItemIndex && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleRemoveItem(idx); }}
                  className="ml-2 w-4 h-4 rounded-full bg-white/30 text-white inline-flex items-center justify-center text-xs hover:bg-white/50"
                >
                  ×
                </button>
              )}
            </button>
          ))}
        </div>

        {/* Item description with AutoHS */}
        <div className="mb-4">
          <div className="flex items-center gap-4">
            <label className="text-sm font-bold text-rm-dark min-w-[160px]">
              Item description <span className="text-rm-red">*</span>
            </label>
            <div className="flex-1 relative">
              <input
                type="text"
                value={currentItem.description}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                placeholder="e.g. Oxford shoes leather"
                className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
              />
              {hsLoading && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 size={18} className="animate-spin text-rm-gray" />
                </div>
              )}
            </div>
            <button type="button" className="text-rm-gray hover:text-rm-dark">
              <HelpCircle size={20} />
            </button>
          </div>

          {/* AutoHS error */}
          {hsError && !hsLoading && (
            <div className="ml-[176px] mt-2">
              <div className="flex items-center gap-2 text-sm text-rm-red">
                <AlertCircle size={16} />
                <span>Couldn't identify item: {hsError}</span>
              </div>
            </div>
          )}

          {/* Royal Mail Prohibited / Restricted Item Warnings */}
          {itemWarnings.length > 0 && (
            <div className="ml-[176px] mt-3 space-y-2">
              {itemWarnings.filter(w => w.level === 'prohibited').length > 0 && (
                <div className="rounded-lg border-2 border-red-300 bg-red-50 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2 bg-red-100 border-b border-red-200">
                    <ShieldAlert size={16} className="text-red-600 flex-shrink-0" />
                    <span className="text-sm font-bold text-red-800">Prohibited Item — Cannot Be Sent via Royal Mail</span>
                  </div>
                  <div className="px-4 py-3 space-y-2">
                    {itemWarnings.filter(w => w.level === 'prohibited').map(w => (
                      <div key={w.category} className="flex items-start gap-2">
                        <span className="mt-1 w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-red-800">{w.category}</p>
                          <p className="text-xs text-red-700 leading-relaxed">{w.description}</p>
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-red-600 mt-2 pt-2 border-t border-red-200">
                      These items are illegal to send through Royal Mail. Failure to comply could result in prosecution.
                    </p>
                  </div>
                </div>
              )}

              {itemWarnings.filter(w => w.level === 'restricted').length > 0 && (
                <div className="rounded-lg border-2 border-amber-300 bg-amber-50 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2 bg-amber-100 border-b border-amber-200">
                    <TriangleAlert size={16} className="text-amber-600 flex-shrink-0" />
                    <span className="text-sm font-bold text-amber-800">Restricted Item — Conditions Apply</span>
                  </div>
                  <div className="px-4 py-3 space-y-3">
                    {itemWarnings.filter(w => w.level === 'restricted').map(w => (
                      <div key={w.category} className="flex items-start gap-2">
                        <span className="mt-1 w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-amber-800">{w.category}</p>
                          <p className="text-xs text-amber-700 leading-relaxed">{w.description}</p>
                          {w.conditions && (
                            <div className="mt-1 flex items-start gap-1.5 bg-amber-100/60 rounded px-2 py-1.5">
                              <AlertCircle size={12} className="text-amber-600 flex-shrink-0 mt-0.5" />
                              <p className="text-xs text-amber-700 leading-relaxed"><span className="font-semibold">Required:</span> {w.conditions}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-amber-600 mt-1 pt-2 border-t border-amber-200">
                      These items may be sent only if packaging requirements and conditions are met. Supporting documentation such as licences or certificates may be required.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Country-Specific Import Restrictions (from Excel data) */}
          {countryWarnings.length > 0 && (
            <div className="ml-[176px] mt-3 space-y-2">
              {/* Prohibited */}
              {countryWarnings.filter(w => w.level === 'prohibited').length > 0 && (
                <div className="rounded-lg border-2 border-red-300 bg-red-50 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2 bg-red-100 border-b border-red-200">
                    <ShieldAlert size={16} className="text-red-600 flex-shrink-0" />
                    <span className="text-sm font-bold text-red-800">
                      Import Prohibited — {countries.find(c => c.name === order.destination)?.name || order.destination}
                    </span>
                  </div>
                  <div className="px-4 py-3 space-y-3">
                    {countryWarnings.filter(w => w.level === 'prohibited').map((w, i) => (
                      <div key={`cp-${i}`} className="flex items-start gap-2">
                        <span className="mt-1 w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-red-800">{w.title}</p>
                          <p className="text-xs text-red-700 leading-relaxed">{w.summary}</p>
                          {w.agency && (
                            <p className="text-xs text-red-600 mt-1 italic">Agency: {w.agency}</p>
                          )}
                          {w.pgaFlags.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {w.pgaFlags.map(flag => (
                                <span key={flag} className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-200 text-red-800">
                                  PGA {flag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Document / PGA Required */}
              {countryWarnings.filter(w => w.level === 'document').length > 0 && (
                <div className="rounded-lg border-2 border-blue-300 bg-blue-50 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2 bg-blue-100 border-b border-blue-200">
                    <AlertCircle size={16} className="text-blue-600 flex-shrink-0" />
                    <span className="text-sm font-bold text-blue-800">
                      Documentation Required — {countries.find(c => c.name === order.destination)?.name || order.destination}
                    </span>
                  </div>
                  <div className="px-4 py-3 space-y-3">
                    {countryWarnings.filter(w => w.level === 'document').map((w, i) => (
                      <div key={`cd-${i}`} className="flex items-start gap-2">
                        <span className="mt-1 w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-blue-800">{w.title}</p>
                          <p className="text-xs text-blue-700 leading-relaxed">{w.summary}</p>
                          {w.agency && (
                            <p className="text-xs text-blue-600 mt-1 italic">Agency: {w.agency}</p>
                          )}
                          {w.pgaFlags.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {w.pgaFlags.map(flag => (
                                <span key={flag} className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-200 text-blue-800">
                                  PGA {flag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Restricted */}
              {countryWarnings.filter(w => w.level === 'restricted').length > 0 && (
                <div className="rounded-lg border-2 border-amber-300 bg-amber-50 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2 bg-amber-100 border-b border-amber-200">
                    <TriangleAlert size={16} className="text-amber-600 flex-shrink-0" />
                    <span className="text-sm font-bold text-amber-800">
                      Import Restricted — {countries.find(c => c.name === order.destination)?.name || order.destination}
                    </span>
                  </div>
                  <div className="px-4 py-3 space-y-3">
                    {countryWarnings.filter(w => w.level === 'restricted').map((w, i) => (
                      <div key={`cr-${i}`} className="flex items-start gap-2">
                        <span className="mt-1 w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-amber-800">{w.title}</p>
                          <p className="text-xs text-amber-700 leading-relaxed">{w.summary}</p>
                          {w.agency && (
                            <p className="text-xs text-amber-600 mt-1 italic">Agency: {w.agency}</p>
                          )}
                          {w.pgaFlags.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {w.pgaFlags.map(flag => (
                                <span key={flag} className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-800">
                                  PGA {flag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Classification Result — always visible when results exist */}
        {hsResults.length > 0 && !hsLoading && (
          <div className="ml-[176px] mb-4 border border-rm-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-rm-border">
              <div className="flex items-center gap-3">
                <span className="font-bold text-rm-dark text-sm">Item Match</span>
                {hsConfidence === 'high' ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-green-100 text-green-700">
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                    Good Match
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-amber-100 text-amber-700">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Needs Review
                  </span>
                )}
              </div>
              {!selfServeOpen && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-rm-blue text-sm font-semibold hover:underline"
                  onClick={handleOpenSelfServe}
                >
                  <MessageSquare size={14} />
                  Help Me Identify
                </button>
              )}
            </div>
            <div className="bg-white">
              {hsResults.map((result, idx) => (
                <button
                  key={result.code}
                  type="button"
                  onClick={() => handleSelectHsResult(result)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    idx > 0 ? 'border-t border-rm-border' : ''
                  } ${
                    currentItem.tariffCode === result.code ? 'bg-[#fff9c4]' : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span className={`mt-1.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                      currentItem.tariffCode === result.code ? 'bg-green-500' : 'bg-rm-border'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-rm-green mb-0.5">Customs Description</p>
                      <p className="text-sm text-rm-dark leading-relaxed">{result.description}</p>
                      <p className="text-xs text-rm-gray mt-1 font-mono">HS Code: {result.code}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Guided Item Identification — opens on low confidence or button click */}
        {selfServeOpen && (
          <div className="ml-[176px] mb-4 border border-rm-border rounded-lg overflow-hidden shadow-md">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-red-700 to-red-800 text-white">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-[9px] font-bold">RM</div>
                <span className="font-semibold text-sm">Royal Mail Classify Agent</span>
              </div>
              <div className="flex items-center gap-3">
                {!selfServeHsCode && !selfServeLoading && (
                  <button
                    type="button"
                    className="text-xs text-white/70 hover:text-white transition-colors"
                    onClick={() => {
                      resetSelfServe();
                      setSelfServeOpen(true);
                      if (hsResults.length > 0) {
                        const hsCode6 = String(hsResults[0].code).substring(0, 6);
                        triggerSelfServe(currentItem.description, hsCode6);
                      }
                    }}
                  >
                    Restart
                  </button>
                )}
                <button
                  type="button"
                  className="text-white/70 hover:text-white transition-colors"
                  onClick={() => setSelfServeOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Chat area */}
            <div ref={chatScrollRef} className="bg-gray-50 px-4 py-3 max-h-[400px] overflow-y-auto space-y-3">
              {/* Opening system message */}
              <div className="flex gap-2">
                <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-[9px] font-bold text-slate-600">RM</span>
                </div>
                <div className="bg-white rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-rm-border max-w-[85%]">
                  <p className="text-sm text-rm-dark">
                    I need a few more details about <span className="font-semibold">"{currentItem.description}"</span> to find the right customs category for your item.
                  </p>
                </div>
              </div>

              {/* Conversation history */}
              {selfServeHistory.map((entry, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[9px] font-bold text-slate-600">RM</span>
                    </div>
                    <div className="bg-white rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-rm-border max-w-[85%]">
                      <p className="text-sm text-rm-dark capitalize">{entry.question}?</p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <div className="bg-rm-green text-white rounded-lg rounded-tr-none px-3 py-2 shadow-sm max-w-[85%]">
                      <p className="text-sm font-medium capitalize">{entry.answer}</p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Loading indicator */}
              {selfServeLoading && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-[9px] font-bold text-slate-600">RM</span>
                  </div>
                  <div className="bg-white rounded-lg rounded-tl-none px-3 py-2.5 shadow-sm border border-rm-border">
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}

              {/* Error */}
              {selfServeError && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <AlertCircle size={12} className="text-red-500" />
                  </div>
                  <div className="bg-red-50 rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-red-200 max-w-[85%]">
                    <p className="text-sm text-red-700">{selfServeError}</p>
                  </div>
                </div>
              )}

              {/* Current question with answer options */}
              {selfServeQuestion && !selfServeLoading && !selfServeHsCode && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[9px] font-bold text-slate-600">RM</span>
                    </div>
                    <div className="bg-white rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-rm-border max-w-[85%]">
                      <p className="text-sm text-rm-dark capitalize">{selfServeQuestion.label.replace(/_/g, ' ')}?</p>
                    </div>
                  </div>
                  <div className="ml-8 flex flex-wrap gap-2">
                    {selfServeQuestion.attrs
                      .filter((attr) => attr.name !== 'other')
                      .map((attr) => (
                        <button
                          key={attr.id}
                          type="button"
                          onClick={() => handleSelfServeAnswer(selfServeQuestion!.id, attr)}
                          className="px-3 py-1.5 rounded-full border border-rm-green/30 bg-white text-sm text-rm-dark capitalize transition-all hover:bg-rm-green hover:text-white hover:border-rm-green hover:shadow-sm active:scale-95"
                        >
                          {attr.name}
                        </button>
                      ))}
                    {selfServeQuestion.hasOther && (() => {
                      const otherAttr = selfServeQuestion.attrs.find((a) => a.name === 'other');
                      if (!otherAttr) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => handleSelfServeAnswer(selfServeQuestion!.id, otherAttr)}
                          className="px-3 py-1.5 rounded-full border border-dashed border-rm-gray bg-gray-50 text-sm text-rm-gray transition-all hover:bg-rm-green hover:text-white hover:border-rm-green hover:shadow-sm active:scale-95"
                        >
                          Other
                        </button>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Schedule loading */}
              {scheduleLoading && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-[9px] font-bold text-slate-600">RM</span>
                  </div>
                  <div className="bg-white rounded-lg rounded-tl-none px-3 py-2.5 shadow-sm border border-rm-border">
                    <p className="text-sm text-rm-dark mb-1.5">Looking up specific tariff codes...</p>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}

              {/* Schedule results — final HS code selection */}
              {selfServeHsCode && !scheduleLoading && scheduleNodes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[9px] font-bold text-slate-600">RM</span>
                    </div>
                    <div className="bg-white rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-rm-border max-w-[85%]">
                      <p className="text-sm text-rm-dark">
                        I found <span className="font-semibold">{scheduleNodes.length}</span> specific tariff code{scheduleNodes.length > 1 ? 's' : ''}. Please select the one that best matches your item:
                      </p>
                    </div>
                  </div>
                  <div className="ml-8 space-y-1.5">
                    {scheduleNodes.map((node) => (
                      <button
                        key={node.code}
                        type="button"
                        onClick={() => handleSelectScheduleNode(node)}
                        className="w-full text-left px-3 py-2.5 rounded-lg border border-rm-border bg-white text-sm transition-all hover:border-rm-green hover:bg-green-50 hover:shadow-sm active:scale-[0.99] group"
                      >
                        <div className="flex items-start gap-2">
                          <ChevronRight size={14} className="text-rm-gray mt-0.5 flex-shrink-0 group-hover:text-rm-green transition-colors" />
                          <div className="flex-1 min-w-0">
                            <span className="font-mono font-semibold text-rm-green">{node.code}</span>
                            {(node.description || node.selfDescription) && (
                              <p className="text-xs text-rm-gray mt-0.5 leading-relaxed line-clamp-2">
                                {node.selfDescription || node.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Classification complete — final code selected */}
              {selfServeHsCode && !selfServeLoading && !scheduleLoading && scheduleNodes.length === 0 && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <CheckCircle2 size={12} className="text-green-600" />
                  </div>
                  <div className="bg-green-50 rounded-lg rounded-tl-none px-3 py-2 shadow-sm border border-green-200 max-w-[85%]">
                    <p className="text-sm text-green-800 font-semibold">Item identified!</p>
                    <p className="text-sm text-green-700 mt-0.5">
                      HS Code: <span className="font-mono font-semibold">{selfServeHsCode}</span>
                    </p>
                    {selfServeHistory.length > 0 && (
                      <p className="text-xs text-green-600/70 mt-1">
                        Resolved in {selfServeHistory.length} step{selfServeHistory.length > 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          </div>
        )}

        {/* Tariff code */}
        <div className="flex items-center gap-4 mb-4">
          <label className="text-sm font-bold text-rm-dark min-w-[160px]">
            Tariff code <span className="text-rm-red">*</span>
          </label>
          <input
            type="text"
            value={currentItem.tariffCode}
            onChange={(e) => handleTariffManualChange(e.target.value)}
            className="flex-1 border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
          />
          <button type="button" className="text-rm-gray hover:text-rm-dark">
            <HelpCircle size={20} />
          </button>
        </div>

        {/* Country of origin */}
        <div className="flex items-center gap-4 mb-4">
          <label className="text-sm font-bold text-rm-dark min-w-[160px]">Country of origin</label>
          <div className="relative flex-1" ref={originDropdownRef}>
            <button
              type="button"
              onClick={() => setIsOriginOpen(!isOriginOpen)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-left flex items-center justify-between hover:border-rm-dark transition-colors bg-white text-sm"
            >
              <span className={currentItem.countryOfOrigin ? 'text-rm-dark' : 'text-rm-gray'}>
                {currentItem.countryOfOrigin || ''}
              </span>
              <ChevronDown
                size={18}
                className={`text-rm-gray transition-transform ${isOriginOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isOriginOpen && (
              <div className="absolute z-50 w-full bg-white border border-rm-border rounded-b shadow-lg max-h-48 overflow-y-auto">
                {countries.map((country) => (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      updateItem({ countryOfOrigin: country.name });
                      setIsOriginOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-green-50 transition-colors ${
                      currentItem.countryOfOrigin === country.name ? 'font-bold' : ''
                    }`}
                  >
                    {country.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="text-rm-gray hover:text-rm-dark">
            <HelpCircle size={20} />
          </button>
        </div>

        {/* Quantity */}
        <div className="flex items-center gap-4 mb-4">
          <label className="text-sm font-bold text-rm-dark min-w-[160px]">
            Quantity <span className="text-rm-red">*</span>
          </label>
          <input
            type="number"
            min={1}
            value={currentItem.quantity}
            onChange={(e) => handleQuantityChange(Math.max(1, parseInt(e.target.value) || 1))}
            className="flex-1 border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
          />
        </div>

        {/* Item weight */}
        <div className="flex items-center gap-4 mb-2">
          <label className="text-sm font-bold text-rm-dark min-w-[160px]">
            Item weight <span className="text-rm-red">*</span>
          </label>
          <div className="flex-1 flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={currentItem.weightGrams}
              onChange={(e) => updateItem({ weightGrams: Math.max(1, parseInt(e.target.value) || 1) })}
              className="w-24 border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
            <div className="flex rounded-full overflow-hidden border border-rm-border">
              <button
                type="button"
                onClick={() => updateItem({ weightUnit: 'grams' })}
                className={`px-4 py-2 text-sm font-bold transition-colors ${
                  currentItem.weightUnit === 'grams'
                    ? 'bg-rm-green text-white'
                    : 'bg-white text-rm-dark hover:bg-gray-50'
                }`}
              >
                {currentItem.weightUnit === 'grams' && '✓ '}Grams
              </button>
              <button
                type="button"
                onClick={() => updateItem({ weightUnit: 'kilograms' })}
                className={`px-4 py-2 text-sm font-bold transition-colors ${
                  currentItem.weightUnit === 'kilograms'
                    ? 'bg-rm-green text-white'
                    : 'bg-white text-rm-dark hover:bg-gray-50'
                }`}
              >
                {currentItem.weightUnit === 'kilograms' && '✓ '}Kilograms
              </button>
            </div>
          </div>
        </div>
        <div className="ml-[176px] mb-4">
          <p className="text-sm text-rm-green font-semibold">
            {currentItem.quantity} x {currentItem.weightGrams}g ={' '}
            <span className="font-bold">{itemWeight}g</span>
          </p>
        </div>

        {/* Item value */}
        <div className="flex items-center gap-4 mb-2">
          <label className="text-sm font-bold text-rm-dark min-w-[160px]">
            Item value <span className="text-rm-red">*</span>
          </label>
          <input
            type="number"
            min={0}
            step={0.01}
            value={currentItem.value || '0.00'}
            onChange={(e) => handleValueChange(parseFloat(e.target.value) || 0)}
            className="flex-1 border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
          />
          <button type="button" className="text-rm-gray hover:text-rm-dark">
            <HelpCircle size={20} />
          </button>
        </div>
        <div className="ml-[176px] mb-4">
          <p className="text-sm text-rm-green font-semibold">
            {currentItem.quantity} x £{currentItem.value.toFixed(2)} ={' '}
            <span className="font-bold">£{itemValue.toFixed(2)}</span>
          </p>
        </div>

        {/* Totals */}
        <div className="flex items-center gap-8 mt-4 pt-4 border-t border-rm-border">
          <div>
            <p className="text-sm text-rm-blue font-semibold">Total weight ({order.customsItems.length} item{order.customsItems.length > 1 ? 's' : ''})</p>
            <p className="text-sm font-bold text-rm-green">
              {totalWeight}g / {order.weightGrams || totalWeight}g
            </p>
          </div>
          <div>
            <p className="text-sm text-rm-dark font-semibold">Total value</p>
            <p className="text-sm font-bold text-rm-dark">£{totalValue.toFixed(2)}</p>
          </div>
          <button
            type="button"
            onClick={handleAddItem}
            className="ml-auto border-2 border-rm-dark text-rm-dark font-bold px-4 py-2 rounded text-sm hover:bg-gray-50 transition-colors"
          >
            Add another Item
          </button>
        </div>

        {/* Confirm and Calculate button */}
        <div className="mt-6 pt-4 border-t border-rm-border">
          <button
            type="button"
            onClick={handleConfirmAndCalculate}
            disabled={dutyLoading || !currentItem.tariffCode || !currentItem.value || currentItem.value <= 0}
            className="w-full flex items-center justify-center gap-2 bg-rm-green text-white font-bold px-6 py-3 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-sm"
          >
            {dutyLoading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Calculating...
              </>
            ) : (
              <>
                <Calculator size={18} />
                Confirm and Calculate
              </>
            )}
          </button>

          {(!currentItem.tariffCode || !currentItem.value || currentItem.value <= 0) && !dutyLoading && (
            <p className="text-xs text-rm-gray mt-2 text-center">
              {!currentItem.tariffCode && !currentItem.value ? 'Enter a tariff code and item value to calculate duty' :
               !currentItem.tariffCode ? 'A tariff code is needed to calculate duty' :
               'Enter an item value greater than zero'}
            </p>
          )}

          {dutyError && (
            <div className="flex items-center gap-2 mt-2 text-sm text-rm-red">
              <AlertCircle size={16} />
              <span>{dutyError}</span>
            </div>
          )}

          {dutyResult && !dutyError && (
            <div className="mt-3 bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 size={16} className="text-green-600" />
                <span className="font-bold text-sm text-green-800">Duty Estimate</span>
              </div>
              <div className="text-sm">
                <div className="flex justify-between">
                  <span className="font-bold text-rm-dark">Import Duty:</span>
                  <span className="font-bold text-rm-dark">£{dutyResult.duty.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <button
          type="button"
          onClick={onPrev}
          className="border-2 border-rm-dark text-rm-dark font-bold px-6 py-2.5 rounded-full hover:bg-gray-50 transition-colors text-sm"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!canContinue}
          className="bg-rm-red text-white font-bold px-8 py-2.5 rounded-full hover:bg-rm-red-dark transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-sm"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
