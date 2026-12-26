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

let server;
let baseUrl;
let request;
const createdAssetIds = [];
const createdMemberIds = [];
const createdLoanIds = [];
const createdUserIds = [];
const runId = Date.now();

describe('Asset & Member Management APIs', () => {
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
      displayName: 'AssetMember Test Admin',
      email: `am.admin.${runId}@example.com`,
      password: 'TestAdminPass#2026',
      role: 'admin',
      createdUserIds,
    });
    request = authClient.request;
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

  describe('Assets API (/api/assets)', () => {
    let assetId;
    let borrowedAssetId;

    it('POST /api/assets creates an asset', async () => {
      const { status, body } = await request('/api/assets', {
        method: 'POST',
        body: JSON.stringify({
          name: 'MacBook Pro 14',
          assetTag: `TEST-LAP-${runId}-1`,
          category: 'Laptop',
          serialNumber: 'SN-TEST-001',
          condition: 'Good',
          status: 'Available',
        }),
      });

      assert.equal(status, 201);
      assert.equal(body.success, true);
      assert.equal(body.data.name, 'MacBook Pro 14');
      assert.equal(body.data.assetTag, `TEST-LAP-${runId}-1`);
      assert.ok(body.data.createdAt);
      assert.ok(body.data.updatedAt);

      assetId = body.data._id;
      createdAssetIds.push(assetId);
    });

    it('POST /api/assets rejects missing required fields', async () => {
      const { status, body } = await request('/api/assets', {
        method: 'POST',
        body: JSON.stringify({ name: 'Incomplete Asset' }),
      });

      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    it('POST /api/assets rejects duplicate assetTag', async () => {
      const { status, body } = await request('/api/assets', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Duplicate Laptop',
          assetTag: `TEST-LAP-${runId}-1`,
          category: 'Laptop',
        }),
      });

      assert.equal(status, 409);
      assert.equal(body.success, false);
    });

    it('GET /api/assets returns all assets including the created one', async () => {
      const { status, body } = await request('/api/assets');

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.ok(Array.isArray(body.data));
      assert.ok(body.data.some((item) => item._id === assetId));
    });

    it('GET /api/assets/:id returns a single asset', async () => {
      const { status, body } = await request(`/api/assets/${assetId}`);

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.data._id, assetId);
    });

    it('GET /api/assets/:id rejects invalid MongoDB ID and missing resource', async () => {
      const invalid = await request('/api/assets/not-a-valid-id');
      assert.equal(invalid.status, 400);

      const missingId = new mongoose.Types.ObjectId().toString();
      const missing = await request(`/api/assets/${missingId}`);
      assert.equal(missing.status, 404);
    });

    it('PUT /api/assets/:id updates an asset and blocks invalid manual Borrowed status', async () => {
      const updated = await request(`/api/assets/${assetId}`, {
        method: 'PUT',
        body: JSON.stringify({ condition: 'Fair', status: 'Maintenance' }),
      });

      assert.equal(updated.status, 200);
      assert.equal(updated.body.data.condition, 'Fair');
      assert.equal(updated.body.data.status, 'Maintenance');

      const manualBorrow = await request(`/api/assets/${assetId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Borrowed' }),
      });
      assert.equal(manualBorrow.status, 400);
    });

    it('blocks status changes and deletion for an asset with Borrowed status', async () => {
      const borrowedAsset = await Asset.create({
        name: 'Borrowed Projector',
        assetTag: `TEST-PRJ-${runId}-2`,
        category: 'Projector',
        status: 'Borrowed',
      });
      borrowedAssetId = borrowedAsset._id.toString();
      createdAssetIds.push(borrowedAssetId);

      const statusConflict = await request(`/api/assets/${borrowedAssetId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Available' }),
      });
      assert.equal(statusConflict.status, 409);

      const deleteConflict = await request(`/api/assets/${borrowedAssetId}`, {
        method: 'DELETE',
      });
      assert.equal(deleteConflict.status, 409);
    });

    it('DELETE /api/assets/:id deletes an available asset', async () => {
      const deleted = await request(`/api/assets/${assetId}`, {
        method: 'DELETE',
      });
      assert.equal(deleted.status, 200);
      assert.equal(deleted.body.success, true);

      const afterDelete = await request(`/api/assets/${assetId}`);
      assert.equal(afterDelete.status, 404);
    });
  });

  describe('Members API (/api/members)', () => {
    let memberId;

    it('POST /api/members creates a member', async () => {
      const { status, body } = await request('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Aarav Sharma',
          email: `aarav.${runId}@example.com`,
          employeeId: `EMP-${runId}-1`,
          department: 'Engineering',
        }),
      });

      assert.equal(status, 201);
      assert.equal(body.success, true);
      assert.equal(body.data.isActive, true);
      assert.equal(body.data.department, 'Engineering');
      assert.ok(body.data.createdAt);

      memberId = body.data._id;
      createdMemberIds.push(memberId);
    });

    it('POST /api/members rejects invalid email and missing required fields', async () => {
      const badEmail = await request('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Bad Email',
          email: 'not-an-email',
          employeeId: `EMP-${runId}-BAD`,
          department: 'IT',
        }),
      });
      assert.equal(badEmail.status, 400);

      const missing = await request('/api/members', {
        method: 'POST',
        body: JSON.stringify({ name: 'Incomplete' }),
      });
      assert.equal(missing.status, 400);
    });

    it('POST /api/members rejects duplicate email and duplicate employeeId', async () => {
      const dupEmail = await request('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Another User',
          email: `aarav.${runId}@example.com`,
          employeeId: `EMP-${runId}-99`,
          department: 'HR',
        }),
      });
      assert.equal(dupEmail.status, 409);

      const dupEmpId = await request('/api/members', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Another User',
          email: `unique.${runId}@example.com`,
          employeeId: `EMP-${runId}-1`,
          department: 'HR',
        }),
      });
      assert.equal(dupEmpId.status, 409);
    });

    it('GET /api/members and GET /api/members/:id retrieve members and handle invalid/missing IDs', async () => {
      const list = await request('/api/members');
      assert.equal(list.status, 200);
      assert.ok(list.body.data.some((m) => m._id === memberId));

      const single = await request(`/api/members/${memberId}`);
      assert.equal(single.status, 200);
      assert.equal(single.body.data._id, memberId);

      const invalid = await request('/api/members/bad-id');
      assert.equal(invalid.status, 400);

      const missingId = new mongoose.Types.ObjectId().toString();
      const missing = await request(`/api/members/${missingId}`);
      assert.equal(missing.status, 404);
    });

    it('PUT /api/members/:id updates member details', async () => {
      const { status, body } = await request(`/api/members/${memberId}`, {
        method: 'PUT',
        body: JSON.stringify({ department: 'Platform Engineering' }),
      });

      assert.equal(status, 200);
      assert.equal(body.data.department, 'Platform Engineering');
    });

    it('PATCH /api/members/:id/deactivate deactivates a member', async () => {
      const { status, body } = await request(`/api/members/${memberId}/deactivate`, {
        method: 'PATCH',
      });

      assert.equal(status, 200);
      assert.equal(body.success, true);
      assert.equal(body.data.isActive, false);
    });
  });

  describe('Business Rule Safeguards (Loan History & Active Loan Guards)', () => {
    it('rejects deleting an asset with an ACTIVE loan and allows deleting one with no loans', async () => {
      const cleanAsset = await Asset.create({
        name: 'Clean Deletable Asset',
        assetTag: `SG-CLEAN-${runId}`,
        category: 'Accessory',
        status: 'Available',
      });
      createdAssetIds.push(cleanAsset._id);

      const deleteClean = await request(`/api/assets/${cleanAsset._id.toString()}`, {
        method: 'DELETE',
      });
      assert.equal(deleteClean.status, 200);

      const activeAsset = await Asset.create({
        name: 'Active Loan Asset',
        assetTag: `SG-ACT-${runId}`,
        category: 'Laptop',
        status: 'Borrowed',
      });
      const borrower = await Member.create({
        name: 'Safeguard Borrower',
        email: `sg.borrower.${runId}@example.com`,
        employeeId: `SG-EMP-${runId}-1`,
        department: 'Engineering',
        isActive: true,
      });
      const activeLoan = await Loan.create({
        asset: activeAsset._id,
        member: borrower._id,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'ACTIVE',
      });
      createdAssetIds.push(activeAsset._id);
      createdMemberIds.push(borrower._id);
      createdLoanIds.push(activeLoan._id);

      const deleteActive = await request(`/api/assets/${activeAsset._id.toString()}`, {
        method: 'DELETE',
      });
      assert.equal(deleteActive.status, 409);
      assert.equal(deleteActive.body.success, false);
    });

    it('rejects deleting an asset with a RETURNED loan history', async () => {
      const returnedAsset = await Asset.create({
        name: 'Returned History Asset',
        assetTag: `SG-RET-${runId}`,
        category: 'Monitor',
        status: 'Available',
      });
      const pastBorrower = await Member.create({
        name: 'Past Borrower',
        email: `sg.past.${runId}@example.com`,
        employeeId: `SG-EMP-${runId}-2`,
        department: 'Design',
        isActive: true,
      });
      const returnedLoan = await Loan.create({
        asset: returnedAsset._id,
        member: pastBorrower._id,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        returnDate: new Date(),
        status: 'RETURNED',
      });
      createdAssetIds.push(returnedAsset._id);
      createdMemberIds.push(pastBorrower._id);
      createdLoanIds.push(returnedLoan._id);

      const deleteReturned = await request(`/api/assets/${returnedAsset._id.toString()}`, {
        method: 'DELETE',
      });
      assert.equal(deleteReturned.status, 409);
      assert.equal(deleteReturned.body.success, false);
    });

    it('rejects deactivating or updating isActive=false for a member with an ACTIVE loan, and allows deactivating with only RETURNED loans', async () => {
      const activeMember = await Member.create({
        name: 'Active Holder',
        email: `sg.holder.${runId}@example.com`,
        employeeId: `SG-EMP-${runId}-3`,
        department: 'Product',
        isActive: true,
      });
      const heldAsset = await Asset.create({
        name: 'Held Tablet',
        assetTag: `SG-TAB-${runId}`,
        category: 'Tablet',
        status: 'Borrowed',
      });
      const activeLoan = await Loan.create({
        asset: heldAsset._id,
        member: activeMember._id,
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: 'ACTIVE',
      });
      createdMemberIds.push(activeMember._id);
      createdAssetIds.push(heldAsset._id);
      createdLoanIds.push(activeLoan._id);

      const deactivateRes = await request(
        `/api/members/${activeMember._id.toString()}/deactivate`,
        { method: 'PATCH' }
      );
      assert.equal(deactivateRes.status, 409);
      assert.equal(deactivateRes.body.success, false);

      const updateRes = await request(`/api/members/${activeMember._id.toString()}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: false }),
      });
      assert.equal(updateRes.status, 409);
      assert.equal(updateRes.body.success, false);

      // Member with only RETURNED loans can be deactivated
      const returnedOnlyMember = await Member.create({
        name: 'Returned Only Member',
        email: `sg.retonly.${runId}@example.com`,
        employeeId: `SG-EMP-${runId}-4`,
        department: 'Operations',
        isActive: true,
      });
      const prevAsset = await Asset.create({
        name: 'Previously Borrowed Headset',
        assetTag: `SG-HS-${runId}`,
        category: 'Audio',
        status: 'Available',
      });
      const returnedLoan = await Loan.create({
        asset: prevAsset._id,
        member: returnedOnlyMember._id,
        dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        returnDate: new Date(),
        status: 'RETURNED',
      });
      createdMemberIds.push(returnedOnlyMember._id);
      createdAssetIds.push(prevAsset._id);
      createdLoanIds.push(returnedLoan._id);

      const deactivateReturnedOnly = await request(
        `/api/members/${returnedOnlyMember._id.toString()}/deactivate`,
        { method: 'PATCH' }
      );
      assert.equal(deactivateReturnedOnly.status, 200);
      assert.equal(deactivateReturnedOnly.body.data.isActive, false);
    });
  });
});
