import { KeyboardEvent, useRef } from "react";
import { LucideIcon } from "lucide-react";

export interface SegmentedOption<TKey extends string> {
  key: TKey;
  label: string;
  icon?: LucideIcon;
}

interface SegmentedControlProps<TKey extends string> {
  options: SegmentedOption<TKey>[];
  value: TKey;
  onChange: (key: TKey) => void;
  ariaLabel: string;
  fullWidth?: boolean;
}

const NEXT_KEYS = ["ArrowRight", "ArrowDown"];
const PREVIOUS_KEYS = ["ArrowLeft", "ArrowUp"];

export const SegmentedControl = <TKey extends string>({ options, value, onChange, ariaLabel, fullWidth = false }: SegmentedControlProps<TKey>) => {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = NEXT_KEYS.includes(e.key) ? 1 : PREVIOUS_KEYS.includes(e.key) ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const currentIndex = options.findIndex((option) => option.key === value);
    const nextIndex = (currentIndex + step + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.key);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={`${fullWidth ? "grid" : "inline-flex"} gap-1 rounded-lg bg-neutral-100 p-1`}
      style={fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map(({ key, label, icon: Icon }, index) => {
        const isSelected = key === value;
        return (
          <button
            key={key}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(key)}
            className={`flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              isSelected ? "bg-surface text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {label}
          </button>
        );
      })}
    </div>
  );
};
