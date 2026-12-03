import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Compass,
  HeartHandshake,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  CalibrationSession,
  CompetencyDefinition,
  Employee,
  EpdmsMonthlyCheckIn,
  IndividualDevelopmentPlan,
  OneOnOneCheckIn,
  PeerRecognition,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface ContinuousPayload {
  epdmsCheckIns: EpdmsMonthlyCheckIn[];
  oneOnOnes: OneOnOneCheckIn[];
  idps: IndividualDevelopmentPlan[];
  competencies: CompetencyDefinition[];
  recognitions: PeerRecognition[];
  calibrations: CalibrationSession[];
  employees: Employee[];
}

type ContinuousTab = 'epdms' | 'oneOnOnes' | 'idps' | 'competencies' | 'recognition' | 'calibration';

export const ContinuousReviewModule: React.FC<{
  initialTab?: ContinuousTab;
}> = ({ initialTab = 'epdms' }) => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<ContinuousPayload | null>(null);
  const [tab, setTab] = useState<ContinuousTab>(initialTab);
  const [epdmsModalOpen, setEpdmsModalOpen] = useState(false);
  const [idpModalOpen, setIdpModalOpen] = useState(false);
  const [kudosModalOpen, setKudosModalOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [epdmsForm, setEpdmsForm] = useState({
    employeeId: '',
    monthLabel: 'Tahsas 2019 EC',
    keyDeliverablesEn: '',
    coachingFeedbackEn: '',
    progressPercent: 90,
  });

  const [idpForm, setIdpForm] = useState({
    employeeId: '',
    competencyTargetEn: '',
    actionPlanEn: '',
    targetDateGc: '2027-05-30',
  });

  const [kudosForm, setKudosForm] = useState({
    recipientEmployeeId: '',
    badgeValue: 'Cold-Chain Excellence',
    messageEn: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<ContinuousPayload>('/api/performance/continuous');
      setData(res);
      if (res.employees.length > 0) {
        const firstId = res.employees[0].id;
        setEpdmsForm((f) => (f.employeeId ? f : { ...f, employeeId: firstId }));
        setIdpForm((f) => (f.employeeId ? f : { ...f, employeeId: firstId }));
        setKudosForm((f) => (f.recipientEmployeeId ? f : { ...f, recipientEmployeeId: firstId }));
      }
    } catch (err) {
      pushToast({ title: 'Continuous Review Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateEpdms = async () => {
    if (!epdmsForm.keyDeliverablesEn.trim()) {
      setError('Monthly deliverables are required.');
      return;
    }
    try {
      await apiRequest('/api/performance/continuous/epdms', {
        method: 'POST',
        body: JSON.stringify(epdmsForm),
      });
      setEpdmsModalOpen(false);
      setError('');
      setEpdmsForm((f) => ({ ...f, keyDeliverablesEn: '', coachingFeedbackEn: '' }));
      await loadData();
      pushToast({ title: 'EPDMS Check-In Logged', message: epdmsForm.monthLabel, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSignEpdms = async (id: string, role: 'Employee' | 'Supervisor') => {
    try {
      await apiRequest(`/api/performance/continuous/epdms/${id}/sign`, {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      await loadData();
      pushToast({ title: 'EPDMS Signed', message: `${role} digital sign-off recorded.`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Sign-Off Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleCreateIdp = async () => {
    if (!idpForm.competencyTargetEn.trim() || !idpForm.actionPlanEn.trim()) {
      setError('Competency target and action plan are required.');
      return;
    }
    try {
      await apiRequest('/api/performance/continuous/idps', {
        method: 'POST',
        body: JSON.stringify(idpForm),
      });
      setIdpModalOpen(false);
      setError('');
      setIdpForm((f) => ({ ...f, competencyTargetEn: '', actionPlanEn: '' }));
      await loadData();
      pushToast({ title: 'IDP Created', message: idpForm.competencyTargetEn, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSendKudos = async () => {
    if (!kudosForm.badgeValue.trim() || !kudosForm.messageEn.trim()) {
      setError('Badge value and recognition message are required.');
      return;
    }
    try {
      await apiRequest('/api/performance/continuous/recognition', {
        method: 'POST',
        body: JSON.stringify(kudosForm),
      });
      setKudosModalOpen(false);
      setError('');
      setKudosForm((f) => ({ ...f, messageEn: '' }));
      await loadData();
      pushToast({ title: 'Peer Recognition Sent', message: kudosForm.badgeValue, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const TABS: { key: ContinuousTab; labelEn: string; labelAm: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'epdms', labelEn: 'EPDMS Monthly Reviews', labelAm: 'ወርሃዊ EPDMS ግምገማ', icon: ClipboardList },
    { key: 'oneOnOnes', labelEn: '1:1 Check-Ins', labelAm: '1:1 ውይይቶች', icon: CalendarClock },
    { key: 'idps', labelEn: 'Development Plans (IDP)', labelAm: 'የልማት ዕቅድ (IDP)', icon: BookOpen },
    { key: 'competencies', labelEn: 'Competency Framework', labelAm: 'የብቃት ማዕቀፍ', icon: Compass },
    { key: 'recognition', labelEn: 'Peer Recognition', labelAm: 'የባልደረባ እውቅና', icon: HeartHandshake },
    { key: 'calibration', labelEn: 'Calibration Sessions', labelAm: 'የማጣሪያ መድረኮች', icon: SlidersHorizontal },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'ቀጣይነት ያለው ግምገማ እና EPDMS' : 'Continuous Review, EPDMS & Development'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'ወርሃዊ የEPDMS ክትትል፣ 1:1 ውይይቶች፣ የግል ልማት ዕቅድ (IDP)፣ የብቃት ክፍተት እና እውቅናን ያስተዳድሩ።'
              : 'Manage monthly EPDMS dual-sign check-ins, 1:1 coaching logs, Individual Development Plans, competency gaps, peer kudos, and calibration boards.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PermissionGuard module="ContinuousReview" action="Create">
            <button
              type="button"
              onClick={() => {
                setError('');
                if (tab === 'idps') setIdpModalOpen(true);
                else if (tab === 'recognition') setKudosModalOpen(true);
                else setEpdmsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {tab === 'idps'
                  ? 'New IDP'
                  : tab === 'recognition'
                  ? 'Send Recognition'
                  : 'Log Monthly EPDMS'}
              </span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Segmented Navigation Strip */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{lang === 'am' ? item.labelAm : item.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'epdms' && (
        <div className="space-y-3">
          {(data?.epdmsCheckIns ?? []).map((chk) => (
            <div key={chk.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-emerald-700">{chk.monthLabel}</span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-sm font-bold text-slate-900">{chk.employeeNameEn}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{chk.orgUnitNameEn}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-sm font-bold text-slate-900">{chk.progressPercent}%</span>
                  <StatusMarker
                    tone={chk.signedByEmployee && chk.signedBySupervisor ? 'success' : 'warning'}
                    label={chk.signedByEmployee && chk.signedBySupervisor ? 'Dual Signed' : 'Pending Sign-Off'}
                  />
                </div>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="font-semibold text-slate-800">Monthly Deliverables</div>
                  <p className="mt-1 text-slate-600">{chk.keyDeliverablesEn}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="font-semibold text-slate-800">Supervisor Coaching Feedback</div>
                  <p className="mt-1 text-slate-600">{chk.coachingFeedbackEn}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  Recorded <DualDateText gcDate={chk.recordedAtGc} /> · Employee:{' '}
                  <strong>{chk.signedByEmployee ? 'Signed' : 'Pending'}</strong> · Supervisor:{' '}
                  <strong>{chk.signedBySupervisor ? 'Signed' : 'Pending'}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {!chk.signedByEmployee && (
                    <PermissionGuard module="ContinuousReview" action="Update">
                      <button
                        type="button"
                        onClick={() => void handleSignEpdms(chk.id, 'Employee')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Sign as Employee</span>
                      </button>
                    </PermissionGuard>
                  )}
                  {!chk.signedBySupervisor && (
                    <PermissionGuard module="ContinuousReview" action="Update">
                      <button
                        type="button"
                        onClick={() => void handleSignEpdms(chk.id, 'Supervisor')}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Sign as Supervisor</span>
                      </button>
                    </PermissionGuard>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'oneOnOnes' && (
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.oneOnOnes ?? []).map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{item.topicEn}</span>
                <StatusMarker tone={item.status === 'Responded' ? 'success' : 'info'} label={item.status} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {item.employeeNameEn} ↔ {item.managerNameEn} · <DualDateText gcDate={item.scheduledDateGc} />
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-3 text-slate-700">
                  <strong>Employee Notes:</strong> {item.employeeNotes}
                </div>
                {item.managerResponse && (
                  <div className="rounded-lg bg-emerald-50/50 p-3 text-slate-700">
                    <strong>Manager Response:</strong> {item.managerResponse}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'idps' && (
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.idps ?? []).map((idp) => (
            <div key={idp.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{idp.competencyTargetEn}</span>
                <StatusMarker tone={idp.status === 'Completed' ? 'success' : 'info'} label={idp.status} />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {idp.employeeNameEn} · Target: <DualDateText gcDate={idp.targetDateGc} />
              </div>
              <p className="mt-3 text-xs text-slate-700">{idp.actionPlanEn}</p>
              <div className="mt-3">
                <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Milestone Progress</span>
                  <span className="font-semibold text-slate-900">{idp.progressPercent}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${idp.progressPercent}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'competencies' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Enterprise Competency Benchmark vs Assessed Level</h2>
          <div className="mt-4 space-y-3">
            {(data?.competencies ?? []).map((comp) => {
              const gap = Number((comp.requiredLevel - comp.avgEmployeeLevel).toFixed(1));
              return (
                <div key={comp.id} className="rounded-lg border border-slate-100 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono-tabular font-semibold text-emerald-700">{comp.code}</span>
                      <span className="mx-2 font-semibold text-slate-900">
                        {lang === 'am' ? comp.nameAm : comp.nameEn}
                      </span>
                      <span className="text-slate-500">({comp.category})</span>
                    </div>
                    <div className="font-mono-tabular">
                      Avg <strong>{comp.avgEmployeeLevel}</strong> / Required <strong>{comp.requiredLevel}</strong>
                      {gap > 0 && <span className="ml-2 text-amber-700">(-{gap} gap)</span>}
                    </div>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${Math.min(100, (comp.avgEmployeeLevel / 5) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'recognition' && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(data?.recognitions ?? []).map((rec) => (
            <div key={rec.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <Award className="h-4 w-4" />
                  {rec.badgeValue}
                </span>
                <span className="text-[11px] text-slate-400">
                  <DualDateText gcDate={rec.givenAtGc} />
                </span>
              </div>
              <div className="mt-2 text-sm font-bold text-slate-900">{rec.recipientNameEn}</div>
              <div className="text-xs text-slate-500">Recognized by {rec.senderNameEn}</div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-700">{rec.messageEn}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'calibration' && (
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.calibrations ?? []).map((cal) => (
            <div key={cal.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{cal.titleEn}</span>
                <StatusMarker
                  tone={cal.status === 'Completed' ? 'success' : cal.status === 'InProgress' ? 'warning' : 'info'}
                  label={cal.status}
                />
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {cal.orgUnitNameEn} · {cal.periodCode} · Facilitator: {cal.facilitatorName}
              </div>
              <div className="mt-3 flex items-center gap-5 text-xs text-slate-700 tabular-nums">
                <span>
                  Participants: <strong>{cal.participantsCount}</strong>
                </span>
                <span>
                  Adjustments: <strong>{cal.adjustmentsCount}</strong>
                </span>
                <span>
                  Date: <DualDateText gcDate={cal.scheduledDateGc} />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* EPDMS Modal */}
      <EnterprisePopup
        open={epdmsModalOpen}
        onClose={() => setEpdmsModalOpen(false)}
        title="Log Monthly EPDMS Check-In"
        footer={
          <>
            <button type="button" onClick={() => setEpdmsModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleCreateEpdms} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Save Check-In
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Employee</label>
              <select value={epdmsForm.employeeId} onChange={(e) => setEpdmsForm({ ...epdmsForm, employeeId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
                {(data?.employees ?? []).map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullNameEn}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700">Ethiopian Month</label>
              <input value={epdmsForm.monthLabel} onChange={(e) => setEpdmsForm({ ...epdmsForm, monthLabel: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Monthly Key Deliverables *</label>
            <textarea rows={2} value={epdmsForm.keyDeliverablesEn} onChange={(e) => setEpdmsForm({ ...epdmsForm, keyDeliverablesEn: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-medium text-slate-700">Coaching Feedback</label>
              <input value={epdmsForm.coachingFeedbackEn} onChange={(e) => setEpdmsForm({ ...epdmsForm, coachingFeedbackEn: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Progress %</label>
              <input type="number" min={0} max={100} value={epdmsForm.progressPercent} onChange={(e) => setEpdmsForm({ ...epdmsForm, progressPercent: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums" />
            </div>
          </div>
        </div>
      </EnterprisePopup>

      {/* IDP Modal */}
      <EnterprisePopup
        open={idpModalOpen}
        onClose={() => setIdpModalOpen(false)}
        title="Create Individual Development Plan (IDP)"
        footer={
          <>
            <button type="button" onClick={() => setIdpModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleCreateIdp} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Create IDP
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Employee</label>
            <select value={idpForm.employeeId} onChange={(e) => setIdpForm({ ...idpForm, employeeId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
              {(data?.employees ?? []).map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullNameEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Competency Target *</label>
            <input value={idpForm.competencyTargetEn} onChange={(e) => setIdpForm({ ...idpForm, competencyTargetEn: e.target.value })} placeholder="Supply Chain Forecasting & Cold-Chain QA" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Development Action Plan *</label>
            <textarea rows={2} value={idpForm.actionPlanEn} onChange={(e) => setIdpForm({ ...idpForm, actionPlanEn: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Target Completion Date</label>
            <input type="date" value={idpForm.targetDateGc} onChange={(e) => setIdpForm({ ...idpForm, targetDateGc: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
        </div>
      </EnterprisePopup>

      {/* Recognition Modal */}
      <EnterprisePopup
        open={kudosModalOpen}
        onClose={() => setKudosModalOpen(false)}
        title="Send Peer Recognition Kudos"
        footer={
          <>
            <button type="button" onClick={() => setKudosModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleSendKudos} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Send Recognition
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Recipient Employee</label>
            <select value={kudosForm.recipientEmployeeId} onChange={(e) => setKudosForm({ ...kudosForm, recipientEmployeeId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
              {(data?.employees ?? []).map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.employeeCode} — {emp.fullNameEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Value Badge *</label>
            <input value={kudosForm.badgeValue} onChange={(e) => setKudosForm({ ...kudosForm, badgeValue: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Recognition Message *</label>
            <textarea rows={2} value={kudosForm.messageEn} onChange={(e) => setKudosForm({ ...kudosForm, messageEn: e.target.value })} placeholder="Appreciate the team's 99% vaccine distribution SLA..." className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
