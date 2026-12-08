import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { CreateCategoryInput } from '../store/useOpsStore';
import { ServiceIconKey, ServiceOrder, ServiceTariffCategory } from '../types';
import { formatRupiah } from '../utils/format';
import { SERVICE_ICON_OPTIONS, ServiceCategoryIcon } from './icons/KsbIcons';
import { ResponsiveDrawer } from './ResponsiveDrawer';

interface MasterTariffSheetProps {
  tariffs: ServiceTariffCategory[];
  orders?: ServiceOrder[];
  onUpdateCategory: (updated: ServiceTariffCategory) => Promise<void> | void;
  onCreateCategory?: (input: CreateCategoryInput) => Promise<ServiceTariffCategory>;
  onArchiveCategory?: (
    categoryId: string,
    isActive: boolean,
    deleteIfUnused?: boolean
  ) => Promise<{ deleted: boolean; isActive: boolean }>;
  onResetDefaults: () => Promise<void> | void;
  onToast?: (msg: string, tone?: 'ok' | 'err') => void;
}

export function MasterTariffSheet({
  tariffs,
  orders = [],
  onUpdateCategory,
  onCreateCategory,
  onArchiveCategory,
  onResetDefaults,
  onToast,
}: MasterTariffSheetProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    cuci_toren: true,
  });
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>(
    'active'
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [draftsById, setDraftsById] = useState<
    Record<string, ServiceTariffCategory>
  >({});
  const [savingById, setSavingById] = useState<Record<string, boolean>>({});
  const [saveErrorsById, setSaveErrorsById] = useState<Record<string, string>>(
    {}
  );

  // Add New Service Drawer state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newShortName, setNewShortName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newIconKey, setNewIconKey] = useState<ServiceIconKey>('sparkles');
  const [newSpecLabel, setNewSpecLabel] = useState('Paket / Ukuran');
  const [newConditionLabel, setNewConditionLabel] = useState('Kondisi Lapangan');
  const [newCycleDays, setNewCycleDays] = useState(90);
  const [newShowOnPublic, setNewShowOnPublic] = useState(true);
  const [newSpecs, setNewSpecs] = useState([
    { label: 'Paket Standar', basePrice: 150000 },
    { label: 'Paket Besar / Ekstra', basePrice: 250000 },
  ]);
  const [newConditions, setNewConditions] = useState([
    { label: 'Kondisi Normal', extraCost: 0 },
    { label: 'Pengerjaan Sulit / Tambahan', extraCost: 50000 },
  ]);
  const [createError, setCreateError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(() => {
    const active = tariffs.filter((t) => t.isActive !== false).length;
    const archived = tariffs.filter((t) => t.isActive === false).length;
    return { active, archived, all: tariffs.length };
  }, [tariffs]);

  const orderCountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      map.set(o.categoryId, (map.get(o.categoryId) ?? 0) + 1);
    }
    return map;
  }, [orders]);

  const visibleTariffs = useMemo(() => {
    return tariffs.filter((t) => {
      if (statusFilter === 'active') return t.isActive !== false;
      if (statusFilter === 'archived') return t.isActive === false;
      return true;
    });
  }, [tariffs, statusFilter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    for (const t of visibleTariffs) all[t.id] = true;
    setExpandedIds(all);
  };

  const collapseAll = () => {
    setExpandedIds({});
  };

  const updateCategoryDraft = (
    cat: ServiceTariffCategory,
    updater: (current: ServiceTariffCategory) => ServiceTariffCategory
  ) => {
    setSaveErrorsById((prev) => {
      if (!prev[cat.id]) return prev;
      const next = { ...prev };
      delete next[cat.id];
      return next;
    });
    setDraftsById((prev) => {
      const current = prev[cat.id] ?? cat;
      return {
        ...prev,
        [cat.id]: updater(current),
      };
    });
  };

  const discardCategoryDraft = (categoryId: string) => {
    setDraftsById((prev) => {
      if (!prev[categoryId]) return prev;
      const next = { ...prev };
      delete next[categoryId];
      return next;
    });
    setSaveErrorsById((prev) => {
      if (!prev[categoryId]) return prev;
      const next = { ...prev };
      delete next[categoryId];
      return next;
    });
  };

  const handleSaveCategoryDraft = async (categoryId: string) => {
    const draft = draftsById[categoryId];
    if (!draft || savingById[categoryId]) return;
    if (!draft.name.trim()) {
      setSaveErrorsById((prev) => ({
        ...prev,
        [categoryId]: 'Nama lengkap layanan wajib diisi.',
      }));
      return;
    }
    if (draft.specs.some((s) => !s.label.trim())) {
      setSaveErrorsById((prev) => ({
        ...prev,
        [categoryId]: 'Semua label parameter paket wajib diisi.',
      }));
      return;
    }

    setSavingById((prev) => ({ ...prev, [categoryId]: true }));
    setSaveErrorsById((prev) => {
      if (!prev[categoryId]) return prev;
      const next = { ...prev };
      delete next[categoryId];
      return next;
    });
    try {
      await onUpdateCategory(draft);
      setDraftsById((prev) => {
        const next = { ...prev };
        delete next[categoryId];
        return next;
      });
      onToast?.(`Perubahan tarif "${draft.name}" berhasil disimpan.`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan perubahan master tarif.';
      setSaveErrorsById((prev) => ({ ...prev, [categoryId]: msg }));
      onToast?.(msg, 'err');
    } finally {
      setSavingById((prev) => ({ ...prev, [categoryId]: false }));
    }
  };

  const handleMetaChange = <K extends keyof ServiceTariffCategory>(
    cat: ServiceTariffCategory,
    field: K,
    value: ServiceTariffCategory[K]
  ) => {
    updateCategoryDraft(cat, (current) => ({ ...current, [field]: value }));
  };

  const handleCycleChange = (cat: ServiceTariffCategory, val: string) => {
    const num = Math.max(1, parseInt(val || '1', 10) || 1);
    updateCategoryDraft(cat, (current) => ({
      ...current,
      repeatCycleDays: num,
    }));
  };

  const handleSpecChange = (
    cat: ServiceTariffCategory,
    specId: string,
    field: 'label' | 'basePrice',
    val: string
  ) => {
    updateCategoryDraft(cat, (current) => ({
      ...current,
      specs: current.specs.map((s) => {
        if (s.id !== specId) return s;
        if (field === 'label') return { ...s, label: val };
        return { ...s, basePrice: Math.max(0, parseInt(val || '0', 10) || 0) };
      }),
    }));
  };

  const handleConditionChange = (
    cat: ServiceTariffCategory,
    condId: string,
    field: 'label' | 'extraCost',
    val: string
  ) => {
    updateCategoryDraft(cat, (current) => ({
      ...current,
      conditions: current.conditions.map((c) => {
        if (c.id !== condId) return c;
        if (field === 'label') return { ...c, label: val };
        return { ...c, extraCost: Math.max(0, parseInt(val || '0', 10) || 0) };
      }),
    }));
  };

  const handleAddSpec = (cat: ServiceTariffCategory) => {
    updateCategoryDraft(cat, (current) => ({
      ...current,
      specs: [
        ...current.specs,
        {
          id: `${current.id}_spec_${Date.now()}`,
          label: 'Opsi Ukuran / Paket Baru',
          basePrice: 100000,
        },
      ],
    }));
  };

  const handleRemoveSpec = (cat: ServiceTariffCategory, specId: string) => {
    updateCategoryDraft(cat, (current) => {
      if (current.specs.length <= 1) return current;
      return {
        ...current,
        specs: current.specs.filter((s) => s.id !== specId),
      };
    });
  };

  const handleAddCondition = (cat: ServiceTariffCategory) => {
    updateCategoryDraft(cat, (current) => ({
      ...current,
      conditions: [
        ...current.conditions,
        {
          id: `${current.id}_cond_${Date.now()}`,
          label: 'Kondisi Tambahan Baru',
          extraCost: 25000,
        },
      ],
    }));
  };

  const handleRemoveCondition = (cat: ServiceTariffCategory, condId: string) => {
    updateCategoryDraft(cat, (current) => {
      if (current.conditions.length <= 1) return current;
      return {
        ...current,
        conditions: current.conditions.filter((c) => c.id !== condId),
      };
    });
  };

  const openCreateDrawer = () => {
    setNewName('');
    setNewShortName('');
    setNewDescription('');
    setNewIconKey('sparkles');
    setNewSpecLabel('Paket / Ukuran');
    setNewConditionLabel('Kondisi Lapangan');
    setNewCycleDays(90);
    setNewShowOnPublic(true);
    setNewSpecs([
      { label: 'Paket Standar', basePrice: 150000 },
      { label: 'Paket Besar / Ekstra', basePrice: 250000 },
    ]);
    setNewConditions([
      { label: 'Kondisi Normal', extraCost: 0 },
      { label: 'Pengerjaan Sulit / Tambahan', extraCost: 50000 },
    ]);
    setCreateError('');
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateCategory) return;
    if (!newName.trim()) {
      setCreateError('Nama layanan wajib diisi.');
      return;
    }
    if (newSpecs.some((s) => !s.label.trim())) {
      setCreateError('Setiap opsi paket harus memiliki label.');
      return;
    }
    setSubmitting(true);
    setCreateError('');
    try {
      const created = await onCreateCategory({
        name: newName.trim(),
        shortName: newShortName.trim() || newName.trim().slice(0, 26),
        description:
          newDescription.trim() ||
          'Layanan profesional bergaransi dari tim KITA SIAP BANTU.',
        iconKey: newIconKey,
        specLabel: newSpecLabel.trim() || 'Paket / Ukuran',
        conditionLabel: newConditionLabel.trim() || 'Kondisi Awal',
        repeatCycleDays: Math.max(1, newCycleDays || 90),
        showOnPublic: newShowOnPublic,
        specs: newSpecs,
        conditions: newConditions,
      });
      setCreateOpen(false);
      setStatusFilter('active');
      setExpandedIds((prev) => ({ ...prev, [created.id]: true }));
      onToast?.(`Kategori jasa "${created.name}" berhasil ditambahkan.`);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Gagal menambah kategori jasa.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveToggle = async (
    cat: ServiceTariffCategory,
    nextActive: boolean,
    deleteIfUnused = false
  ) => {
    if (!onArchiveCategory) {
      try {
        await onUpdateCategory({ ...cat, isActive: nextActive });
      } catch (err) {
        onToast?.(
          err instanceof Error ? err.message : 'Gagal mengubah status layanan.',
          'err'
        );
      }
      return;
    }
    try {
      const res = await onArchiveCategory(cat.id, nextActive, deleteIfUnused);
      if (res.deleted) {
        onToast?.(`Kategori "${cat.name}" dihapus permanen.`);
      } else if (res.isActive) {
        onToast?.(`Kategori "${cat.name}" diaktifkan kembali.`);
      } else {
        onToast?.(`Kategori "${cat.name}" dipindahkan ke arsip.`);
      }
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'Gagal mengubah status layanan.',
        'err'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Memphis Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 shadow-[5px_5px_0_0_var(--memphis-plum)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-1">
            {(
              [
                { id: 'active', label: `Aktif (${counts.active})` },
                { id: 'archived', label: `Diarsipkan (${counts.archived})` },
                { id: 'all', label: `Semua (${counts.all})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`memphis-interactive memphis-focus min-h-[44px] rounded-lg border-2 px-3.5 text-xs font-bold whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]'
                    : 'border-transparent bg-transparent text-[var(--memphis-plum)] hover:bg-[var(--memphis-cream)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="memphis-body-measure hidden text-xs font-medium text-[var(--memphis-plum)]/85 xl:inline">
            Perubahan tersinkron otomatis ke kalkulator admin, CRM, dan Form Order Publik.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
          >
            Buka Semua ({visibleTariffs.length})
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/35"
          >
            Tutup Semua
          </button>

          {confirmReset ? (
            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3 py-1 shadow-[3px_3px_0_0_var(--memphis-pink)]">
              <span className="text-xs font-bold text-[var(--memphis-yellow)]">
                Reset default?
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onResetDefaults();
                    setDraftsById({});
                    setSaveErrorsById({});
                  } catch {
                    // toast shown by parent
                  }
                  setConfirmReset(false);
                }}
                className="memphis-focus-on-dark min-h-[36px] rounded-lg border-2 border-[var(--memphis-yellow)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold text-[var(--memphis-plum)] hover:bg-[var(--memphis-cream)]"
              >
                Ya
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="memphis-focus-on-dark min-h-[36px] rounded-lg border-2 border-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-cream)] hover:bg-[var(--memphis-cream)]/15"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">Reset Default</span>
            </button>
          )}

          {onCreateCategory && (
            <button
              type="button"
              onClick={openCreateDrawer}
              className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[4px_4px_0_0_var(--memphis-pink)] hover:bg-[var(--memphis-plum)]/95"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Jasa Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Editable Catalog Matrix */}
      <div className="overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] shadow-[6px_6px_0_0_var(--memphis-plum)]">
        {visibleTariffs.length === 0 ? (
          <div className="memphis-pattern-dots px-6 py-12 text-center text-sm font-bold text-[var(--memphis-plum)]">
            {statusFilter === 'archived'
              ? 'Belum ada kategori jasa yang diarsipkan.'
              : 'Belum ada kategori jasa pada filter ini.'}
          </div>
        ) : (
          <div className="divide-y-[2.5px] divide-[var(--memphis-plum)]">
            {visibleTariffs.map((serverCat, idx) => {
              const cat = draftsById[serverCat.id] ?? serverCat;
              const isDirty =
                Boolean(draftsById[serverCat.id]) &&
                JSON.stringify(draftsById[serverCat.id]) !==
                  JSON.stringify(serverCat);
              const isSaving = Boolean(savingById[cat.id]);
              const saveError = saveErrorsById[cat.id] ?? '';
              const isOpen = !!expandedIds[cat.id];
              const specPrices = cat.specs.map((s) => s.basePrice);
              const minPrice =
                specPrices.length > 0 ? Math.min(...specPrices) : 0;
              const maxPrice =
                specPrices.length > 0 ? Math.max(...specPrices) : 0;
              const usedOrders = orderCountByCat.get(cat.id) ?? 0;
              const stripeTint =
                cat.isActive === false
                  ? 'bg-[var(--memphis-plum)]/8'
                  : idx % 3 === 1
                    ? 'bg-[var(--memphis-mint)]/12'
                    : idx % 3 === 2
                      ? 'bg-[var(--memphis-yellow)]/15'
                      : 'bg-[var(--memphis-cream)]';

              return (
                <div key={cat.id} className={stripeTint}>
                  {/* Category Summary Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--memphis-yellow)]/25">
                    <button
                      type="button"
                      onClick={() => toggleExpand(cat.id)}
                      className="memphis-focus flex min-h-[44px] min-w-[230px] flex-1 items-center gap-3 rounded-xl px-1 text-left"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-5 w-5 shrink-0 text-[var(--memphis-plum)]" />
                      ) : (
                        <ChevronRight className="h-5 w-5 shrink-0 text-[var(--memphis-plum)]" />
                      )}
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)] ${
                          cat.isActive === false
                            ? 'bg-[var(--memphis-cream)] opacity-60'
                            : idx % 2 === 0
                              ? 'bg-[var(--memphis-yellow)]'
                              : 'bg-[var(--memphis-mint)]'
                        }`}
                      >
                        <ServiceCategoryIcon
                          categoryId={cat.id}
                          iconKey={cat.iconKey}
                          className="h-5 w-5"
                        />
                      </span>
                      <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                        {cat.code}
                      </span>
                      <span
                        className={`font-mono text-sm font-bold ${
                          cat.isActive === false
                            ? 'text-[var(--memphis-plum)]/60 line-through'
                            : 'text-[var(--memphis-plum)]'
                        }`}
                      >
                        {cat.name}
                      </span>
                      {isDirty && (
                        <span className="rounded-md border-2 border-[var(--memphis-pink)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--memphis-plum)]">
                          Belum disimpan
                        </span>
                      )}
                      {cat.isActive === false && (
                        <span className="rounded-md border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--memphis-yellow)]">
                          Arsip
                        </span>
                      )}
                      {cat.showOnPublic !== false && cat.isActive !== false && (
                        <span className="hidden items-center gap-1 rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] sm:inline-flex">
                          <Eye className="h-3 w-3" />
                          Publik
                        </span>
                      )}
                      {cat.showOnPublic === false && (
                        <span className="hidden items-center gap-1 rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] sm:inline-flex">
                          <EyeOff className="h-3 w-3" />
                          Internal
                        </span>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div className="font-mono text-[var(--memphis-plum)]/85 tabular-nums">
                        Range:{' '}
                        <span className="font-bold text-[var(--memphis-plum)]">
                          {minPrice === maxPrice
                            ? formatRupiah(minPrice)
                            : `${formatRupiah(minPrice)} – ${formatRupiah(maxPrice)}`}
                        </span>
                      </div>

                      <label className="flex min-h-[44px] items-center gap-2">
                        <span className="font-semibold text-[var(--memphis-plum)]">
                          Siklus:
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={730}
                          value={cat.repeatCycleDays}
                          onChange={(e) => handleCycleChange(serverCat, e.target.value)}
                          className="h-11 w-20 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                        />
                        <span className="font-bold text-[var(--memphis-plum)]">
                          hr
                        </span>
                      </label>

                      {isDirty && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveCategoryDraft(cat.id)}
                          className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-3.5 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)] disabled:opacity-50"
                        >
                          {isSaving ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Inline Metadata + Specs & Conditions */}
                  {isOpen && (
                    <div className="memphis-pattern-dots space-y-4 border-t-[2.5px] border-[var(--memphis-plum)] px-4 py-4 sm:px-6">
                      {/* Buffered Draft Save Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/35 px-4 py-3 shadow-[3px_3px_0_0_var(--memphis-plum)]">
                        <div className="text-xs font-bold text-[var(--memphis-plum)]">
                          {saveError ? (
                            <span className="text-[var(--memphis-pink)]">
                              {saveError}
                            </span>
                          ) : isDirty ? (
                            <span>
                              Ada perubahan tarif/metadata yang belum disimpan ke server.
                            </span>
                          ) : (
                            <span>
                              Edit tarif di bawah, lalu tekan Simpan Perubahan untuk mengirim ke server.
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={!isDirty || isSaving}
                            onClick={() => discardCategoryDraft(cat.id)}
                            className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)] disabled:opacity-45"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={!isDirty || isSaving}
                            onClick={() => void handleSaveCategoryDraft(cat.id)}
                            className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)] disabled:opacity-45"
                          >
                            {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                          </button>
                        </div>
                      </div>

                      {/* Full Editable Service Metadata */}
                      <div className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 shadow-[4px_4px_0_0_var(--memphis-plum)]">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--memphis-plum)] pb-3">
                          <div>
                            <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                              Identitas & Tampilan Publik Layanan
                            </div>
                            <div className="memphis-body-measure text-xs text-[var(--memphis-plum)]/80">
                              Digunakan pada Form Order Admin, Portal Booking Publik, dan Bio Link
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/30 px-3 text-xs font-bold text-[var(--memphis-plum)]">
                              <input
                                type="checkbox"
                                checked={cat.showOnPublic !== false}
                                onChange={(e) =>
                                  handleMetaChange(serverCat, 'showOnPublic', e.target.checked)
                                }
                                className="h-4 w-4 accent-[var(--memphis-plum)]"
                              />
                              <span>Tampil di Portal Publik</span>
                            </label>

                            {!cat.isCustom && (
                              <>
                                {serverCat.isActive !== false ? (
                                  <button
                                    type="button"
                                    onClick={() => handleArchiveToggle(serverCat, false, false)}
                                    className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
                                  >
                                    <Archive className="h-4 w-4" />
                                    <span>Arsipkan</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleArchiveToggle(serverCat, true, false)}
                                    className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
                                  >
                                    <ArchiveRestore className="h-4 w-4" />
                                    <span>Aktifkan Kembali</span>
                                  </button>
                                )}

                                {usedOrders === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleArchiveToggle(serverCat, false, true)}
                                    className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]"
                                    title="Hapus permanen (hanya tersedia karena belum dipakai di riwayat order)"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    <span>Hapus</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="lg:col-span-2">
                            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                              Nama Lengkap Layanan
                            </label>
                            <input
                              type="text"
                              value={cat.name}
                              onChange={(e) =>
                                handleMetaChange(serverCat, 'name', e.target.value)
                              }
                              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                              Nama Pendek (Tombol/Grafik)
                            </label>
                            <input
                              type="text"
                              value={cat.shortName}
                              onChange={(e) =>
                                handleMetaChange(serverCat, 'shortName', e.target.value)
                              }
                              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="mb-1.5 block text-xs font-bold text-[var(--memphis-plum)]">
                              Ikon Layanan (
                              {SERVICE_ICON_OPTIONS.find((o) => o.key === cat.iconKey)
                                ?.label ?? cat.iconKey}
                              )
                            </label>
                            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                              {SERVICE_ICON_OPTIONS.map((opt) => {
                                const picked = cat.iconKey === opt.key;
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    title={opt.label}
                                    aria-label={opt.label}
                                    onClick={() =>
                                      handleMetaChange(serverCat, 'iconKey', opt.key)
                                    }
                                    className={`memphis-interactive memphis-focus flex min-h-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] ${
                                      picked
                                        ? 'bg-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]'
                                        : 'bg-[var(--memphis-cream)] hover:bg-[var(--memphis-mint)]/35'
                                    }`}
                                  >
                                    <ServiceCategoryIcon
                                      categoryId={cat.id}
                                      iconKey={opt.key}
                                      className="h-5 w-5"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                              Deskripsi Singkat untuk Pelanggan (Portal & Bio)
                            </label>
                            <input
                              type="text"
                              value={cat.description}
                              onChange={(e) =>
                                handleMetaChange(serverCat, 'description', e.target.value)
                              }
                              placeholder="Jelaskan cakupan kerja layanan ini..."
                              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-medium text-[var(--memphis-plum)]"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                              Judul Parameter Paket
                            </label>
                            <input
                              type="text"
                              value={cat.specLabel}
                              onChange={(e) =>
                                handleMetaChange(serverCat, 'specLabel', e.target.value)
                              }
                              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                              Judul Parameter Kondisi
                            </label>
                            <input
                              type="text"
                              value={cat.conditionLabel}
                              onChange={(e) =>
                                handleMetaChange(
                                  serverCat,
                                  'conditionLabel',
                                  e.target.value
                                )
                              }
                              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Specs & Conditions Tables */}
                      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
                        {/* Specs Table */}
                        <div className="overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] shadow-[4px_4px_0_0_var(--memphis-plum)]">
                          <div className="flex items-center justify-between border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 py-2.5">
                            <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                              {cat.specLabel}
                            </span>
                            {!cat.isCustom && (
                              <button
                                type="button"
                                onClick={() => handleAddSpec(serverCat)}
                                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Tambah Opsi</span>
                              </button>
                            )}
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                              <thead>
                                <tr className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                                  <th className="px-3 py-2 text-left font-mono font-bold">
                                    Label Parameter
                                  </th>
                                  <th className="w-36 px-3 py-2 text-right font-mono font-bold">
                                    Harga Dasar (Rp)
                                  </th>
                                  {!cat.isCustom && <th className="w-14 px-2 py-2" />}
                                </tr>
                              </thead>
                              <tbody className="divide-y-2 divide-[var(--memphis-plum)]/30">
                                {cat.specs.map((spec) => (
                                  <tr key={spec.id}>
                                    <td className="px-2 py-2">
                                      <input
                                        type="text"
                                        value={spec.label}
                                        onChange={(e) =>
                                          handleSpecChange(
                                            serverCat,
                                            spec.id,
                                            'label',
                                            e.target.value
                                          )
                                        }
                                        className="h-11 w-full rounded-lg border-2 border-[var(--memphis-plum)]/30 bg-[var(--memphis-cream)] px-2.5 text-xs font-semibold text-[var(--memphis-plum)] focus:border-[var(--memphis-plum)]"
                                      />
                                    </td>
                                    <td className="px-2 py-2">
                                      <input
                                        type="number"
                                        min={0}
                                        step={5000}
                                        value={spec.basePrice}
                                        onChange={(e) =>
                                          handleSpecChange(
                                            serverCat,
                                            spec.id,
                                            'basePrice',
                                            e.target.value
                                          )
                                        }
                                        className="h-11 w-full rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                                      />
                                    </td>
                                    {!cat.isCustom && (
                                      <td className="px-2 py-2 text-center">
                                        <button
                                          type="button"
                                          disabled={cat.specs.length <= 1}
                                          onClick={() => handleRemoveSpec(serverCat, spec.id)}
                                          className="memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] disabled:opacity-35"
                                          aria-label="Hapus opsi"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </td>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Conditions Table */}
                        <div className="overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] shadow-[4px_4px_0_0_var(--memphis-plum)]">
                          <div className="flex items-center justify-between border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 py-2.5">
                            <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                              {cat.conditionLabel}
                            </span>
                            {!cat.isCustom && (
                              <button
                                type="button"
                                onClick={() => handleAddCondition(serverCat)}
                                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Tambah Kondisi</span>
                              </button>
                            )}
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-xs">
                              <thead>
                                <tr className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                                  <th className="px-3 py-2 text-left font-mono font-bold">
                                    Label Kondisi Awal
                                  </th>
                                  <th className="w-36 px-3 py-2 text-right font-mono font-bold">
                                    Tambahan Biaya (Rp)
                                  </th>
                                  {!cat.isCustom && <th className="w-14 px-2 py-2" />}
                                </tr>
                              </thead>
                              <tbody className="divide-y-2 divide-[var(--memphis-plum)]/30">
                                {cat.conditions.map((cond) => (
                                  <tr key={cond.id}>
                                    <td className="px-2 py-2">
                                      <input
                                        type="text"
                                        value={cond.label}
                                        onChange={(e) =>
                                          handleConditionChange(
                                            serverCat,
                                            cond.id,
                                            'label',
                                            e.target.value
                                          )
                                        }
                                        className="h-11 w-full rounded-lg border-2 border-[var(--memphis-plum)]/30 bg-[var(--memphis-cream)] px-2.5 text-xs font-semibold text-[var(--memphis-plum)] focus:border-[var(--memphis-plum)]"
                                      />
                                    </td>
                                    <td className="px-2 py-2">
                                      <input
                                        type="number"
                                        min={0}
                                        step={5000}
                                        value={cond.extraCost}
                                        onChange={(e) =>
                                          handleConditionChange(
                                            serverCat,
                                            cond.id,
                                            'extraCost',
                                            e.target.value
                                          )
                                        }
                                        className="h-11 w-full rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                                      />
                                    </td>
                                    {!cat.isCustom && (
                                      <td className="px-2 py-2 text-center">
                                        <button
                                          type="button"
                                          disabled={cat.conditions.length <= 1}
                                          onClick={() =>
                                            handleRemoveCondition(serverCat, cond.id)
                                          }
                                          className="memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] disabled:opacity-35"
                                          aria-label="Hapus kondisi"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </td>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add New Service Drawer */}
      <ResponsiveDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Kategori Jasa Baru"
        subtitle="Layanan baru langsung tersedia di Form Admin, Bio Link (/layanan), dan Form Order (/pesan)"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="ksb-create-service-form"
              disabled={submitting}
              className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-5 text-xs font-bold text-[var(--memphis-yellow)] shadow-[4px_4px_0_0_var(--memphis-pink)] disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Kategori Jasa'}
            </button>
          </div>
        }
      >
        <form
          id="ksb-create-service-form"
          onSubmit={handleCreateSubmit}
          className="space-y-4"
        >
          {createError && (
            <div className="rounded-xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 py-2.5 text-xs font-bold text-[var(--memphis-yellow)]">
              {createError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Nama Lengkap Layanan
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Cuci AC & Isi Freon Rumah"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Nama Pendek
              </label>
              <input
                type="text"
                value={newShortName}
                onChange={(e) => setNewShortName(e.target.value)}
                placeholder="Contoh: Cuci AC"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-bold text-[var(--memphis-plum)]">
                Pilih Ikon Layanan (
                {SERVICE_ICON_OPTIONS.find((o) => o.key === newIconKey)?.label ??
                  newIconKey}
                )
              </label>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {SERVICE_ICON_OPTIONS.map((opt) => {
                  const picked = newIconKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      onClick={() => setNewIconKey(opt.key)}
                      className={`memphis-interactive memphis-focus flex min-h-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] ${
                        picked
                          ? 'bg-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]'
                          : 'bg-[var(--memphis-cream)] hover:bg-[var(--memphis-mint)]/35'
                      }`}
                    >
                      <ServiceCategoryIcon
                        categoryId="custom_preview"
                        iconKey={opt.key}
                        className="h-5 w-5"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Deskripsi untuk Pelanggan
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Contoh: Pembersihan indoor/outdoor AC dan pengecekan tekanan freon"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-medium text-[var(--memphis-plum)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Label Paket / Ukuran
              </label>
              <input
                type="text"
                value={newSpecLabel}
                onChange={(e) => setNewSpecLabel(e.target.value)}
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Label Kondisi Awal
              </label>
              <input
                type="text"
                value={newConditionLabel}
                onChange={(e) => setNewConditionLabel(e.target.value)}
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Siklus Repeat Ideal (hari)
              </label>
              <input
                type="number"
                min={1}
                max={730}
                value={newCycleDays}
                onChange={(e) =>
                  setNewCycleDays(
                    Math.max(1, parseInt(e.target.value || '90', 10) || 90)
                  )
                }
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              />
            </div>

            <div className="flex items-end">
              <label className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/30 px-3 text-xs font-bold text-[var(--memphis-plum)]">
                <input
                  type="checkbox"
                  checked={newShowOnPublic}
                  onChange={(e) => setNewShowOnPublic(e.target.checked)}
                  className="h-4 w-4 accent-[var(--memphis-plum)]"
                />
                <span>Tampil di Bio & Form Publik</span>
              </label>
            </div>
          </div>

          {/* Initial Specs */}
          <div className="rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/25 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                Opsi Paket & Harga Dasar Awal
              </span>
              <button
                type="button"
                onClick={() =>
                  setNewSpecs((prev) => [
                    ...prev,
                    { label: `Paket ${prev.length + 1}`, basePrice: 100000 },
                  ])
                }
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Paket</span>
              </button>
            </div>
            <div className="space-y-2">
              {newSpecs.map((sp, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sp.label}
                    onChange={(e) =>
                      setNewSpecs((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item
                        )
                      )
                    }
                    className="h-11 flex-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                  />
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={sp.basePrice}
                    onChange={(e) =>
                      setNewSpecs((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                basePrice: Math.max(
                                  0,
                                  parseInt(e.target.value || '0', 10) || 0
                                ),
                              }
                            : item
                        )
                      )
                    }
                    className="h-11 w-32 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                  />
                  {newSpecs.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setNewSpecs((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Hapus paket"
                      className="memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Initial Conditions */}
          <div className="rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                Opsi Kondisi & Biaya Tambahan Awal
              </span>
              <button
                type="button"
                onClick={() =>
                  setNewConditions((prev) => [
                    ...prev,
                    { label: `Kondisi ${prev.length + 1}`, extraCost: 25000 },
                  ])
                }
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Kondisi</span>
              </button>
            </div>
            <div className="space-y-2">
              {newConditions.map((cd, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={cd.label}
                    onChange={(e) =>
                      setNewConditions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item
                        )
                      )
                    }
                    className="h-11 flex-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                  />
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={cd.extraCost}
                    onChange={(e) =>
                      setNewConditions((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                extraCost: Math.max(
                                  0,
                                  parseInt(e.target.value || '0', 10) || 0
                                ),
                              }
                            : item
                        )
                      )
                    }
                    className="h-11 w-32 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                  />
                  {newConditions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setNewConditions((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Hapus kondisi"
                      className="memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </form>
      </ResponsiveDrawer>
    </div>
  );
}
