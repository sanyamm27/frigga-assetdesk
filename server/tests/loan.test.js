const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('../src/app');
const connectDB = require('../src/config/db');
const Asset = require('../src/models/Asset');
const Member = require('../src/models/Member');
const Loan = require('../src/models/Loan');
const loanService = require('../src/services/loanService');
const { parseDueDateIST, getTodayISTString } = require('../src/utils/dateUtils');

let server;
let baseUrl;
const createdAssetIds = [];
const createdMemberIds = [];
const createdLoanIds = [];
const runId = Date.now();

const request = async (endpoint, options = {}) => {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();
  return { status: response.status, body };
};

describe('Loan Management API (/api/loans)', () => {
  let availableAsset;
  let maintenanceAsset;
  let overdueAsset;
  let activeMember;
  let inactiveMember;
  let issuedLoanId;
  let overdueLoanId;

  before(async () => {
    await connectDB();
    await Asset.init();
    await Member.init();
    await Loan.init();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    availableAsset = await Asset.create({
      name: 'Loan Test Laptop',
      assetTag: `LOAN-LAP-${runId}-1`,
      category: 'Laptop',
      status: 'Available',
    });
    maintenanceAsset = await Asset.create({
      name: 'Loan Test Monitor',
      assetTag: `LOAN-MON-${runId}-2`,
      category: 'Monitor',
      status: 'Maintenance',
    });
    overdueAsset = await Asset.create({
      name: 'Loan Test Camera',
      assetTag: `LOAN-CAM-${runId}-3`,
      category: 'Camera',
      status: 'Borrowed',
    });
    createdAssetIds.push(availableAsset._id, maintenanceAsset._id, overdueAsset._id);

    activeMember = await Member.create({
      name: 'Active Borrower',
      email: `active.loan.${runId}@example.com`,
      employeeId: `L-EMP-${runId}-1`,
      department: 'Engineering',
      isActive: true,
    });
    inactiveMember = await Member.create({
      name: 'Inactive Borrower',
      email: `inactive.loan.${runId}@example.com`,
      employeeId: `L-EMP-${runId}-2`,
      department: 'Finance',
      isActive: false,
    });
    createdMemberIds.push(activeMember._id, inactiveMember._id);

    // Seed an active loan whose dueDate is in the past to test overdue filtering
    const pastDueLoan = await Loan.create({
      asset: overdueAsset._id,
      member: activeMember._id,
      issueDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      status: 'ACTIVE',
    });
    overdueLoanId = pastDueLoan._id.toString();
    createdLoanIds.push(pastDueLoan._id);
  });

  after(async () => {
    if (createdLoanIds.length > 0) {
      await Loan.deleteMany({ _id: { $in: createdLoanIds } });
    }
    if (createdAssetIds.length > 0) {
      await Asset.deleteMany({ _id: { $in: createdAssetIds } });
    }
    if (createdMemberIds.length > 0) {
      await Member.deleteMany({ _id: { $in: createdMemberIds } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('1. POST /api/loans successfully issues an available asset to an active member', async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { status, body } = await request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        assetId: availableAsset._id.toString(),
        memberId: activeMember._id.toString(),
        dueDate: futureDate,
      }),
    });

    assert.equal(status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ACTIVE');
    assert.equal(body.data.isOverdue, false);
    assert.equal(body.data.asset.status, 'Borrowed');
    assert.equal(body.data.member._id, activeMember._id.toString());

    issuedLoanId = body.data._id;
    createdLoanIds.push(issuedLoanId);
  });

  it('2. POST /api/loans rejects issuing an already borrowed asset', async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { status, body } = await request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        assetId: availableAsset._id.toString(),
        memberId: activeMember._id.toString(),
        dueDate: futureDate,
      }),
    });

    assert.equal(status, 409);
    assert.equal(body.success, false);
  });

  it('3. POST /api/loans rejects issuing an unavailable (Maintenance) asset', async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { status, body } = await request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        assetId: maintenanceAsset._id.toString(),
        memberId: activeMember._id.toString(),
        dueDate: futureDate,
      }),
    });

    assert.equal(status, 409);
    assert.equal(body.success, false);
  });

  it('4. POST /api/loans rejects issuing to an inactive member', async () => {
    const tempAsset = await Asset.create({
      name: 'Temp Available Asset',
      assetTag: `LOAN-TMP-${runId}`,
      category: 'Accessory',
      status: 'Available',
    });
    createdAssetIds.push(tempAsset._id);

    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { status, body } = await request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        assetId: tempAsset._id.toString(),
        memberId: inactiveMember._id.toString(),
        dueDate: futureDate,
      }),
    });

    assert.equal(status, 400);
    assert.equal(body.success, false);
  });

  it('5. POST /api/loans rejects invalid or past due dates', async () => {
    const pastDate = await request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        assetId: availableAsset._id.toString(),
        memberId: activeMember._id.toString(),
        dueDate: '2020-01-01',
      }),
    });
    assert.equal(pastDate.status, 400);

    const malformedDate = await request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        assetId: availableAsset._id.toString(),
        memberId: activeMember._id.toString(),
        dueDate: 'not-a-date',
      }),
    });
    assert.equal(malformedDate.status, 400);
  });

  it('6. GET /api/loans/overdue returns active loans past dueDate with dynamic isOverdue=true', async () => {
    const { status, body } = await request('/api/loans/overdue');

    assert.equal(status, 200);
    assert.equal(body.success, true);
    const overdue = body.data.find((l) => l._id === overdueLoanId);
    assert.ok(overdue);
    assert.equal(overdue.status, 'ACTIVE');
    assert.equal(overdue.isOverdue, true);
    assert.equal(
      body.data.some((l) => l._id === issuedLoanId),
      false
    );
  });

  it('7. PATCH /api/loans/:id/return successfully returns an active loan', async () => {
    const { status, body } = await request(`/api/loans/${issuedLoanId}/return`, {
      method: 'PATCH',
    });

    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'RETURNED');
    assert.ok(body.data.returnDate);
    assert.equal(body.data.asset.status, 'Available');
  });

  it('8. PATCH /api/loans/:id/return rejects returning the same loan twice', async () => {
    const { status, body } = await request(`/api/loans/${issuedLoanId}/return`, {
      method: 'PATCH',
    });

    assert.equal(status, 409);
    assert.equal(body.success, false);
  });

  it('9. Asset becomes Available after return', async () => {
    const { status, body } = await request(`/api/assets/${availableAsset._id.toString()}`);

    assert.equal(status, 200);
    assert.equal(body.data.status, 'Available');
  });

  it('10. Loan history and active/status filtering remain available', async () => {
    const all = await request('/api/loans');
    assert.equal(all.status, 200);
    assert.ok(all.body.data.some((l) => l._id === issuedLoanId));

    const returned = await request('/api/loans?status=RETURNED');
    assert.equal(returned.status, 200);
    assert.ok(returned.body.data.some((l) => l._id === issuedLoanId));

    const active = await request('/api/loans/active');
    assert.equal(active.status, 200);
    assert.ok(active.body.data.some((l) => l._id === overdueLoanId));
    assert.equal(
      active.body.data.some((l) => l._id === issuedLoanId),
      false
    );

    const single = await request(`/api/loans/${issuedLoanId}`);
    assert.equal(single.status, 200);
    assert.equal(single.body.data._id, issuedLoanId);
    assert.equal(single.body.data.status, 'RETURNED');
  });

  describe('Due-Soon Loans API (GET /api/loans/due-soon)', () => {
    const dueSoonAssetIds = [];
    const dueSoonLoanIds = [];

    const createLoanForDueDate = async (tagSuffix, dueDate, status = 'ACTIVE') => {
      const asset = await Asset.create({
        name: `DueSoon Asset ${tagSuffix}`,
        assetTag: `DS-${runId}-${tagSuffix}`,
        category: 'Laptop',
        status: status === 'ACTIVE' ? 'Borrowed' : 'Available',
      });
      createdAssetIds.push(asset._id);
      dueSoonAssetIds.push(asset._id);

      const loan = await Loan.create({
        asset: asset._id,
        member: activeMember._id,
        dueDate,
        returnDate: status === 'RETURNED' ? new Date() : null,
        status,
      });
      createdLoanIds.push(loan._id);
      dueSoonLoanIds.push(loan._id);
      return loan._id.toString();
    };

    it('validates days query parameter and rejects invalid values', async () => {
      for (const bad of ['-1', '0', '8', 'abc', '1.5']) {
        const res = await request(`/api/loans/due-soon?days=${bad}`);
        assert.equal(res.status, 400, `Expected 400 for days=${bad}`);
        assert.equal(res.body.success, false);
      }
    });

    it('HTTP GET /api/loans/due-soon defaults to 3 days and populates asset and member', async () => {
      const todayIST = getTodayISTString();
      const todayLoanId = await createLoanForDueDate('HTTP-TODAY', parseDueDateIST(todayIST));

      const res = await request('/api/loans/due-soon');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(typeof res.body.count, 'number');
      assert.ok(Array.isArray(res.body.data));

      const found = res.body.data.find((l) => l._id === todayLoanId);
      assert.ok(found);
      assert.equal(found.asset.assetTag, `DS-${runId}-HTTP-TODAY`);
      assert.equal(found.member._id, activeMember._id.toString());
    });

    it('handles IST calendar boundaries, windows (days=3 vs days=5), overdue, and RETURNED exclusions', async () => {
      // Controlled reference time: 2030-05-10 10:00:00 IST
      const controlledNow = new Date('2030-05-10T10:00:00.000+05:30');

      const overdueId = await createLoanForDueDate(
        'PAST',
        parseDueDateIST('2030-05-09'),
        'ACTIVE'
      );
      const dueTodayId = await createLoanForDueDate(
        'DAY0',
        parseDueDateIST('2030-05-10'),
        'ACTIVE'
      );
      const dueTomorrowId = await createLoanForDueDate(
        'DAY1',
        parseDueDateIST('2030-05-11'),
        'ACTIVE'
      );
      const dueDay3Id = await createLoanForDueDate(
        'DAY3',
        parseDueDateIST('2030-05-13'),
        'ACTIVE'
      );
      const dueDay4Id = await createLoanForDueDate(
        'DAY4',
        parseDueDateIST('2030-05-14'),
        'ACTIVE'
      );
      const returnedId = await createLoanForDueDate(
        'RET',
        parseDueDateIST('2030-05-11'),
        'RETURNED'
      );

      // Default 3-day window: 2030-05-10 10:00 IST .. 2030-05-13 23:59:59.999 IST
      const threeDayLoans = await loanService.getDueSoonLoans({ days: 3, now: controlledNow });
      const threeDayIds = threeDayLoans.map((l) => l._id.toString());

      assert.ok(threeDayIds.includes(dueTodayId));
      assert.ok(threeDayIds.includes(dueTomorrowId));
      assert.ok(threeDayIds.includes(dueDay3Id));
      assert.equal(threeDayIds.includes(dueDay4Id), false);
      assert.equal(threeDayIds.includes(overdueId), false);
      assert.equal(threeDayIds.includes(returnedId), false);

      // 5-day window includes DAY4 as well
      const fiveDayLoans = await loanService.getDueSoonLoans({ days: 5, now: controlledNow });
      const fiveDayIds = fiveDayLoans.map((l) => l._id.toString());
      assert.ok(fiveDayIds.includes(dueDay4Id));

      // Near IST midnight (23:50 IST on 2030-05-10 = 18:20 UTC) still uses IST calendar day 2030-05-10
      const nearMidnightIST = new Date('2030-05-10T23:50:00.000+05:30');
      const lateNightLoans = await loanService.getDueSoonLoans({ days: 3, now: nearMidnightIST });
      const lateNightIds = lateNightLoans.map((l) => l._id.toString());
      assert.ok(lateNightIds.includes(dueTodayId));
      assert.ok(lateNightIds.includes(dueDay3Id));
      assert.equal(lateNightIds.includes(dueDay4Id), false);
    });
  });
});
