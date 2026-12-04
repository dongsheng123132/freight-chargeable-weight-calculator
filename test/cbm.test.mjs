import test from 'node:test';
import assert from 'node:assert/strict';

const INCH_TO_CM = 2.54;

export function calculateFreight({ rows, mode = 'air6', unit = 'cm', minBillable = 0 }) {
  const factor = unit === 'in' ? INCH_TO_CM : 1;
  const divisor = mode === 'air5' ? 5000 : 6000;
  let totalCbm = 0;
  let actualKg = 0;
  for (const r of rows) {
    const qty = Number(r.qty || 1);
    const l = Number(r.l) * factor;
    const w = Number(r.w) * factor;
    const h = Number(r.h) * factor;
    totalCbm += ((l * w * h) / 1e6) * qty;
    actualKg += Number(r.kg) * qty;
  }
  const volumetricKg = (totalCbm * 1e6) / divisor;
  const chargeableKg = Math.max(actualKg, volumetricKg);
  const billable = mode === 'sea' ? Math.max(totalCbm, minBillable) : Math.max(chargeableKg, minBillable);
  return {
    totalCbm: Number(totalCbm.toFixed(4)),
    actualKg: Number(actualKg.toFixed(2)),
    volumetricKg: Number(volumetricKg.toFixed(2)),
    chargeableKg: Number(chargeableKg.toFixed(2)),
    billable: Number(billable.toFixed(4)),
  };
}

test('Air freight /6000 selects volumetric weight for bulky cartons', () => {
  const res = calculateFreight({ rows: [{ l: 60, w: 50, h: 40, kg: 12, qty: 2 }], mode: 'air6' });
  assert.equal(res.totalCbm, 0.24);
  assert.equal(res.actualKg, 24);
  assert.equal(res.volumetricKg, 40);
  assert.equal(res.chargeableKg, 40);
});

test('Air express /5000 divisor yields higher volumetric weight than /6000', () => {
  const res = calculateFreight({ rows: [{ l: 60, w: 50, h: 40, kg: 12, qty: 1 }], mode: 'air5' });
  assert.equal(res.volumetricKg, 24);
  assert.equal(res.chargeableKg, 24);
});

test('Sea LCL enforces 1.0 CBM minimum billable threshold', () => {
  const res = calculateFreight({ rows: [{ l: 50, w: 40, h: 40, kg: 18, qty: 5 }], mode: 'sea', minBillable: 1 });
  assert.equal(res.totalCbm, 0.4);
  assert.equal(res.billable, 1);
});

test('Inch input converts accurately using exact 2.54 cm/in', () => {
  const res = calculateFreight({ rows: [{ l: 20, w: 20, h: 20, kg: 10, qty: 1 }], mode: 'air6', unit: 'in' });
  const expectedCbm = Number((((20 * 2.54) ** 3) / 1e6).toFixed(4));
  assert.equal(res.totalCbm, expectedCbm);
  assert.ok(res.volumetricKg > 21.8 && res.volumetricKg < 21.9);
});
