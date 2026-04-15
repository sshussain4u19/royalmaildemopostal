import { useState, useCallback } from 'react';
import { CheckCircle2, ShoppingBag, X } from 'lucide-react';
import Header from './components/Header';
import StepIndicator from './components/StepIndicator';
import Sidebar from './components/Sidebar';
import YourItem from './components/steps/YourItem';
import SendingService from './components/steps/SendingService';
import Destination from './components/steps/Destination';
import Sender from './components/steps/Sender';
import type { OrderState, DutyQuote } from './types';
import { sendingServices } from './data/services';

const initialOrder: OrderState = {
  step: 1,
  destination: '',
  parcelSize: null,
  weightGrams: null,
  selectedService: null,
  valueCoverage: null,
  address: {
    recipientName: '',
    companyName: '',
    addressLine1: '',
    addressLine2: '',
    townCity: '',
    county: '',
    postcode: '',
    country: '',
  },
  customsCategory: '',
  customsItems: [
    {
      description: '',
      tariffCode: '',
      countryOfOrigin: '',
      quantity: 1,
      weightGrams: 750,
      weightUnit: 'grams',
      value: 0,
    },
  ],
  sender: {
    name: 'Sajjad Hussain',
    companyName: 'Avalara',
    addressLine1: '100 Ravensbourne Road',
    addressLine2: '',
    townCity: 'London',
    county: 'Greater London',
    postcode: 'SE6 4YA',
    email: 'sajjad.hussain@avalara.com',
    phone: '+44 7700 900123',
  },
};

function App() {
  const [order, setOrder] = useState<OrderState>(initialOrder);
  const [dutyInfo, setDutyInfo] = useState<DutyQuote | null>(null);
  const [orderSubmitted, setOrderSubmitted] = useState(false);

  const updateOrder = useCallback((updates: Partial<OrderState>) => {
    setOrder((prev) => ({ ...prev, ...updates }));
  }, []);

  const goToStep = (step: number) => {
    setOrder((prev) => ({ ...prev, step }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDutyQuote = useCallback((quote: DutyQuote | null) => {
    setDutyInfo(quote);
  }, []);

  const handleAddToBasket = useCallback(() => {
    setOrderSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNewOrder = useCallback(() => {
    setOrder(initialOrder);
    setDutyInfo(null);
    setOrderSubmitted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectedService = sendingServices.find(s => s.id === order.selectedService);
  const item = order.customsItems[0];

  return (
    <div className="min-h-screen bg-rm-light-gray">
      <Header />

      {orderSubmitted ? (
        <main className="max-w-[700px] mx-auto px-4 py-12">
          <div className="bg-white border border-rm-border rounded-xl shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 to-green-700 text-white px-8 py-10 text-center">
              <CheckCircle2 size={56} className="mx-auto mb-4" />
              <h1 className="text-2xl font-bold mb-1">Added to Basket!</h1>
              <p className="text-green-100 text-sm">Your shipment is ready for checkout</p>
            </div>

            <div className="p-8 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-rm-gray mb-0.5">Destination</p>
                  <p className="font-semibold text-rm-dark">{order.destination}</p>
                </div>
                <div>
                  <p className="text-rm-gray mb-0.5">Service</p>
                  <p className="font-semibold text-rm-dark">
                    {selectedService ? selectedService.name.replace('\n', ' ') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-rm-gray mb-0.5">Recipient</p>
                  <p className="font-semibold text-rm-dark">{order.address.recipientName}</p>
                </div>
                <div>
                  <p className="text-rm-gray mb-0.5">Sender</p>
                  <p className="font-semibold text-rm-dark">{order.sender.name}</p>
                </div>
              </div>

              {item && (
                <div className="border-t border-rm-border pt-4 text-sm">
                  <p className="text-rm-gray mb-1">Customs item</p>
                  <div className="flex justify-between items-baseline">
                    <p className="font-semibold text-rm-dark">{item.description || '—'}</p>
                    <p className="font-mono text-xs text-rm-gray">{item.tariffCode}</p>
                  </div>
                  <p className="text-rm-gray mt-0.5">
                    {item.quantity} x £{item.value.toFixed(2)} = <span className="font-semibold text-rm-dark">£{(item.quantity * item.value).toFixed(2)}</span>
                  </p>
                </div>
              )}

              {dutyInfo && dutyInfo.total > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm">
                  <p className="font-bold text-amber-800 mb-2">Estimated Duty & Tax</p>
                  <div className="space-y-1">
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

              {selectedService && (
                <div className="flex justify-between items-center text-sm border-t border-rm-border pt-4">
                  <span className="text-rm-gray">Postage cost</span>
                  <span className="font-bold text-lg text-rm-dark">{selectedService.price}</span>
                </div>
              )}
            </div>

            <div className="px-8 pb-8 flex gap-3">
              <button
                type="button"
                onClick={handleNewOrder}
                className="flex-1 flex items-center justify-center gap-2 border-2 border-rm-dark text-rm-dark font-bold px-6 py-3 rounded-lg hover:bg-gray-50 transition-colors text-sm"
              >
                <X size={16} />
                Start New Order
              </button>
              <button
                type="button"
                className="flex-1 flex items-center justify-center gap-2 bg-rm-red text-white font-bold px-6 py-3 rounded-lg hover:bg-rm-red-dark transition-colors text-sm"
              >
                <ShoppingBag size={16} />
                Proceed to Checkout
              </button>
            </div>
          </div>
        </main>
      ) : (
        <>
          <StepIndicator currentStep={order.step} onStepClick={goToStep} />
          <main className="max-w-[1200px] mx-auto px-4 py-6">
            <div className="flex gap-6">
              <div className="flex-1 min-w-0">
                {order.step === 1 && (
                  <YourItem
                    order={order}
                    onUpdate={updateOrder}
                    onNext={() => goToStep(2)}
                  />
                )}
                {order.step === 2 && (
                  <SendingService
                    order={order}
                    onUpdate={updateOrder}
                    onNext={() => goToStep(3)}
                    onPrev={() => goToStep(1)}
                  />
                )}
                {order.step === 3 && (
                  <Destination
                    order={order}
                    onUpdate={updateOrder}
                    onNext={() => goToStep(4)}
                    onPrev={() => goToStep(2)}
                    onDutyQuote={handleDutyQuote}
                    dutyInfo={dutyInfo}
                  />
                )}
                {order.step === 4 && (
                  <Sender
                    order={order}
                    onUpdate={updateOrder}
                    onPrev={() => goToStep(3)}
                    onSubmit={handleAddToBasket}
                  />
                )}
              </div>

              <div className="w-[300px] flex-shrink-0 hidden lg:block">
                <Sidebar order={order} dutyInfo={dutyInfo} />
              </div>
            </div>
          </main>
        </>
      )}
    </div>
  );
}

export default App;
