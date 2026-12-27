const DAY_MS = 86400000;

function studioToday(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const get = type => parts.find(part => part.type === type).value;
    return `${get('year')}-${get('month')}-${get('day')}`;
}

function buildMaintenanceQueue(records, today = studioToday()) {
    const todayTime = Date.parse(`${today}T00:00:00Z`);
    const counts = { priority: 0, overdue: 0, today: 0, upcoming: 0, later: 0, reminder_sent: 0, rescheduled: 0, completed: 0, cancelled: 0, all: records.length };
    const enriched = records.map(record => {
        const daysUntil = Math.round((Date.parse(`${record.maintenance_date}T00:00:00Z`) - todayTime) / DAY_MS);
        let queue = record.status;
        if (record.status === 'awaiting') {
            queue = daysUntil < 0 ? 'overdue' : daysUntil === 0 ? 'today' : daysUntil <= 3 ? 'upcoming' : 'later';
        }
        if (Object.hasOwn(counts, queue)) counts[queue] += 1;
        if (['overdue', 'today', 'upcoming'].includes(queue)) counts.priority += 1;
        return { ...record, days_until: daysUntil, queue };
    });
    const order = { overdue: 0, today: 1, upcoming: 2, later: 3, reminder_sent: 4, rescheduled: 5, completed: 6, cancelled: 7 };
    enriched.sort((a, b) => (order[a.queue] ?? 8) - (order[b.queue] ?? 8)
        || a.maintenance_date.localeCompare(b.maintenance_date) || Number(a.id) - Number(b.id));
    return { today, reminder_lead_days: 3, counts, records: enriched };
}

module.exports = { studioToday, buildMaintenanceQueue };
