import { Plus } from 'lucide-react';
import { StepConfig } from '../../../types';

interface StepSelectorProps {
  steps: StepConfig[];
  activeStep: number;
  onStepChange: (step: number) => void;
  onAddStep: () => void;
}

export const StepSelector = ({
  steps,
  activeStep,
  onStepChange,
  onAddStep,
}: StepSelectorProps) => {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {steps.map((step) => (
          <button
            key={step.stepNumber}
            type="button"
            onClick={() => onStepChange(step.stepNumber)}
            className={`h-8 min-w-8 rounded-md px-2 text-sm font-medium transition-colors ${
              activeStep === step.stepNumber
                ? 'bg-primary-600 text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {step.stepNumber}
          </button>
        ))}
        <button
          type="button"
          onClick={onAddStep}
          className="flex h-8 items-center gap-1 rounded-md bg-primary-50 px-2 text-sm font-medium text-primary-700 hover:bg-primary-100"
          title="Add a step"
        >
          <Plus className="h-3.5 w-3.5" />
          Step
        </button>
      </div>
      <p className="text-xs text-neutral-500">Runs you draw go into step {activeStep}.</p>
    </div>
  );
};
