import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (extraChecked?: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  checkboxLabel?: string;
  checkboxDefault?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar exclusão',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  checkboxLabel,
  checkboxDefault = true,
}) => {
  const [checked, setChecked] = useState(checkboxDefault);

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
      <div className="space-y-5">
        <div className="flex items-start gap-3.5">
          <div
            className={`shrink-0 p-2.5 rounded-xl border ${
              variant === 'danger'
                ? 'bg-red-500/10 border-red-500/25 text-red-400'
                : 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#F5D061]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <p className="text-sm leading-relaxed text-[#D8D0EC]">{description}</p>
        </div>

        {checkboxLabel && (
          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#1A122C] border border-[#A78BFA]/15 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="w-4 h-4 rounded accent-[#7C3AED] cursor-pointer"
            />
            <span className="text-sm text-white">{checkboxLabel}</span>
          </label>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#A78BFA]/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium rounded-xl text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] border border-[#A78BFA]/15 transition-colors cursor-pointer whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(checked);
              onClose();
            }}
            className={`px-4 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
};
