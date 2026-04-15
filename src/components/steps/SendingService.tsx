import { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, MapPin, Pen, Camera, Shield, Info } from 'lucide-react';
import type { OrderState, SendingService as ServiceType } from '../../types';
import { sendingServices, valueCoveragesByService, defaultValueCoverages } from '../../data/services';

interface SendingServiceProps {
  order: OrderState;
  onUpdate: (updates: Partial<OrderState>) => void;
  onNext: () => void;
  onPrev: () => void;
}

type FilterType = 'all' | 'tracking' | 'signature' | 'guarantee' | 'nextday' | 'twoday';

export default function SendingService({ order, onUpdate, onNext, onPrev }: SendingServiceProps) {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [showAll, setShowAll] = useState(false);

  const isDomestic = order.destination === 'United Kingdom';

  const applicableServices = useMemo(() => sendingServices.filter((service) => {
    if (isDomestic && !service.domestic) return false;
    if (!isDomestic && service.domestic) return false;
    if (service.applicableSizes && order.parcelSize && !service.applicableSizes.includes(order.parcelSize)) return false;
    if (service.maxWeight && order.weightGrams && order.weightGrams > service.maxWeight) return false;
    return true;
  }), [isDomestic, order.parcelSize, order.weightGrams]);

  const hasRoyalMail = applicableServices.some((s) => s.carrier === 'Royal Mail');
  const hasParcelforce = applicableServices.some((s) => s.carrier === 'Parcelforce');
  const hasBothCarriers = hasRoyalMail && hasParcelforce;

  const filteredServices = useMemo(() => applicableServices.filter((service) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'tracking') return service.hasTracking;
    if (activeFilter === 'signature') return service.hasSignature;
    if (activeFilter === 'guarantee') return service.hasGuarantee;
    if (activeFilter === 'nextday') {
      return service.deliveryTime.toLowerCase().includes('next day') ||
        service.deliveryTime.toLowerCase().includes('next morning') ||
        service.deliveryTime.toLowerCase().includes('by 1pm');
    }
    if (activeFilter === 'twoday') {
      return service.deliveryTime.toLowerCase().includes('two day') ||
        service.deliveryTime.toLowerCase().includes('two to three');
    }
    return true;
  }), [applicableServices, activeFilter]);

  const INITIAL_SHOW = isDomestic ? 8 : filteredServices.length;
  const displayedServices = showAll ? filteredServices : filteredServices.slice(0, INITIAL_SHOW);
  const hasMore = filteredServices.length > INITIAL_SHOW;

  const selectedServiceObj = sendingServices.find((s) => s.id === order.selectedService);
  const coverages = selectedServiceObj
    ? (valueCoveragesByService[selectedServiceObj.id] || defaultValueCoverages)
    : [];

  const canContinue = order.selectedService && order.valueCoverage;

  const renderFeatureBadge = (icon: React.ReactNode, label: string, active: boolean) => (
    <div className={`flex flex-col items-center gap-0.5 min-w-[52px] ${active ? 'text-rm-green' : 'text-rm-gray/30'}`}>
      {icon}
      <span className="text-[10px] leading-tight">{label}</span>
    </div>
  );

  const renderServiceCard = (service: ServiceType) => {
    const isSelected = order.selectedService === service.id;
    const nameLines = service.name.split('\n');

    return (
      <div
        key={service.id}
        onClick={() => onUpdate({ selectedService: service.id, valueCoverage: null })}
        className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
          isSelected
            ? 'border-rm-green bg-rm-green-light'
            : 'border-rm-border hover:border-rm-green'
        }`}
      >
        <div className="flex items-center gap-3">
          {/* Radio button */}
          <div
            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-1 ${
              isSelected ? 'border-rm-green' : 'border-rm-border'
            }`}
          >
            {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-rm-green" />}
          </div>

          {/* Service info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                {nameLines.map((line, i) => (
                  <h3 key={i} className={`font-bold text-rm-dark ${i === 0 ? 'text-base' : 'text-sm'}`}>{line}</h3>
                ))}
                <p className="text-sm text-rm-gray mt-0.5">{service.deliveryTime.split('\n')[0]}</p>
                {service.deliveryTime.split('\n').length > 1 && (
                  <p className="text-sm text-rm-gray">{service.deliveryTime.split('\n')[1]}</p>
                )}
              </div>

              {/* Feature badges + carrier + price */}
              <div className="flex items-center gap-3 flex-shrink-0">
                {renderFeatureBadge(<MapPin size={16} />, 'Tracking', service.hasTracking)}
                {service.hasDeliveryPhoto && renderFeatureBadge(<Camera size={16} />, 'Delivery photo', true)}
                {renderFeatureBadge(<Pen size={16} />, 'Signature', service.hasSignature)}
                {renderFeatureBadge(<Shield size={16} />, 'Guarantee', service.hasGuarantee)}

                {/* Carrier badge */}
                <div className="flex flex-col items-center min-w-[56px]">
                  <div
                    className={`text-white text-[7px] px-1.5 py-1 rounded font-bold whitespace-nowrap leading-none ${
                      service.carrier === 'Parcelforce' ? 'bg-[#cf0a2c]' : 'bg-rm-red'
                    }`}
                  >
                    {service.carrier === 'Parcelforce' ? (
                      <span className="tracking-tight">PARCEL<span className="font-black">FORCE</span></span>
                    ) : (
                      <span className="tracking-tight">Royal Mail</span>
                    )}
                  </div>
                  <span className="text-[10px] text-rm-gray mt-0.5">{service.carrier}</span>
                </div>

                {/* Price */}
                <div className="text-right min-w-[65px]">
                  <p className="text-[10px] text-rm-gray">{isDomestic ? 'price' : 'from'}</p>
                  <p className="font-bold text-xl text-rm-dark">{service.price}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Service note - yellow banner like Royal Mail site */}
        {service.note && isSelected && (
          <div className="mt-3 bg-[#ffd700] text-rm-dark rounded-lg p-3 flex items-center gap-2 text-sm font-medium">
            <Info size={16} className="flex-shrink-0" />
            {service.note}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-rm-dark mb-6">Sending service</h1>

      <div className="bg-white border border-rm-border rounded-lg p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-rm-dark">Choose your sending service</h2>
            <p className="text-sm text-rm-gray">Which service would you like to send with?</p>
          </div>
          <button className="text-rm-green text-sm font-semibold flex items-center gap-1 hover:underline">
            Recommended <ChevronDown size={14} />
          </button>
        </div>

        {/* Both carriers info banner */}
        {hasBothCarriers && (
          <div className="bg-[#0b5394] text-white rounded-lg p-4 mb-4 flex items-start gap-3">
            <Info size={20} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">Royal Mail and Parcelforce</p>
              <p className="text-sm opacity-90">
                When sending a {order.parcelSize?.replace(/-/g, ' ')} you can choose between both Royal Mail and Parcelforce services.
              </p>
            </div>
          </div>
        )}

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2 mb-6 items-center">
          <button
            type="button"
            onClick={() => { setActiveFilter('all'); setShowAll(false); }}
            className={`px-4 py-1.5 rounded-full text-sm border transition-colors flex items-center gap-1 ${
              activeFilter === 'all'
                ? 'bg-rm-dark text-white border-rm-dark'
                : 'border-rm-border text-rm-dark hover:border-rm-dark'
            }`}
          >
            <span>⚙</span> All filters
          </button>

          {(['tracking', 'signature', 'guarantee'] as FilterType[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => { setActiveFilter(activeFilter === f ? 'all' : f); setShowAll(false); }}
              className={`px-4 py-1.5 rounded-full text-sm border transition-colors ${
                activeFilter === f
                  ? 'bg-rm-dark text-white border-rm-dark'
                  : 'border-rm-border text-rm-dark hover:border-rm-dark'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}

          <button
            type="button"
            disabled={!isDomestic}
            onClick={() => { setActiveFilter(activeFilter === 'nextday' ? 'all' : 'nextday'); setShowAll(false); }}
            className={`px-4 py-1.5 rounded-full text-sm border transition-colors ${
              activeFilter === 'nextday'
                ? 'bg-rm-dark text-white border-rm-dark'
                : !isDomestic
                ? 'border-rm-border text-rm-gray/40 cursor-not-allowed'
                : 'border-rm-border text-rm-dark hover:border-rm-dark'
            }`}
          >
            Next day delivery
          </button>

          <button
            type="button"
            disabled={!isDomestic}
            onClick={() => { setActiveFilter(activeFilter === 'twoday' ? 'all' : 'twoday'); setShowAll(false); }}
            className={`px-4 py-1.5 rounded-full text-sm border transition-colors ${
              activeFilter === 'twoday'
                ? 'bg-rm-dark text-white border-rm-dark'
                : !isDomestic
                ? 'border-rm-border text-rm-gray/40 cursor-not-allowed'
                : 'border-rm-border text-rm-dark hover:border-rm-dark'
            }`}
          >
            Two day+ delivery
          </button>
        </div>

        {/* Service list */}
        <div className="space-y-3">
          {displayedServices.map(renderServiceCard)}
        </div>

        {filteredServices.length === 0 && (
          <div className="text-center py-8 text-rm-gray">
            <p>No services match your current filters.</p>
          </div>
        )}

        {/* Show more / fewer toggle */}
        {hasMore && (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="mt-4 w-full bg-rm-light-gray text-rm-gray text-sm font-semibold flex items-center justify-center gap-1 py-3 rounded-lg hover:bg-gray-200 transition-colors"
          >
            {showAll ? (
              <><ChevronUp size={14} /> Show fewer services</>
            ) : (
              <><ChevronDown size={14} /> Show all {filteredServices.length} services</>
            )}
          </button>
        )}

        <p className="text-sm text-rm-gray mt-4">
          *Delivery aims may not apply to some{' '}
          <a href="#" className="text-rm-blue hover:underline">postcodes</a>
        </p>

        {/* Value coverage - service specific rate cards */}
        {order.selectedService && coverages.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-bold text-rm-dark mb-2">What's the value of your item?</h3>
            <div className={`grid gap-3 ${
              coverages.length === 1 ? 'grid-cols-1 max-w-[200px]' :
              coverages.length === 2 ? 'grid-cols-2' :
              'grid-cols-4'
            }`}>
              {coverages.map((coverage) => (
                <button
                  key={coverage.id}
                  type="button"
                  onClick={() => onUpdate({ valueCoverage: coverage.id })}
                  className={`border-2 rounded-lg p-3 text-center transition-all ${
                    order.valueCoverage === coverage.id
                      ? 'border-rm-green bg-rm-green-light'
                      : 'border-rm-border hover:border-rm-green'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1">
                    {order.valueCoverage === coverage.id && (
                      <span className="text-rm-green text-sm">&#10003;</span>
                    )}
                    <span className="text-sm">up to </span>
                    <span className="font-bold text-lg">{coverage.upTo}</span>
                  </div>
                  <p className="text-xs text-rm-gray mt-1">price</p>
                  <p className="font-bold text-rm-dark text-lg">{coverage.price}</p>
                </button>
              ))}
            </div>
            <p className="text-sm text-rm-gray mt-2">
              Your item will be covered up to this amount
            </p>
          </div>
        )}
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
