// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MasterTariffSheet } from '../../src/components/MasterTariffSheet.tsx';
import { useOpsStore } from '../../src/store/useOpsStore.ts';
import type { ServiceOrder, ServiceTariffCategory } from '../../src/types.ts';
import { DEFAULT_MASTER_TARIFFS } from '../../src/utils/defaultCatalog.ts';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SAMPLE_ORDER: ServiceOrder = {
  id: 'ord-ui-1',
  invoiceNumber: 'KSB-261205-001',
  date: '2026-12-05',
  time: '09:00',
  customerName: 'Pelanggan Frontend',
  customerPhone: '081234567890',
  address: 'Jl. Frontend 1',
  area: 'Jakarta Selatan',
  leadSource: 'Website',
  status: 'Baru Masuk',
  categoryId: 'cuci_toren',
  categoryName: 'Jasa Cuci Toren Air',
  specId: 'cuci_toren_spec_1',
  specLabel: 'Toren <= 1000L',
  conditionId: 'cuci_toren_cond_1',
  conditionLabel: 'Normal',
  technicianId: null,
  technicianName: null,
  basePrice: 150000,
  conditionCost: 0,
  discount: 0,
  totalPrice: 150000,
  operationalCost: 0,
  technicianFee: 0,
  paymentStatus: 'Belum Bayar',
  paymentMethod: 'Transfer Bank',
  paidAmount: 0,
  notes: '',
  createdAt: '2026-12-05T01:00:00Z',
  updatedAt: '2026-12-05T01:00:00Z',
};

describe('Phase 2B Frontend: Store Rollback & In-Flight Lock (BUG-01, SYS-04) + MasterTariff Buffered Edits (BUG-02)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('rolls back optimistic order/tariff state on server error or network failure, never switches storageMode to local, and blocks duplicate concurrent updates', async () => {
    let statusPatchCalls = 0;
    let resolveSlowStatus!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === '/api/admin/auth/status') {
        return jsonRes({ authenticated: true, needsSetup: false, requiresBootstrapToken: false });
      }
      if (url === '/api/admin/bootstrap') {
        return jsonRes({
          orders: [SAMPLE_ORDER],
          tariffs: [DEFAULT_MASTER_TARIFFS[0]],
          technicians: [],
          auditEvents: [],
        });
      }
      if (url === '/api/admin/events') {
        // Keep SSE idle without failing immediately
        return new Response(new ReadableStream({ start() {} }), { status: 200 });
      }
      if (url.endsWith('/status') && init?.method === 'PATCH') {
        statusPatchCalls += 1;
        if (statusPatchCalls === 1) {
          return jsonRes({ error: 'Transisi status order tidak diizinkan.' }, 409);
        }
        return new Promise<Response>((resolve) => {
          resolveSlowStatus = resolve;
        });
      }
      if (url.includes('/api/admin/tariffs/')) {
        throw new TypeError('Network down');
      }
      return jsonRes({});
    });

    let storeApi!: ReturnType<typeof useOpsStore>;
    function StoreHarness() {
      storeApi = useOpsStore();
      return <div data-testid="status">{storeApi.orders[0]?.status ?? 'none'}</div>;
    }

    render(<StoreHarness />);

    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('Baru Masuk');
    });

    // 1. Server 409 rolls back status and rethrows error
    await expect(
      act(async () => {
        await storeApi.updateOrderStatus('ord-ui-1', 'Selesai');
      })
    ).rejects.toThrow(/Transisi status/);
    expect(storeApi.orders[0].status).toBe('Baru Masuk');
    expect(storeApi.storageMode).toBe('sqlite');

    // 2. Network rejection on tariff update rolls back AND stays in sqlite mode (never 'local')
    const editedTariff: ServiceTariffCategory = {
      ...storeApi.tariffs[0],
      name: 'Edited Name Should Rollback',
    };
    await expect(
      act(async () => {
        await storeApi.updateCategoryTariff(editedTariff);
      })
    ).rejects.toThrow();
    expect(storeApi.tariffs[0].name).toBe(DEFAULT_MASTER_TARIFFS[0].name);
    expect(storeApi.storageMode).toBe('sqlite');

    // 3. Concurrency guard drops duplicate simultaneous updateOrderStatus call for same order
    let firstPromise!: Promise<void>;
    act(() => {
      firstPromise = storeApi.updateOrderStatus('ord-ui-1', 'Dijadwalkan');
      void storeApi.updateOrderStatus('ord-ui-1', 'Dikerjakan');
    });
    await waitFor(() => expect(statusPatchCalls).toBe(2));
    resolveSlowStatus(
      jsonRes({
        order: { ...SAMPLE_ORDER, status: 'Dijadwalkan' },
      })
    );
    await act(async () => {
      await firstPromise;
    });
    expect(statusPatchCalls).toBe(2);
    expect(storeApi.orders[0].status).toBe('Dijadwalkan');
  });

  it('buffers inline MasterTariffSheet edits locally until Simpan Perubahan, supports Batal discard, and preserves draft on save failure (BUG-02)', async () => {
    const initialTariff: ServiceTariffCategory = {
      ...DEFAULT_MASTER_TARIFFS[0],
    };
    const onUpdateCategory = vi
      .fn<(updated: ServiceTariffCategory) => Promise<void>>()
      .mockRejectedValueOnce(new Error('Validasi tarif gagal di server'))
      .mockResolvedValueOnce(undefined);
    const onResetDefaults = vi.fn();

    render(
      <MasterTariffSheet
        tariffs={[initialTariff]}
        orders={[]}
        onUpdateCategory={onUpdateCategory}
        onResetDefaults={onResetDefaults}
      />
    );

    const nameInput = screen.getByDisplayValue(initialTariff.name);
    fireEvent.change(nameInput, { target: { value: 'Jasa Cuci Toren Premium' } });

    // Typing triggers ZERO API calls and shows dirty badge
    expect(onUpdateCategory).toHaveBeenCalledTimes(0);
    expect(screen.getByText('Belum disimpan')).toBeTruthy();

    // Clicking Batal discards buffered draft without API calls
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(screen.queryByText('Belum disimpan')).toBeNull();
    expect(
      (screen.getByDisplayValue(initialTariff.name) as HTMLInputElement).value
    ).toBe(initialTariff.name);

    // Edit again and click Simpan Perubahan -> first attempt fails, draft & inline error stay visible
    fireEvent.change(screen.getByDisplayValue(initialTariff.name), {
      target: { value: 'Jasa Cuci Toren Baru' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    });
    expect(onUpdateCategory).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Validasi tarif gagal di server')).toBeTruthy();
    expect(screen.getByDisplayValue('Jasa Cuci Toren Baru')).toBeTruthy();

    // Retry Simpan Perubahan succeeds and clears dirty indicator
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    });
    expect(onUpdateCategory).toHaveBeenCalledTimes(2);
    expect(onUpdateCategory.mock.calls[1][0].name).toBe('Jasa Cuci Toren Baru');
    expect(screen.queryByText('Belum disimpan')).toBeNull();
  });
});
