const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectTestDatabase } = require('./helpers/testDatabase');
const { createAuthenticatedClient } = require('./helpers/testAuth');
const Asset = require('../src/models/Asset');
const Member = require('../src/models/Member');
const Loan = require('../src/models/Loan');
const User = require('../src/models/User');
const loanService = require('../src/services/loanService');
const { parseDueDateIST, getTodayISTString } = require('../src/utils/dateUtils');

let server;
let baseUrl;
let request;
const createdAssetIds = [];
const createdMemberIds = [];
const createdLoanIds = [];
const createdUserIds = [];
const runId = Date.now();

describe('Loan Management API (/api/loans)', () => {
  let availableAsset;
  let maintenanceAsset;
  let overdueAsset;
  let activeMember;
  let inactiveMember;
  let issuedLoanId;
  let overdueLoanId;

  before(async () => {
    await connectTestDatabase();
    await Asset.init();
    await Member.init();
    await Loan.init();
    await User.init();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    const authClient = await createAuthenticatedClient(baseUrl, {
      displayName: 'Loan Test Admin',
      email: `loan.admin.${runId}@example.com`,
      password: 'TestAdminPass#2026',
      role: 'admin',
      createdUserIds,
    });
    request = authClient.request;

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
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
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

  describe('Concurrency Race Safeguards', () => {
    const createRaceFixtures = async (suffix) => {
      const asset = await Asset.create({
        name: `Race Asset ${suffix}`,
        assetTag: `RACE-${runId}-${suffix}`,
        category: 'Laptop',
        status: 'Available',
      });
      const member = await Member.create({
        name: `Race Member ${suffix}`,
        email: `race.${suffix}.${runId}@example.com`,
        employeeId: `RACE-EMP-${runId}-${suffix}`,
        department: 'Engineering',
        isActive: true,
      });
      createdAssetIds.push(asset._id);
      createdMemberIds.push(member._id);
      return { asset, member };
    };

    it('serializes concurrent member deactivation (PATCH /deactivate) and loan issuance', async () => {
      const { asset, member } = await createRaceFixtures('DEACT');
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const [deactivateRes, loanRes] = await Promise.all([
        request(`/api/members/${member._id.toString()}/deactivate`, { method: 'PATCH' }),
        request('/api/loans', {
          method: 'POST',
          body: JSON.stringify({
            assetId: asset._id.toString(),
            memberId: member._id.toString(),
            dueDate: futureDate,
          }),
        }),
      ]);

      if (loanRes.status === 201) {
        createdLoanIds.push(loanRes.body.data._id);
        assert.equal(loanRes.body.success, true);
        assert.equal(deactivateRes.status, 409);
        assert.equal(deactivateRes.body.success, false);

        const [dbMember, dbAsset, activeLoans] = await Promise.all([
          Member.findById(member._id),
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id, member: member._id, status: 'ACTIVE' }),
        ]);
        assert.equal(dbMember.isActive, true);
        assert.equal(dbAsset.status, 'Borrowed');
        assert.equal(activeLoans, 1);
      } else {
        assert.equal(deactivateRes.status, 200);
        assert.equal(deactivateRes.body.success, true);
        assert.equal(loanRes.status, 400);
        assert.equal(loanRes.body.success, false);

        const [dbMember, dbAsset, totalLoans] = await Promise.all([
          Member.findById(member._id),
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id, member: member._id }),
        ]);
        assert.equal(dbMember.isActive, false);
        assert.equal(dbAsset.status, 'Available');
        assert.equal(totalLoans, 0);
      }
    });

    it('serializes concurrent member update (PUT isActive=false) and loan issuance', async () => {
      const { asset, member } = await createRaceFixtures('PUT-DEACT');
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const [updateRes, loanRes] = await Promise.all([
        request(`/api/members/${member._id.toString()}`, {
          method: 'PUT',
          body: JSON.stringify({ isActive: false }),
        }),
        request('/api/loans', {
          method: 'POST',
          body: JSON.stringify({
            assetId: asset._id.toString(),
            memberId: member._id.toString(),
            dueDate: futureDate,
          }),
        }),
      ]);

      if (loanRes.status === 201) {
        createdLoanIds.push(loanRes.body.data._id);
        assert.equal(loanRes.body.success, true);
        assert.equal(updateRes.status, 409);
        assert.equal(updateRes.body.success, false);

        const [dbMember, dbAsset, activeLoans] = await Promise.all([
          Member.findById(member._id),
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id, member: member._id, status: 'ACTIVE' }),
        ]);
        assert.equal(dbMember.isActive, true);
        assert.equal(dbAsset.status, 'Borrowed');
        assert.equal(activeLoans, 1);
      } else {
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.success, true);
        assert.equal(loanRes.status, 400);
        assert.equal(loanRes.body.success, false);

        const [dbMember, dbAsset, totalLoans] = await Promise.all([
          Member.findById(member._id),
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id, member: member._id }),
        ]);
        assert.equal(dbMember.isActive, false);
        assert.equal(dbAsset.status, 'Available');
        assert.equal(totalLoans, 0);
      }
    });

    it('serializes concurrent asset Maintenance status update and loan issuance', async () => {
      const { asset, member } = await createRaceFixtures('MAINT');
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const [updateRes, loanRes] = await Promise.all([
        request(`/api/assets/${asset._id.toString()}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'Maintenance' }),
        }),
        request('/api/loans', {
          method: 'POST',
          body: JSON.stringify({
            assetId: asset._id.toString(),
            memberId: member._id.toString(),
            dueDate: futureDate,
          }),
        }),
      ]);

      if (loanRes.status === 201) {
        createdLoanIds.push(loanRes.body.data._id);
        assert.equal(loanRes.body.success, true);
        assert.equal(updateRes.status, 409);
        assert.equal(updateRes.body.success, false);

        const [dbAsset, activeLoans] = await Promise.all([
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id, status: 'ACTIVE' }),
        ]);
        assert.equal(dbAsset.status, 'Borrowed');
        assert.equal(activeLoans, 1);
      } else {
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.body.success, true);
        assert.equal(loanRes.status, 409);
        assert.equal(loanRes.body.success, false);

        const [dbAsset, totalLoans] = await Promise.all([
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id }),
        ]);
        assert.equal(dbAsset.status, 'Maintenance');
        assert.equal(totalLoans, 0);
      }
    });

    it('serializes concurrent asset deletion and loan issuance', async () => {
      const { asset, member } = await createRaceFixtures('DEL');
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const [deleteRes, loanRes] = await Promise.all([
        request(`/api/assets/${asset._id.toString()}`, { method: 'DELETE' }),
        request('/api/loans', {
          method: 'POST',
          body: JSON.stringify({
            assetId: asset._id.toString(),
            memberId: member._id.toString(),
            dueDate: futureDate,
          }),
        }),
      ]);

      if (loanRes.status === 201) {
        createdLoanIds.push(loanRes.body.data._id);
        assert.equal(loanRes.body.success, true);
        assert.equal(deleteRes.status, 409);
        assert.equal(deleteRes.body.success, false);

        const [dbAsset, activeLoans] = await Promise.all([
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id, status: 'ACTIVE' }),
        ]);
        assert.ok(dbAsset);
        assert.equal(dbAsset.status, 'Borrowed');
        assert.equal(activeLoans, 1);
      } else {
        assert.equal(deleteRes.status, 200);
        assert.equal(deleteRes.body.success, true);
        assert.equal(loanRes.status, 404);
        assert.equal(loanRes.body.success, false);

        const [dbAsset, totalLoans] = await Promise.all([
          Asset.findById(asset._id),
          Loan.countDocuments({ asset: asset._id }),
        ]);
        assert.equal(dbAsset, null);
        assert.equal(totalLoans, 0);
      }
    });

    it('enforces deterministic sequential ordering after loan issuance and after asset/member state changes', async () => {
      const { asset, member } = await createRaceFixtures('SEQ');
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const issued = await request('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          assetId: asset._id.toString(),
          memberId: member._id.toString(),
          dueDate: futureDate,
        }),
      });
      assert.equal(issued.status, 201);
      createdLoanIds.push(issued.body.data._id);

      const deactAfterLoan = await request(`/api/members/${member._id.toString()}/deactivate`, {
        method: 'PATCH',
      });
      assert.equal(deactAfterLoan.status, 409);

      const maintAfterLoan = await request(`/api/assets/${asset._id.toString()}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Maintenance' }),
      });
      assert.equal(maintAfterLoan.status, 409);

      const deleteAfterLoan = await request(`/api/assets/${asset._id.toString()}`, {
        method: 'DELETE',
      });
      assert.equal(deleteAfterLoan.status, 409);

      // Reverse order: delete an available asset first, then attempt to issue a loan
      const { asset: deletedAsset, member: activeM } = await createRaceFixtures('SEQ-DEL');
      const delRes = await request(`/api/assets/${deletedAsset._id.toString()}`, {
        method: 'DELETE',
      });
      assert.equal(delRes.status, 200);

      const issueAfterDelete = await request('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          assetId: deletedAsset._id.toString(),
          memberId: activeM._id.toString(),
          dueDate: futureDate,
        }),
      });
      assert.equal(issueAfterDelete.status, 404);
      assert.equal(await Loan.countDocuments({ asset: deletedAsset._id }), 0);
    });
  });
});
