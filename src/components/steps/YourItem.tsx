import { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ParcelSize, OrderState } from '../../types';
import { countries } from '../../data/countries';
import { sizeOptions, weightOptionsMap } from '../../data/sizes';

interface YourItemProps {
  order: OrderState;
  onUpdate: (updates: Partial<OrderState>) => void;
  onNext: () => void;
}

export default function YourItem({ order, onUpdate, onNext }: YourItemProps) {
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const weightScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsCountryOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const el = weightScrollRef.current;
    if (!el) return;
    const checkScroll = () => {
      setCanScrollRight(el.scrollWidth > el.clientWidth + el.scrollLeft + 10);
    };
    checkScroll();
    el.addEventListener('scroll', checkScroll);
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [order.parcelSize]);

  const selectedSize = sizeOptions.find((s) => s.id === order.parcelSize);
  const weightOptions = order.parcelSize ? weightOptionsMap[order.parcelSize] || [] : [];

  const handleSizeSelect = (sizeId: ParcelSize) => {
    onUpdate({ parcelSize: sizeId, weightGrams: null });
  };

  const handleWeightSelect = (grams: number) => {
    onUpdate({ weightGrams: grams });
  };

  const scrollWeightsRight = () => {
    weightScrollRef.current?.scrollBy({ left: 200, behavior: 'smooth' });
  };

  const canContinue = order.destination && order.parcelSize && order.weightGrams;

  const sizeEmojis: Record<string, string> = {
    letter: '✉️',
    'large-letter': '📨',
    'small-parcel': '📦',
    'medium-parcel': '📦',
    tube: '📜',
    'large-parcel': '🗃️',
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-rm-dark mb-6">About your item</h1>

      <div className="bg-white border border-rm-border rounded-lg p-6">
        <div className="flex items-start justify-between mb-6">
          <h2 className="text-lg font-bold text-rm-dark">What do you want to send?</h2>
          <span className="text-rm-red text-sm">*indicates a required field</span>
        </div>

        {/* Destination dropdown */}
        <div className="mb-6">
          <label className="block text-sm font-bold text-rm-dark mb-2">
            Where's your item going? <span className="text-rm-red">*</span>
          </label>
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsCountryOpen(!isCountryOpen)}
              className="w-full border border-rm-border rounded px-4 py-3 text-left flex items-center justify-between hover:border-rm-dark transition-colors bg-white"
            >
              <span className={order.destination ? 'text-rm-dark' : 'text-rm-gray'}>
                {order.destination || 'Select a destination'}
              </span>
              <ChevronDown
                size={20}
                className={`text-rm-gray transition-transform ${isCountryOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isCountryOpen && (
              <div className="absolute z-50 w-full bg-white border border-rm-border rounded-b shadow-lg max-h-60 overflow-y-auto">
                {countries.map((country) => (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      onUpdate({ destination: country.name });
                      setIsCountryOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-sm hover:bg-green-50 transition-colors ${
                      order.destination === country.name ? 'font-bold bg-green-50' : ''
                    }`}
                  >
                    {country.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Size selection */}
        <div className="mb-6">
          <label className="block text-sm font-bold text-rm-dark mb-2">
            What's the size of your item? <span className="text-rm-red">*</span>
          </label>
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
            {sizeOptions.map((size) => (
              <button
                key={size.id}
                type="button"
                onClick={() => handleSizeSelect(size.id)}
                className={`relative border-2 rounded-lg p-3 text-center transition-all hover:border-rm-green ${
                  order.parcelSize === size.id
                    ? 'border-rm-green bg-rm-green-light'
                    : 'border-rm-border'
                }`}
              >
                {order.parcelSize === size.id && (
                  <div className="absolute top-1.5 right-1.5 w-4 h-4 bg-rm-green rounded-full flex items-center justify-center">
                    <span className="text-white text-[10px]">✓</span>
                  </div>
                )}
                {order.parcelSize !== size.id && (
                  <div className="absolute top-1.5 right-1.5 w-4 h-4 border-2 border-rm-border rounded-full" />
                )}
                <p className="text-sm font-bold text-rm-dark">{size.label}</p>
                <p className="text-xs text-rm-gray mt-0.5">{size.maxWeight}</p>
                <div className="text-3xl my-2">{sizeEmojis[size.id]}</div>
                <p className="text-xs text-rm-gray">from</p>
                <p className="text-sm font-bold text-rm-dark">{size.priceFrom}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Selected size info box */}
        {selectedSize && (
          <div className="mb-6">
            <p className="text-sm font-bold text-rm-dark mb-2">Your Item:</p>
            <div className="bg-rm-green-light border-2 border-rm-green rounded-lg p-4 flex items-start justify-between">
              <div>
                <h3 className="font-bold text-rm-dark text-lg">{selectedSize.label}</h3>
                <p className="text-sm text-rm-gray">{selectedSize.maxDimension}</p>
                {selectedSize.maxCombined && (
                  <p className="text-sm text-rm-gray">{selectedSize.maxCombined}</p>
                )}
              </div>
              <div className="text-5xl">{sizeEmojis[selectedSize.id]}</div>
            </div>
          </div>
        )}

        {/* Weight selection */}
        {order.parcelSize && weightOptions.length > 0 && (
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-2">
              What's the weight of your item? <span className="text-rm-red">*</span>
            </label>
            <div className="relative">
              <div
                ref={weightScrollRef}
                className="overflow-x-auto scrollbar-hide"
              >
                {/* Weight buttons row */}
                <div className="flex border border-rm-border rounded-t-lg overflow-hidden min-w-max">
                  {weightOptions.map((w) => (
                    <button
                      key={w.grams}
                      type="button"
                      onClick={() => handleWeightSelect(w.grams)}
                      className={`flex-shrink-0 px-2.5 py-3 text-center border-r border-rm-border last:border-r-0 transition-all min-w-[68px] relative ${
                        order.weightGrams === w.grams
                          ? 'bg-white border-t-2 border-t-rm-green'
                          : 'bg-rm-light-gray hover:bg-gray-100'
                      }`}
                    >
                      {order.weightGrams === w.grams && (
                        <div className="absolute top-1 right-1 text-rm-green text-xs">✓</div>
                      )}
                      <p className="text-xs text-rm-dark whitespace-pre-line leading-tight">{w.label}</p>
                    </button>
                  ))}
                </div>

                {/* Price row */}
                <div className="flex border-x border-b border-rm-border rounded-b-lg overflow-hidden min-w-max">
                  {weightOptions.map((w) => (
                    <div
                      key={w.grams}
                      className={`flex-shrink-0 px-2.5 py-1.5 text-center border-r border-rm-border last:border-r-0 min-w-[68px] ${
                        order.weightGrams === w.grams ? 'bg-white' : ''
                      }`}
                    >
                      {w.price ? (
                        <>
                          <p className="text-[10px] text-rm-gray leading-tight">from</p>
                          <p className="text-xs font-bold text-rm-dark">{w.price}</p>
                        </>
                      ) : (
                        <p className="text-[10px] text-rm-gray">&nbsp;</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Scroll right indicator */}
              {canScrollRight && (
                <button
                  type="button"
                  onClick={scrollWeightsRight}
                  className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white to-transparent flex items-center justify-end pr-1"
                >
                  <ChevronRight size={20} className="text-rm-gray" />
                </button>
              )}
            </div>

            <a href="#" className="text-rm-blue text-sm hover:underline mt-3 inline-block">
              Why do I need to provide the exact weight?
            </a>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <button
          type="button"
          className="border-2 border-rm-dark text-rm-dark font-bold px-6 py-2.5 rounded-full hover:bg-gray-50 transition-colors text-sm"
        >
          Cancel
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
