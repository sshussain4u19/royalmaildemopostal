import type { OrderState } from '../../types';

interface SenderProps {
  order: OrderState;
  onUpdate: (updates: Partial<OrderState>) => void;
  onPrev: () => void;
  onSubmit: () => void;
}

export default function Sender({ order, onUpdate, onPrev, onSubmit }: SenderProps) {
  const updateSender = (field: string, value: string) => {
    onUpdate({
      sender: { ...order.sender, [field]: value },
    });
  };

  const canSubmit =
    order.sender.name &&
    order.sender.addressLine1 &&
    order.sender.townCity &&
    order.sender.postcode &&
    order.sender.email;

  return (
    <div>
      <h1 className="text-2xl font-bold text-rm-dark mb-6">Sender details</h1>

      <div className="bg-white border border-rm-border rounded-lg p-6">
        <div className="flex items-start justify-between mb-6">
          <h2 className="text-lg font-bold text-rm-dark">Your details</h2>
          <span className="text-rm-red text-sm">*indicates a required field</span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">
              Full name <span className="text-rm-red">*</span>
            </label>
            <input
              type="text"
              value={order.sender.name}
              onChange={(e) => updateSender('name', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Company name</label>
            <input
              type="text"
              value={order.sender.companyName}
              onChange={(e) => updateSender('companyName', e.target.value)}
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
              value={order.sender.addressLine1}
              onChange={(e) => updateSender('addressLine1', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Address line 2</label>
            <input
              type="text"
              value={order.sender.addressLine2}
              onChange={(e) => updateSender('addressLine2', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">
              Town / City <span className="text-rm-red">*</span>
            </label>
            <input
              type="text"
              value={order.sender.townCity}
              onChange={(e) => updateSender('townCity', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">County</label>
            <input
              type="text"
              value={order.sender.county}
              onChange={(e) => updateSender('county', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">
              Postcode <span className="text-rm-red">*</span>
            </label>
            <input
              type="text"
              value={order.sender.postcode}
              onChange={(e) => updateSender('postcode', e.target.value)}
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rm-dark mb-1">Country</label>
            <input
              type="text"
              value="United Kingdom"
              disabled
              className="w-full border border-rm-border rounded px-3 py-2.5 text-sm bg-gray-50 text-rm-gray"
            />
          </div>
        </div>

        <div className="border-t border-rm-border pt-4 mt-4">
          <h3 className="text-sm font-bold text-rm-dark mb-4">Contact details</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-rm-dark mb-1">
                Email address <span className="text-rm-red">*</span>
              </label>
              <input
                type="email"
                value={order.sender.email}
                onChange={(e) => updateSender('email', e.target.value)}
                className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-rm-dark mb-1">Phone number</label>
              <input
                type="tel"
                value={order.sender.phone}
                onChange={(e) => updateSender('phone', e.target.value)}
                className="w-full border border-rm-border rounded px-3 py-2.5 text-sm focus:outline-none focus:border-rm-dark"
              />
            </div>
          </div>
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
          disabled={!canSubmit}
          onClick={onSubmit}
          className="bg-rm-red text-white font-bold px-8 py-2.5 rounded-full hover:bg-rm-red-dark transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-sm"
        >
          Add to basket
        </button>
      </div>
    </div>
  );
}
