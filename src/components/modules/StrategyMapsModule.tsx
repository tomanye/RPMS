import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, GitCommitHorizontal, Layers, Map, Plus } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  BscPerspective,
  CauseEffectLink,
  OrgUnit,
  ScorecardObjective,
  StrategyMap,
} from '../../types/admin';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface StrategyMapsPayload {
  maps: StrategyMap[];
  causeLinks: CauseEffectLink[];
  objectives: ScorecardObjective[];
  orgUnits: OrgUnit[];
}

const PERSPECTIVE_ORDER: { key: BscPerspective; labelEn: string; labelAm: string }[] = [
  { key: 'Financial', labelEn: 'Financial Perspective', labelAm: 'የፋይናንስ እይታ' },
  { key: 'Customer', labelEn: 'Customer / Stakeholder Perspective', labelAm: 'የደንበኛ / ባለድርሻ እይታ' },
  { key: 'InternalProcess', labelEn: 'Internal Business Process', labelAm: 'የውስጥ አሠራር ሂደት' },
  { key: 'LearningGrowth', labelEn: 'Learning & Growth Perspective', labelAm: 'የመማር እና ዕድገት እይታ' },
];

export const StrategyMapsModule: React.FC = () => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<StrategyMapsPayload | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<string>('');
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [error, setError] = useState('');

  const [mapForm, setMapForm] = useState({
    code: '',
    titleEn: '',
    orgUnitId: 'ORG-GD',
    descriptionEn: '',
    Financial: 20,
    Customer: 30,
    InternalProcess: 35,
    LearningGrowth: 15,
  });

  const [linkForm, setLinkForm] = useState({
    sourceObjectiveId: '',
    targetObjectiveId: '',
    hypothesisEn: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<StrategyMapsPayload>('/api/bsc/strategy-maps');
      setData(res);
      if (!selectedMapId && res.maps.length > 0) {
        setSelectedMapId(res.maps[0].id);
      }
      if (res.objectives.length >= 2 && !linkForm.sourceObjectiveId) {
        setLinkForm((f) => ({
          ...f,
          sourceObjectiveId: res.objectives[res.objectives.length - 1].id,
          targetObjectiveId: res.objectives[0].id,
        }));
      }
    } catch (err) {
      pushToast({ title: 'Strategy Maps Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast, selectedMapId, linkForm.sourceObjectiveId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeMap = useMemo(
    () => data?.maps.find((m) => m.id === selectedMapId) ?? data?.maps[0] ?? null,
    [data, selectedMapId]
  );

  const mapLinks = useMemo(
    () => (data?.causeLinks ?? []).filter((l) => !activeMap || l.strategyMapId === activeMap.id),
    [data, activeMap]
  );

  const createMap = async () => {
    const sum = mapForm.Financial + mapForm.Customer + mapForm.InternalProcess + mapForm.LearningGrowth;
    if (!mapForm.code.trim() || !mapForm.titleEn.trim()) {
      setError('Strategy map code and title are required.');
      return;
    }
    if (Math.abs(sum - 100) > 0.01) {
      setError(`Perspective weights must total 100% (currently ${sum}%).`);
      return;
    }
    try {
      const created = await apiRequest<StrategyMap>('/api/bsc/strategy-maps', {
        method: 'POST',
        body: JSON.stringify({
          code: mapForm.code,
          titleEn: mapForm.titleEn,
          orgUnitId: mapForm.orgUnitId,
          descriptionEn: mapForm.descriptionEn,
          perspectiveWeights: {
            Financial: mapForm.Financial,
            Customer: mapForm.Customer,
            InternalProcess: mapForm.InternalProcess,
            LearningGrowth: mapForm.LearningGrowth,
          },
        }),
      });
      setMapModalOpen(false);
      setSelectedMapId(created.id);
      setError('');
      await loadData();
      pushToast({ title: 'Strategy Map Created', message: created.titleEn, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const createCauseLink = async () => {
    if (!activeMap || !linkForm.sourceObjectiveId || !linkForm.targetObjectiveId) {
      setError('Select both source and target strategic objectives.');
      return;
    }
    try {
      await apiRequest('/api/bsc/strategy-maps/cause-links', {
        method: 'POST',
        body: JSON.stringify({
          strategyMapId: activeMap.id,
          sourceObjectiveId: linkForm.sourceObjectiveId,
          targetObjectiveId: linkForm.targetObjectiveId,
          hypothesisEn: linkForm.hypothesisEn,
        }),
      });
      setLinkModalOpen(false);
      setError('');
      await loadData();
      pushToast({ title: 'Cause-Effect Link Added', message: 'Strategic hypothesis mapped.', kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'የስትራቴጂ ካርታ እና ዲዛይነር' : 'Strategy Maps & Cause-Effect Designer'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'በ4 የBSC እይታዎች መካከል የምክንያት እና ውጤት ትስስር እና የክብደት ሚዛን (100%) ይንደፉ።'
              : 'Design balanced 100%-weighted strategy maps and trace cause-and-effect linkages across all 4 BSC perspectives.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PermissionGuard module="StrategyMaps" action="Update">
            <button
              type="button"
              onClick={() => {
                setError('');
                setLinkModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/50"
            >
              <GitCommitHorizontal className="h-3.5 w-3.5" />
              <span>Add Cause-Effect Link</span>
            </button>
          </PermissionGuard>
          <PermissionGuard module="StrategyMaps" action="Create">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMapModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Strategy Map</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Strategy Maps Catalog Strip */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(data?.maps ?? []).map((m) => {
          const isSelected = activeMap?.id === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMapId(m.id)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isSelected
                  ? 'border-emerald-400 bg-emerald-50/40'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-semibold text-emerald-700">{m.code}</span>
                <StatusMarker tone="success" label={m.status} />
              </div>
              <div className="mt-1.5 text-sm font-semibold text-slate-900">
                {lang === 'am' ? m.titleAm : m.titleEn}
              </div>
              <div className="mt-1 text-xs text-slate-500">{m.orgUnitNameEn}</div>
              <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                <span>Fin {m.perspectiveWeights.Financial}%</span>
                <span>·</span>
                <span>Cust {m.perspectiveWeights.Customer}%</span>
                <span>·</span>
                <span>Proc {m.perspectiveWeights.InternalProcess}%</span>
                <span>·</span>
                <span>L&G {m.perspectiveWeights.LearningGrowth}%</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 4-Perspective Visual Hierarchy Board */}
      {activeMap && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Map className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                {lang === 'am' ? activeMap.titleAm : activeMap.titleEn}
              </h2>
            </div>
            <span className="text-xs text-slate-500">{activeMap.descriptionEn}</span>
          </div>

          <div className="space-y-3">
            {PERSPECTIVE_ORDER.map((p) => {
              const objs = (data?.objectives ?? []).filter((o) => o.perspective === p.key);
              const weight = activeMap.perspectiveWeights[p.key];
              return (
                <div key={p.key} className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-xs font-semibold text-slate-900">
                        {lang === 'am' ? p.labelAm : p.labelEn}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-emerald-700">
                      Weight: {weight}%
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                    {objs.slice(0, 6).map((obj) => (
                      <div key={obj.id} className="rounded-lg border border-slate-200 bg-white p-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono-tabular font-semibold text-slate-700">{obj.code}</span>
                          <span className="font-mono-tabular font-semibold text-emerald-700">
                            {obj.scorePercent.toFixed(1)}%
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-medium text-slate-900 line-clamp-2">
                          {lang === 'am' ? obj.titleAm : obj.titleEn}
                        </div>
                        <div className="mt-1.5 text-[11px] text-slate-500">
                          {obj.orgUnitNameEn} · {obj.weightPercent}% wt
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Cause-and-Effect Hypothesis Chain */}
          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-bold text-slate-800">Cause-and-Effect Linkages ({mapLinks.length})</h3>
            <div className="mt-2.5 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {mapLinks.map((lnk) => (
                <div key={lnk.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 font-mono-tabular font-semibold text-slate-800">
                    <span>{lnk.sourceObjectiveCode}</span>
                    <span className="text-[11px] font-normal text-slate-400">({lnk.sourcePerspective})</span>
                    <ArrowRight className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{lnk.targetObjectiveCode}</span>
                    <span className="text-[11px] font-normal text-slate-400">({lnk.targetPerspective})</span>
                  </div>
                  <span className="text-xs text-slate-600">{lnk.hypothesisEn}</span>
                </div>
              ))}
              {mapLinks.length === 0 && (
                <div className="px-4 py-5 text-center text-xs text-slate-500">
                  No cause-and-effect links defined for this map yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Strategy Map Modal */}
      <EnterprisePopup
        open={mapModalOpen}
        onClose={() => setMapModalOpen(false)}
        title="New Enterprise / Unit Strategy Map"
        footer={
          <>
            <button type="button" onClick={() => setMapModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={createMap} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Create Map
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Map Code *</label>
              <input value={mapForm.code} onChange={(e) => setMapForm({ ...mapForm, code: e.target.value })} placeholder="SM-DIR-2019" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Organizational Unit *</label>
              <select value={mapForm.orgUnitId} onChange={(e) => setMapForm({ ...mapForm, orgUnitId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
                {(data?.orgUnits ?? []).slice(0, 30).map((u) => (
                  <option key={u.id} value={u.id}>{u.code} — {u.nameEn}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Map Title (English) *</label>
            <input value={mapForm.titleEn} onChange={(e) => setMapForm({ ...mapForm, titleEn: e.target.value })} placeholder="Directorate FY 2019 EC Strategy Map" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(['Financial', 'Customer', 'InternalProcess', 'LearningGrowth'] as const).map((k) => (
              <div key={k}>
                <label className="block text-[11px] font-medium text-slate-600">{k} (%)</label>
                <input
                  type="number"
                  value={mapForm[k]}
                  onChange={(e) => setMapForm({ ...mapForm, [k]: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>
      </EnterprisePopup>

      {/* Cause-Effect Link Modal */}
      <EnterprisePopup
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Add Cause-and-Effect Hypothesis Link"
        footer={
          <>
            <button type="button" onClick={() => setLinkModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={createCauseLink} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Save Link
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Driver (Source Objective)</label>
            <select value={linkForm.sourceObjectiveId} onChange={(e) => setLinkForm({ ...linkForm, sourceObjectiveId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
              {(data?.objectives ?? []).map((o) => (
                <option key={o.id} value={o.id}>{o.code} ({o.perspective}) — {o.titleEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Outcome (Target Objective)</label>
            <select value={linkForm.targetObjectiveId} onChange={(e) => setLinkForm({ ...linkForm, targetObjectiveId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
              {(data?.objectives ?? []).map((o) => (
                <option key={o.id} value={o.id}>{o.code} ({o.perspective}) — {o.titleEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Strategic Hypothesis</label>
            <textarea rows={2} value={linkForm.hypothesisEn} onChange={(e) => setLinkForm({ ...linkForm, hypothesisEn: e.target.value })} placeholder="Explain how the driver objective elevates the target outcome..." className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
