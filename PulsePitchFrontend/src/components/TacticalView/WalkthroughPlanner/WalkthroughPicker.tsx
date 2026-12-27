import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, Select } from '../../ui';
import { WalkthroughPlannerDTO } from '../../../types';

interface WalkthroughPickerProps {
  walkthroughs: WalkthroughPlannerDTO[];
  selectedId: number | null;
  name: string;
  disabled: boolean;
  onSelect: (id: number) => void;
  onNameChange: (name: string) => void;
  onNew: () => void;
  onDelete: () => void;
}

const UNSAVED_OPTION_VALUE = '';

export const WalkthroughPicker = ({
  walkthroughs,
  selectedId,
  name,
  disabled,
  onSelect,
  onNameChange,
  onNew,
  onDelete,
}: WalkthroughPickerProps) => {
  const options = walkthroughs.map((walkthrough) => ({ value: String(walkthrough.id), label: walkthrough.name || 'Untitled walkthrough' }));
  if (selectedId === null) {
    options.unshift({ value: UNSAVED_OPTION_VALUE, label: `${name.trim() || 'New walkthrough'} (not saved)` });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-56">
        <Select
          aria-label="Walkthrough"
          options={options}
          value={selectedId === null ? UNSAVED_OPTION_VALUE : String(selectedId)}
          onChange={(event) => event.target.value && onSelect(Number(event.target.value))}
          disabled={disabled}
          className="py-1.5 text-sm"
        />
      </div>
      <div className="w-56">
        <Input
          aria-label="Walkthrough name"
          placeholder="Name, e.g. Right-side overlap"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
          disabled={disabled}
          className="py-1.5 text-sm"
        />
      </div>
      <Button variant="outline" size="sm" onClick={onNew} disabled={disabled}>
        <Plus className="mr-1 h-4 w-4" />
        New
      </Button>
      <Button variant="ghost" size="sm" onClick={onDelete} disabled={disabled || selectedId === null} aria-label="Delete walkthrough" title="Delete walkthrough">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
};
