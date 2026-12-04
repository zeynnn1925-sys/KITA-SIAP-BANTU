import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Trash2,
  Wrench,
} from 'lucide-react';
import { OrderStatus, TechnicianPortalTask } from '../types';
import { formatDateID, formatPhoneDisplay, normalizePhone } from '../utils/format';
import { KsbBrandMark } from './icons/KsbIcons';
import { MemphisSquiggle } from './MemphisShowcase';
import { OrderStatusBadge } from './StatusBadge';

interface TechnicianPortalViewProps {
  token: string;
}

const TECH_ALLOWED_STATUSES: OrderStatus[] = ['Dijadwalkan', 'Dikerjakan', 'Selesai'];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;

async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Hanya file gambar JPG, PNG, atau WebP yang diizinkan.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ukuran file gambar terlalu besar (maksimal 10 MB per foto).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file gambar.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak didukung.'));
    el.src = dataUrl;
  });

  const maxSide = 800;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas browser tidak tersedia.');
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export function TechnicianPortalView({ token }: TechnicianPortalViewProps) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [task, setTask] = useState<TechnicianPortalTask | null>(null);

  const [status, setStatus] = useState<OrderStatus>('Dijadwalkan');
  const [beforePhotos, setBeforePhotos] = useState<string[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [fieldReportNotes, setFieldReportNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState('');

  const fetchTask = useCallback(async () => {
    if (!token) {
      setErrorMsg('Tautan tugas teknisi tidak memiliki token akses.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/tech/task', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Tautan tugas tidak valid, kedaluwarsa, atau telah dicabut.');
      }
      const loaded = data.task as TechnicianPortalTask;
      setTask(loaded);
      setStatus(
        TECH_ALLOWED_STATUSES.includes(loaded.status)
          ? loaded.status
          : 'Dijadwalkan'
      );
      setBeforePhotos(Array.isArray(loaded.beforePhotos) ? loaded.beforePhotos : []);
      setAfterPhotos(Array.isArray(loaded.afterPhotos) ? loaded.afterPhotos : []);
      setFieldReportNotes(loaded.fieldReportNotes ?? '');
    } catch (err) {
      setTask(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat detail tugas lapangan.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  const handlePhotoUpload = async (
    kind: 'before' | 'after',
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const current = kind === 'before' ? beforePhotos : afterPhotos;
    const remainingSlots = Math.max(0, 4 - current.length);
    if (remainingSlots === 0) {
      setErrorMsg(`Maksimal 4 foto ${kind === 'before' ? 'Sebelum' : 'Sesudah'}.`);
      return;
    }

    const picked = Array.from(files).slice(0, remainingSlots);
    try {
      const compressed = await Promise.all(
        picked.map((file) => compressImageFileToDataUrl(file))
      );
      if (kind === 'before') {
        setBeforePhotos((prev) => [...prev, ...compressed].slice(0, 4));
      } else {
        setAfterPhotos((prev) => [...prev, ...compressed].slice(0, 4));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses foto dari perangkat.'
      );
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setSaving(true);
    setSaveBanner('');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/tech/orders/${encodeURIComponent(task.orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          beforePhotos,
          afterPhotos,
          fieldReportNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menyimpan laporan lapangan.');
      }
      setTask(data.task as TechnicianPortalTask);
      setSaveBanner('Progres & dokumentasi lapangan berhasil dikirim ke admin.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan laporan.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="memphis-scope memphis-pattern-dots min-h-screen px-4 py-5 text-[var(--memphis-plum)]"
      style={{
        backgroundColor: 'var(--memphis-cream)',
        fontFamily: 'var(--memphis-font-body)',
      }}
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <header
          className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-[72px] shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1">
              <KsbBrandMark className="h-full w-full" />
            </span>
            <div>
              <div
                className="text-base font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Portal Tugas Teknisi
              </div>
              <div className="text-xs font-semibold text-[var(--memphis-plum)]/80">
                {task?.technicianName ? `Mitra: ${task.technicianName}` : 'KITA SIAP BANTU'}
              </div>
            </div>
          </div>

          <a
            href="https://wa.me/6289643573243"
            target="_blank"
            rel="noopener noreferrer"
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            <Phone className="h-4 w-4" />
            <span>Admin Pusat</span>
          </a>
        </header>

        {loading && (
          <div
            className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-8 text-center text-sm font-bold"
            style={{ boxShadow: 'var(--memphis-shadow-md)' }}
          >
            Memuat detail tugas lapangan...
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border-[3px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-4 py-3 text-xs font-bold text-[var(--memphis-yellow)]"
            style={{ boxShadow: '4px 4px 0 0 var(--memphis-pink)' }}
          >
            {errorMsg}
          </div>
        )}

        {saveBanner && (
          <div
            className="flex items-center gap-2 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 py-3 text-xs font-bold text-[var(--memphis-plum)]"
            style={{ boxShadow: '4px 4px 0 0 var(--memphis-plum)' }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveBanner}</span>
          </div>
        )}

        {task && (
          <>
            {/* Scoped Job Ticket (Zero financial/billing data) */}
            <section
              className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-5"
              style={{ boxShadow: 'var(--memphis-shadow-md)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                    {task.trackingCode}
                  </span>
                  <OrderStatusBadge status={task.status} />
                </div>
                <MemphisSquiggle className="h-4 w-16" />
              </div>

              <h1
                className="mt-3 text-xl font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {task.serviceName}
              </h1>
              <p className="mt-0.5 text-xs font-semibold text-[var(--memphis-plum)]/85">
                {task.specLabel} · {task.conditionLabel}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
                    Jadwal Kunjungan
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 font-mono font-bold text-[var(--memphis-plum)] tabular-nums">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>
                      {formatDateID(task.date)} · {task.time || '--:--'}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
                    Teknisi Bertugas
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                    {task.technicianName}
                  </div>
                  {task.expiresAt && (
                    <div className="mt-0.5 text-[11px] font-semibold text-[var(--memphis-plum)]/75">
                      Tautan kedaluwarsa: {formatDateID(task.expiresAt.slice(0, 10))}
                    </div>
                  )}
                </div>

                <div className="border-t-2 border-[var(--memphis-plum)]/20 pt-3 sm:col-span-2">
                  <div className="text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
                    Pelanggan & Lokasi Tugas
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                    {task.customerName}
                  </div>
                  <div className="mt-1 flex items-start gap-1.5 font-medium text-[var(--memphis-plum)]/90">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--memphis-pink)]" />
                    <span>
                      {task.address || '-'}
                      {task.area ? ` (${task.area})` : ''}
                    </span>
                  </div>
                  {task.notes && (
                    <div className="mt-2 rounded-lg border-2 border-[var(--memphis-plum)]/35 bg-[var(--memphis-yellow)]/30 px-2.5 py-2 text-xs font-semibold">
                      Catatan order: {task.notes}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={`tel:${task.customerPhone}`}
                      className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
                    >
                      <Phone className="h-4 w-4" />
                      <span className="tabular-nums">
                        {formatPhoneDisplay(task.customerPhone)}
                      </span>
                    </a>
                    <a
                      href={`https://wa.me/${normalizePhone(task.customerPhone)}?text=${encodeURIComponent(
                        `Halo Kak ${task.customerName}, saya ${task.technicianName} teknisi KITA SIAP BANTU untuk tugas ${task.trackingCode}. Saya izin konfirmasi perjalanan menuju lokasi.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Chat Pelanggan</span>
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* Status & Before/After Field Evidence Form */}
            <form
              onSubmit={handleSaveUpdate}
              className="space-y-5 rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5"
              style={{ boxShadow: 'var(--memphis-shadow-md)' }}
            >
              <div>
                <div className="mb-2 flex items-center gap-2 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                  <Wrench className="h-4 w-4 text-[var(--memphis-pink)]" />
                  <span>1. Update Status Pengerjaan</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {TECH_ALLOWED_STATUSES.map((st) => {
                    const active = status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(st)}
                        className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-2 text-xs font-bold ${
                          active
                            ? st === 'Selesai'
                              ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                              : 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                            : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                        }`}
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Before Photos */}
              <div className="border-t-2 border-[var(--memphis-plum)]/25 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                      2. Foto Kondisi Sebelum ({beforePhotos.length}/4)
                    </div>
                    <p className="text-xs text-[var(--memphis-plum)]/75">
                      Format JPG/PNG/WebP · otomatis dikompres sebelum dikirim
                    </p>
                  </div>
                  <label className="memphis-interactive memphis-focus inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]">
                    <Camera className="h-4 w-4" />
                    <span>Tambah Foto Sebelum</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => {
                        handlePhotoUpload('before', e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {beforePhotos.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {beforePhotos.map((src, idx) => (
                      <div
                        key={`before-${idx}`}
                        className="relative overflow-hidden rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
                      >
                        <img
                          src={src}
                          alt={`Foto sebelum ${idx + 1}`}
                          className="h-28 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBeforePhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Hapus foto sebelum ${idx + 1}`}
                          className="memphis-focus-on-dark absolute right-1 top-1 flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* After Photos */}
              <div className="border-t-2 border-[var(--memphis-plum)]/25 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                      3. Foto Hasil Sesudah ({afterPhotos.length}/4)
                    </div>
                    <p className="text-xs text-[var(--memphis-plum)]/75">
                      Format JPG/PNG/WebP · tampil di portal lacak pelanggan
                    </p>
                  </div>
                  <label className="memphis-interactive memphis-focus inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]">
                    <Camera className="h-4 w-4" />
                    <span>Tambah Foto Sesudah</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => {
                        handlePhotoUpload('after', e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {afterPhotos.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {afterPhotos.map((src, idx) => (
                      <div
                        key={`after-${idx}`}
                        className="relative overflow-hidden rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
                      >
                        <img
                          src={src}
                          alt={`Foto sesudah ${idx + 1}`}
                          className="h-28 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAfterPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Hapus foto sesudah ${idx + 1}`}
                          className="memphis-focus-on-dark absolute right-1 top-1 flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Field Report Notes */}
              <div className="border-t-2 border-[var(--memphis-plum)]/25 pt-4">
                <label className="mb-1.5 block font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  Catatan Hasil Pengerjaan Teknisi
                </label>
                <textarea
                  rows={3}
                  value={fieldReportNotes}
                  onChange={(e) => setFieldReportNotes(e.target.value)}
                  placeholder="Contoh: Toren bersih menyeluruh, pelampung aman, air mengalir normal."
                  className="memphis-focus w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2.5 text-xs font-medium text-[var(--memphis-plum)]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="memphis-interactive memphis-focus-on-dark flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-sm font-bold text-[var(--memphis-yellow)] disabled:opacity-50"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: '4px 4px 0 0 var(--memphis-pink)',
                }}
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Menyimpan Laporan...' : 'Simpan & Kirim Laporan Lapangan'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
