import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { BscEmployeeResult } from '../../types/admin';
import { EnterprisePopup } from '../common/EnterprisePopup';

interface RejectResultModalProps {
  open: boolean;
  result: BscEmployeeResult | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (resultId: string, reason: string) => Promise<void>;
}

export const RejectResultModal: React.FC<RejectResultModalProps> = ({
  open,
  result,
  submitting,
  onClose,
  onSubmit,
}) => {
  const { lang, dict } = useAdmin();
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setValidationError('');
    }
  }, [open, result?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError(dict.resultAcceptance.rejectReasonRequired);
      return;
    }
    setValidationError('');
    await onSubmit(result.id, trimmed);
  };

  return (
    <EnterprisePopup
      open={open && Boolean(result)}
      onClose={onClose}
      title={dict.resultAcceptance.rejectModalTitle}
      subtitle={
        result
          ? `${lang === 'am' ? result.employeeNameAm : result.employeeNameEn} · ${result.periodCode} · ${result.overallScore.toFixed(1)}%`
          : undefined
      }
      size="md"
      footer={
        <>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {dict.common.cancel}
          </button>
          <button
            type="submit"
            form="reject-bsc-result-form"
            disabled={submitting}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submitting
              ? lang === 'am'
                ? 'በማስገባት ላይ...'
                : 'Submitting...'
              : dict.common.submit}
          </button>
        </>
      }
    >
      <form id="reject-bsc-result-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="leading-relaxed">{dict.resultAcceptance.rejectNotice}</p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bsc-rejection-reason"
            className="block text-xs font-semibold text-slate-800"
          >
            {dict.resultAcceptance.rejectReasonLabel}{' '}
            <span className="text-red-600">*</span>
          </label>
          <textarea
            id="bsc-rejection-reason"
            rows={5}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (validationError && e.target.value.trim()) {
                setValidationError('');
              }
            }}
            placeholder={
              lang === 'am'
                ? 'ያልተካተቱ የKPI መረጃዎችን፣ የሩብ ዓመት ማስረጃዎችን ወይም የውጤት ልዩነቱን በግልጽ ይጥቀሱ...'
                : 'Provide specific KPI codes, missing quarterly actuals, or approved exemption evidence explaining why you reject this score...'
            }
            className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none ${
              validationError
                ? 'border-red-500 focus:border-red-600'
                : 'border-slate-300 focus:border-emerald-600'
            }`}
          />
          {validationError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {validationError}
            </p>
          )}
        </div>
      </form>
    </EnterprisePopup>
  );
};
