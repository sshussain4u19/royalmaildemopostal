import { ExternalLink, AlertTriangle } from 'lucide-react';
import type { OrderState } from '../types';
import { sizeOptions } from '../data/sizes';
import { sendingServices, valueCoveragesByService } from '../data/services';

interface SidebarProps {
  order: OrderState;
  dutyInfo?: { duty: number; tax: number; total: number } | null;
}

const compensationByService: Record<string, string> = {
  'intl-tracked-heavier': '£50',
  'intl-tracked': '£50',
  'intl-tracked-signed': '£50',
  'intl-standard': '£20',
  'intl-economy': '£20',
  'pf-globalpriority': '£100',
  'pf-globalexpress': '£200',
};

export default function Sidebar({ order, dutyInfo }: SidebarProps) {
  const selectedSize = sizeOptions.find((s) => s.id === order.parcelSize);
  const selectedService = sendingServices.find((s) => s.id === order.selectedService);

  const sidebarColor = selectedService
    ? selectedService.carrier === 'Parcelforce' ? 'bg-blue-700' : 'bg-rm-red'
    : 'bg-rm-red';

  const compensation = selectedService ? compensationByService[selectedService.id] : null;
  const selectedCoverage = selectedService && order.valueCoverage
    ? (valueCoveragesByService[selectedService.id] || []).find((c) => c.id === order.valueCoverage)
    : null;
  const displayPrice = selectedCoverage ? selectedCoverage.price : selectedService?.price;

  return (
    <div className="space-y-4">
      {/* Your Item summary */}
      {selectedSize && (
        <div className="bg-white border border-rm-border rounded-lg overflow-hidden">
          <div className="bg-rm-light-gray px-4 py-3 border-b border-rm-border">
            <h3 className="font-bold text-rm-dark">Your Item</h3>
          </div>
          <div className="p-4">
            <div className="flex gap-4">
              <div className="w-20 h-20 bg-rm-light-gray rounded flex items-center justify-center">
                <div className="text-4xl">📦</div>
              </div>
              <div>
                <p className="font-bold text-sm">{selectedSize.label}</p>
                {order.weightGrams && (
                  <p className="text-sm text-rm-gray">
                    up to{' '}
                    {order.weightGrams >= 1000
                      ? `${order.weightGrams / 1000}kg`
                      : `${order.weightGrams}g`}
                  </p>
                )}
                <p className="text-xs text-rm-gray mt-1">up to</p>
                <ul className="text-xs text-rm-gray mt-1 list-disc list-inside">
                  <li>{selectedSize.maxDimension}</li>
                  {selectedSize.maxCombined && <li>{selectedSize.maxCombined}</li>}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Service summary */}
      {selectedService && (
        <div
          className={`${sidebarColor} text-white rounded-lg p-4 text-center`}
        >
          <h3 className="font-bold text-lg mb-2">{selectedService.name.replace('\n', ' ')}</h3>
          <div className="text-sm mb-2">
            {selectedService.deliveryTime.split('\n').map((line, i) => (
              <p key={i}>• {line}</p>
            ))}
            {compensation && <p>• Compensation up to {compensation}</p>}
          </div>
          <p className="text-3xl font-bold">{displayPrice}</p>
        </div>
      )}

      {/* Destination */}
      {order.destination && (
        <div className="text-sm">
          <span className="text-rm-gray">To:</span>{' '}
          <span className="font-semibold text-rm-blue">{order.destination}</span>
        </div>
      )}

      {/* Duty & Tax info */}
      {dutyInfo && dutyInfo.total > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={16} className="text-amber-600" />
            <h4 className="font-bold text-sm text-amber-800">Estimated Duty & Tax</h4>
          </div>
          <div className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-rm-gray">Import duty:</span>
              <span className="font-semibold">£{dutyInfo.duty.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-rm-gray">Tax:</span>
              <span className="font-semibold">£{dutyInfo.tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-amber-200 pt-1 mt-1">
              <span className="font-bold text-rm-dark">Total:</span>
              <span className="font-bold text-rm-dark">£{dutyInfo.total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Sending restrictions */}
      <div className="bg-white border border-rm-border rounded-lg overflow-hidden">
        <div className="bg-rm-light-gray px-4 py-3 border-b border-rm-border">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-rm-dark text-sm">Sending restrictions</h3>
            <div className="flex gap-1">
              <span className="text-red-600 text-lg">⚠</span>
              <span className="text-red-600 text-lg">☣</span>
            </div>
          </div>
        </div>
        <div className="p-4 text-sm text-rm-gray">
          <p className="mb-2">
            Please be aware of the following restrictions when sending an item with Royal Mail.
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>
              <a href="#" className="text-rm-blue hover:underline">
                Package sizes
              </a>
            </li>
            <li>
              <a href="#" className="text-rm-blue hover:underline">
                Prohibited and restricted items
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* No printer banner */}
      {order.step >= 2 && (
        <div className="bg-white border border-rm-border rounded-lg overflow-hidden">
          <div className="bg-rm-red p-3">
            <div className="flex items-center gap-2">
              <div className="text-2xl">🏪</div>
              <span className="text-white text-xs font-bold">Royal Mail</span>
              <span className="text-white text-xs bg-rm-green px-1 rounded">Shop</span>
            </div>
          </div>
          <div className="p-3">
            <p className="text-sm font-bold">
              No printer? No problem! Show your QR code when dropping off at a Shop or Locker and
              we'll print your label for free
            </p>
          </div>
        </div>
      )}

      {/* Sustainability link */}
      {order.step >= 3 && (
        <div className="bg-rm-green-light rounded-lg p-4">
          <p className="text-sm font-bold text-rm-dark mb-1">
            More than half our deliveries are made on foot*
          </p>
          <p className="text-xs text-rm-gray mb-2">*includes park and loop deliveries</p>
          <a
            href="#"
            className="text-rm-green text-sm font-semibold hover:underline flex items-center gap-1"
          >
            Find out more about sustainability <ExternalLink size={14} />
          </a>
        </div>
      )}
    </div>
  );
}
