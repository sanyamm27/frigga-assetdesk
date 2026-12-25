const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('../src/app');
const connectDB = require('../src/config/db');
const Asset = require('../src/models/Asset');
const Member = require('../src/models/Member');
const Loan = require('../src/models/Loan');
const {
  parseDueDateIST,
  isDueDateInPast,
  isLoanOverdue,
  getTodayISTString,
} = require('../src/utils/dateUtils');

describe('IST Date Handling & Overdue Calculation', () => {
  it('normalizes date-only YYYY-MM-DD to 23:59:59.999 IST (+05:30)', () => {
    const due = parseDueDateIST('2026-12-26');
    assert.ok(due instanceof Date);
    assert.equal(due.toISOString(), '2026-12-26T18:29:59.999Z');
  });

  it('preserves explicit ISO timestamps accurately', () => {
    const iso = '2026-12-26T14:30:00.000+05:30';
    const due = parseDueDateIST(iso);
    assert.ok(due instanceof Date);
    assert.equal(due.toISOString(), '2026-12-26T09:00:00.000Z');
  });

  it('rejects invalid calendar dates and past dates using controlled IST time', () => {
    assert.equal(parseDueDateIST('2026-02-30'), null);
    assert.equal(parseDueDateIST('invalid-date'), null);

    const nowIST = new Date('2026-12-26T10:00:00.000+05:30');
    const todayDue = parseDueDateIST('2026-12-26');
    const yesterdayDue = parseDueDateIST('2026-12-25');
    const tomorrowDue = parseDueDateIST('2026-12-27');

    assert.equal(isDueDateInPast(todayDue, nowIST), false);
    assert.equal(isDueDateInPast(tomorrowDue, nowIST), false);
    assert.equal(isDueDateInPast(yesterdayDue, nowIST), true);
  });

  it('is NOT overdue during due date or at 23:59:59.999 IST boundary, and becomes overdue at 00:00:00.000 IST next day', () => {
    const due = parseDueDateIST('2026-12-26');
    const activeLoan = { status: 'ACTIVE', dueDate: due };

    assert.equal(isLoanOverdue(activeLoan, new Date('2026-12-26T10:00:00.000+05:30')), false);
    assert.equal(isLoanOverdue(activeLoan, new Date('2026-12-26T23:59:00.000+05:30')), false);
    assert.equal(isLoanOverdue(activeLoan, new Date('2026-12-26T23:59:59.999+05:30')), false);
    assert.equal(isLoanOverdue(activeLoan, new Date('2026-12-27T00:00:00.000+05:30')), true);
  });

  it('never classifies RETURNED loans as overdue', () => {
    const due = parseDueDateIST('2026-12-26');
    const returnedLoan = { status: 'RETURNED', dueDate: due };

    assert.equal(isLoanOverdue(returnedLoan, new Date('2026-12-27T12:00:00.000+05:30')), false);
  });

  it('matches frontend formatters.js overdue logic across all boundaries', async () => {
    const formattersUrl = pathToFileURL(
      path.resolve(__dirname, '../../client/src/utils/formatters.js')
    ).href;
    const frontend = await import(formattersUrl);

    const due = parseDueDateIST('2026-12-26');
    const activeLoan = { status: 'ACTIVE', dueDate: due.toISOString() };
    const returnedLoan = { status: 'RETURNED', dueDate: due.toISOString() };

    const checkpoints = [
      new Date('2026-12-26T10:00:00.000+05:30'),
      new Date('2026-12-26T23:59:59.999+05:30'),
      new Date('2026-12-27T00:00:00.000+05:30'),
    ];

    for (const ts of checkpoints) {
      assert.equal(frontend.isLoanOverdue(activeLoan, ts), isLoanOverdue(activeLoan, ts));
      assert.equal(
        frontend.getLoanDisplayStatus(activeLoan, ts),
        isLoanOverdue(activeLoan, ts) ? 'Overdue' : 'Active'
      );
      assert.equal(frontend.getLoanDisplayStatus(returnedLoan, ts), 'Returned');
    }
  });

  describe('API integration for today YYYY-MM-DD dueDate', () => {
    let server;
    let baseUrl;
    let assetId;
    let memberId;
    let loanId;
    const runId = Date.now();

    before(async () => {
      await connectDB();
      await Asset.init();
      await Member.init();
      await Loan.init();

      server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, resolve));
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;

      const asset = await Asset.create({
        name: 'IST Test Laptop',
        assetTag: `IST-LAP-${runId}`,
        category: 'Laptop',
        status: 'Available',
      });
      const member = await Member.create({
        name: 'IST Test Member',
        email: `ist.${runId}@example.com`,
        employeeId: `IST-EMP-${runId}`,
        department: 'Engineering',
        isActive: true,
      });

      assetId = asset._id.toString();
      memberId = member._id.toString();
    });

    after(async () => {
      if (loanId) await Loan.deleteOne({ _id: loanId });
      if (assetId) await Asset.deleteOne({ _id: assetId });
      if (memberId) await Member.deleteOne({ _id: memberId });
      if (server) await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect();
    });

    it('POST /api/loans accepts today YYYY-MM-DD in IST and marks isOverdue=false', async () => {
      const todayIST = getTodayISTString();
      const response = await fetch(`${baseUrl}/api/loans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId, memberId, dueDate: todayIST }),
      });
      const body = await response.json();

      assert.equal(response.status, 201);
      assert.equal(body.success, true);
      assert.equal(body.data.status, 'ACTIVE');
      assert.equal(body.data.isOverdue, false);
      loanId = body.data._id;
    });
  });
});
