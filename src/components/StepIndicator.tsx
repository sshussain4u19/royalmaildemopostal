import { Check } from 'lucide-react';

interface StepIndicatorProps {
  currentStep: number;
  onStepClick?: (step: number) => void;
}

const steps = [
  { num: 1, label: 'Your item' },
  { num: 2, label: 'Sending service' },
  { num: 3, label: 'Destination' },
  { num: 4, label: 'Sender' },
];

export default function StepIndicator({ currentStep, onStepClick }: StepIndicatorProps) {
  const isClickable = (stepNum: number) => onStepClick && stepNum <= currentStep;

  return (
    <div className="bg-white border-b border-rm-border">
      <div className="max-w-[1200px] mx-auto px-4 py-3">
        <div className="flex items-center justify-between max-w-[600px]">
          <span className="text-sm font-semibold text-rm-dark mr-4">Send an item</span>
          <div className="flex items-center gap-0 flex-1">
            {steps.map((step, index) => (
              <div key={step.num} className="flex items-center">
                <button
                  type="button"
                  onClick={() => isClickable(step.num) && onStepClick!(step.num)}
                  disabled={!isClickable(step.num)}
                  className={`flex items-center gap-1.5 transition-opacity ${
                    isClickable(step.num) ? 'cursor-pointer hover:opacity-70' : 'cursor-default'
                  }`}
                >
                  {step.num < currentStep ? (
                    <div className="w-6 h-6 rounded-full bg-rm-green flex items-center justify-center">
                      <Check size={14} className="text-white" />
                    </div>
                  ) : step.num === currentStep ? (
                    <div className="w-6 h-6 rounded-full bg-rm-red flex items-center justify-center text-white text-xs font-bold">
                      {step.num}
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-full border-2 border-rm-border flex items-center justify-center text-rm-gray text-xs">
                      {step.num}
                    </div>
                  )}
                  <span
                    className={`text-sm ${
                      step.num === currentStep
                        ? 'font-semibold text-rm-dark'
                        : step.num < currentStep
                        ? 'text-rm-dark'
                        : 'text-rm-gray'
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
                {index < steps.length - 1 && (
                  <div className="w-8 h-px bg-rm-border mx-2" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
