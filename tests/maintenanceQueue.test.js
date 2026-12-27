const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { studioToday, buildMaintenanceQueue } = require('../lib/maintenanceQueue');

const record = (id, maintenance_date, status = 'awaiting') => ({ id, maintenance_date, status });

test('uses the São Paulo date before and after local midnight', () => {
    assert.equal(studioToday(new Date('2026-12-27T02:59:59Z')), '2026-12-26');
    assert.equal(studioToday(new Date('2026-12-27T03:00:00Z')), '2026-12-27');
});

test('separates overdue, today, next three days and later across a year boundary', () => {
    const queue = buildMaintenanceQueue([
        record(1, '2026-12-25'), record(2, '2026-12-30'), record(3, '2027-01-01'),
        record(4, '2027-01-02'), record(5, '2027-01-03'),
    ], '2026-12-30');
    assert.deepEqual(queue.records.map(item => item.queue), ['overdue', 'today', 'upcoming', 'upcoming', 'later']);
    assert.equal(queue.counts.priority, 4);
    assert.deepEqual(queue.records.map(item => item.days_until), [-5, 0, 2, 3, 4]);
});

test('sent, rescheduled, completed and cancelled never enter the contact queue', () => {
    const queue = buildMaintenanceQueue(['reminder_sent', 'rescheduled', 'completed', 'cancelled'].map((status, i) => record(i, '2026-12-01', status)), '2026-12-26');
    assert.equal(queue.counts.priority, 0);
    for (const key of ['reminder_sent', 'rescheduled', 'completed', 'cancelled']) assert.equal(queue.counts[key], 1);
});

test('sorts oldest pending records first without mutating the input', () => {
    const records = [record(1, '2026-12-28'), record(2, '2026-12-20'), record(3, '2026-12-22'), record(4, '2026-12-26')];
    const queue = buildMaintenanceQueue(records, '2026-12-26');
    assert.deepEqual(queue.records.map(item => item.id), [2, 3, 4, 1]);
    assert.deepEqual(records.map(item => item.id), [1, 2, 3, 4]);
    assert.equal(records[0].queue, undefined);
});

test('daily recalculation promotes upcoming to today and overdue', () => {
    const records = [record(1, '2026-12-27')];
    assert.equal(buildMaintenanceQueue(records, '2026-12-26').records[0].queue, 'upcoming');
    assert.equal(buildMaintenanceQueue(records, '2026-12-27').records[0].queue, 'today');
    assert.equal(buildMaintenanceQueue(records, '2026-12-28').records[0].queue, 'overdue');
});

test('empty queue has zero counts', () => {
    const queue = buildMaintenanceQueue([], '2026-12-26');
    assert.equal(queue.counts.all, 0);
    assert.equal(queue.counts.priority, 0);
    assert.deepEqual(queue.records, []);
});

// Exercise the existing completion hook without starting the HTTP server or touching a database.
const server = fs.readFileSync(require.resolve('../server.js'), 'utf8');
const hook = server.slice(server.indexOf('async function createMaintenanceRecord('), server.indexOf('const maintenanceSelect'));
const context = {};
vm.createContext(context);
vm.runInContext(`${hook}\nthis.createMaintenanceRecord = createMaintenanceRecord;`, context);

test('completion hook uses the service interval and the actual appointment date', async () => {
    const calls = [];
    const connection = { execute: async (...args) => {
        calls.push(args);
        return calls.length === 1 ? [[{ maintenance_days: 15 }]] : [{ insertId: 1 }];
    } };
    await context.createMaintenanceRecord(connection, { id: 10, client_id: 4, service_id: 2, service_name: 'Volume', date: '2026-12-26' });
    assert.equal(calls.length, 2);
    assert.deepEqual(Array.from(calls[1][1]), [4, 10, 2, 'Volume', 15, '2026-12-26', '2026-12-26', 15]);
    assert.match(calls[1][0], /DATE_ADD\(\?, INTERVAL \? DAY\)/);
    assert.match(calls[1][0], /ON DUPLICATE KEY/);
});

test('completion hook does not create maintenance without a client or a valid interval', async () => {
    let calls = 0;
    const connection = { execute: async () => { calls += 1; return [[{ maintenance_days: null }]]; } };
    await context.createMaintenanceRecord(connection, { client_id: null });
    assert.equal(calls, 0);
    await context.createMaintenanceRecord(connection, { client_id: 4, service_id: 2 });
    assert.equal(calls, 1);
});
