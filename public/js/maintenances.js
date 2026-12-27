(() => {
    const { apiBaseUrl, requestJson, escapeHtml: esc, dateLabel, openDialog } = window.Admin;
    const request = (path = '', options = {}) => requestJson(`${apiBaseUrl}/maintenances${path}`, options);
    const list = document.getElementById('maintenanceList');
    const feedback = document.getElementById('maintenanceFeedback');
    const labels = { awaiting: 'Aguardando contato', reminder_sent: 'Lembrete enviado', rescheduled: 'Já reagendou', completed: 'Retorno realizado', cancelled: 'Cancelada' };
    const filterLabels = { priority: 'Precisam de contato', overdue: 'Atrasadas', today: 'Vencem hoje', upcoming: 'Próximos 3 dias', later: 'Mais adiante', reminder_sent: 'Lembretes enviados', rescheduled: 'Já reagendaram', all: 'Todas' };
    const initial = new URLSearchParams(window.location.search).get('fila');
    let filter = Object.hasOwn(filterLabels, initial) ? initial : 'priority';
    let records = [];
    let page = 0;
    let loading = false;
    const pageSize = 20;
    const pending = new Set();
    const badge = record => `<span class="status-badge maintenance-status maintenance-status-${esc(record.status)}">${esc(labels[record.status] || labels.awaiting)}</span>`;
    const canContact = record => ['awaiting', 'reminder_sent'].includes(record.status);
    const dateTime = value => value ? new Date(String(value).replace(' ', 'T')).toLocaleString('pt-BR') : 'Ainda não enviado';
    function urgency(record) {
        if (record.status !== 'awaiting') return labels[record.status] || '';
        if (record.days_until < 0) return `Atrasada há ${Math.abs(record.days_until)} dia(s)`;
        if (!record.days_until) return 'Manutenção hoje';
        return `Manutenção em ${record.days_until} dia(s)`;
    }
    function whatsappUrl(record) {
        const digits = String(record.phone || '').replace(/\D/g, '');
        const phone = digits.length <= 11 ? `55${digits}` : digits;
        if (!/^55\d{10,11}$/.test(phone)) return '#';
        const message = `Oi, ${record.client_name}! 💕 Sua manutenção de ${record.service_name} está prevista para ${dateLabel(record.maintenance_date)}, após ${record.maintenance_days} dias do atendimento. Deseja agendar seu horário?`;
        return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    }
    function contactButtons(record) {
        if (!canContact(record)) return '';
        return `<a class="maintenance-contact-link" href="${esc(whatsappUrl(record))}" target="_blank" rel="noopener noreferrer" data-maintenance-whatsapp="${record.id}"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Abrir WhatsApp</a>
            ${record.status === 'awaiting' ? `<button class="maintenance-confirm" type="button" data-maintenance-confirm="${record.id}" ${pending.has(String(record.id)) ? 'disabled' : ''}>Confirmar envio</button>` : ''}`;
    }
    function render() {
        const search = document.getElementById('maintenanceSearch').value.trim().toLocaleLowerCase('pt-BR');
        const filtered = records.filter(record => (filter === 'all' || (filter === 'priority' ? ['overdue', 'today', 'upcoming'].includes(record.queue) : record.queue === filter))
            && `${record.client_name} ${record.service_name} ${record.phone}`.toLocaleLowerCase('pt-BR').includes(search));
        const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
        page = Math.min(page, pages - 1);
        list.replaceChildren();
        filtered.slice(page * pageSize, (page + 1) * pageSize).forEach(record => {
            const card = document.createElement('article');
            card.className = `appointment-card maintenance-card maintenance-list-card maintenance-queue-card maintenance-queue-${record.queue}`;
            card.innerHTML = `<header class="appointment-card-header">
                <div class="appointment-card-client"><span class="appointment-card-avatar" aria-hidden="true">${esc(String(record.client_name || '?').trim().charAt(0).toUpperCase())}</span>
                    <div><h3>${esc(record.client_name)}</h3><p>${esc(record.service_name)}</p><p class="maintenance-due">${esc(dateLabel(record.maintenance_date))} · ${esc(urgency(record))}</p></div></div>
                <div class="appointment-card-status">${badge(record)}</div>
                <button class="appointment-card-mobile-eye" type="button" data-maintenance-details="${record.id}" aria-label="${esc(`Ver manutenção de ${record.client_name}`)}"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>
                </header>${canContact(record) ? `<div class="maintenance-queue-actions">${contactButtons(record)}</div>` : ''}`;
            list.append(card);
        });
        const empty = document.getElementById('maintenanceEmptyState');
        empty.hidden = filtered.length > 0;
        empty.textContent = search ? 'Nenhuma manutenção encontrada nesta busca.' : filter === 'priority' ? 'Tudo em dia! Nenhuma cliente precisa de contato nesta fila.' : 'Nenhuma manutenção nesta fila.';
        document.getElementById('maintenancePage').textContent = `${filterLabels[filter]} · ${filtered.length} registro(s) · Página ${page + 1} de ${pages}`;
        document.getElementById('maintenancePrevious').disabled = page === 0;
        document.getElementById('maintenanceNext').disabled = page + 1 >= pages;
        document.querySelectorAll('[data-maintenance-filter]').forEach(button => {
            const active = button.dataset.maintenanceFilter === filter;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', String(active));
        });
    }
    async function load() {
        if (loading) return;
        loading = true;
        document.getElementById('maintenancePanel').setAttribute('aria-busy', 'true');
        try {
            const data = await request('?queue=1');
            if (!data || Array.isArray(data) || !data.counts || !Array.isArray(data.records)) {
                throw new Error('A API ainda não retornou o formato da nova fila. Reinicie o servidor Node.js e recarregue esta página.');
            }
            records = data.records;
            for (const [id, key] of [['maintenanceOverdue', 'overdue'], ['maintenanceToday', 'today'], ['maintenanceUpcoming', 'upcoming'], ['maintenanceSent', 'reminder_sent']]) document.getElementById(id).textContent = data.counts[key];
            document.getElementById('maintenanceQueueNotice').textContent = `${dateLabel(data.today)} · ${data.counts.priority} manutenção(ões) precisam de contato. Atualização automática a cada minuto enquanto esta tela estiver aberta.`;
            feedback.textContent = '';
            render();
        } catch (error) {
            feedback.textContent = `Não foi possível atualizar a fila: ${error.message}`;
            document.getElementById('maintenanceQueueNotice').textContent = 'Fila indisponível ou desatualizada. Tente atualizar novamente.';
        } finally {
            loading = false;
            document.getElementById('maintenancePanel').setAttribute('aria-busy', 'false');
        }
    }
    async function confirmReminder(id, button) {
        if (pending.has(String(id))) return;
        if (!window.confirm('Você já enviou a mensagem no WhatsApp? Confirme somente depois de enviar.')) return;
        pending.add(String(id)); button.disabled = true;
        try {
            await request(`?id=${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ action: 'reminder_sent' }) });
            document.querySelectorAll(`[data-maintenance-confirm="${id}"]`).forEach(item => item.remove());
            const badgeContainer = document.getElementById('maintenanceDetailStatus');
            if (badgeContainer) badgeContainer.innerHTML = badge({ status: 'reminder_sent' });
            const message = document.getElementById('maintenanceReminderFeedback');
            if (message) message.textContent = 'Envio confirmado. O registro foi retirado da fila de contato.';
            await load();
        } catch (error) { feedback.textContent = error.message; button.disabled = false; }
        finally { pending.delete(String(id)); }
    }
    async function details(id) {
        try {
            const record = await request(`?id=${encodeURIComponent(id)}`);
            const row = (label, value) => `<div class="booking-detail-info-row"><div><p class="booking-detail-label">${label}</p><strong>${esc(value)}</strong></div></div>`;
            openDialog(`<article class="booking-detail-modal maintenance-detail-modal">
                <header class="booking-detail-header"><div><p class="booking-detail-eyebrow">Studio Marcelly Freitas</p><h2>Detalhes da manutenção</h2><p class="booking-detail-service">${esc(record.service_name)}</p></div></header>
                <section class="booking-detail-card"><p class="booking-detail-label">Cliente</p><strong>${esc(record.client_name)}</strong><div class="booking-detail-contact"><p>${esc(record.phone)}</p><p>${esc(record.email || 'E-mail não informado')}</p></div></section>
                <section class="booking-detail-card"><p class="booking-detail-section-title">Informações da manutenção</p><div class="booking-detail-info-list">${row('Último atendimento', dateLabel(record.last_appointment_date))}${row('Data prevista', dateLabel(record.maintenance_date))}${row('Prazo do serviço', `${record.maintenance_days} dias`)}${row('Último lembrete confirmado', dateTime(record.reminder_sent_at))}</div></section>
                <section class="booking-detail-card"><p class="booking-detail-label">Status</p><div id="maintenanceDetailStatus">${badge(record)}</div></section>
                ${canContact(record) ? `<section class="booking-detail-card"><form class="maintenance-date-form" id="maintenanceDateForm"><label for="maintenanceDateInput">Alterar data prevista</label><div><input id="maintenanceDateInput" type="date" value="${record.maintenance_date}" required><button class="maintenance-date-save" type="submit">Salvar data</button></div></form><p id="maintenanceDateFeedback" role="status"></p></section>
                <div class="maintenance-reminder-action">${contactButtons(record)}<p id="maintenanceReminderFeedback" role="status">Abrir o WhatsApp não confirma o envio. Confirme após mandar a mensagem.</p></div>` : ''}
                </article>`, 'appointment-details');
            document.getElementById('maintenanceDateForm')?.addEventListener('submit', async event => {
                event.preventDefault();
                const button = event.currentTarget.querySelector('button'); button.disabled = true;
                try {
                    await request(`?id=${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ maintenance_date: document.getElementById('maintenanceDateInput').value }) });
                    await load(); await details(id);
                    document.getElementById('maintenanceDateFeedback').textContent = 'Data prevista atualizada.';
                } catch (error) { document.getElementById('maintenanceDateFeedback').textContent = error.message; }
                finally { button.disabled = false; }
            });
        } catch (error) { feedback.textContent = error.message; }
    }
    function handleAction(event) {
        const detail = event.target.closest('[data-maintenance-details]');
        if (detail) details(detail.dataset.maintenanceDetails);
        const confirm = event.target.closest('[data-maintenance-confirm]');
        if (confirm) confirmReminder(confirm.dataset.maintenanceConfirm, confirm);
        const whatsapp = event.target.closest('[data-maintenance-whatsapp]');
        if (whatsapp?.getAttribute('href') === '#') {
            event.preventDefault();
            feedback.textContent = 'Telefone inválido. Corrija o cadastro da cliente antes de abrir o WhatsApp.';
            window.alert(feedback.textContent);
        }
    }
    list.addEventListener('click', handleAction);
    document.getElementById('appointmentDialogContent').addEventListener('click', handleAction);
    document.querySelectorAll('[data-maintenance-filter]').forEach(button => button.addEventListener('click', () => { filter = button.dataset.maintenanceFilter; page = 0; render(); }));
    document.getElementById('maintenanceSearch').addEventListener('input', () => { page = 0; render(); });
    document.getElementById('maintenancePrevious').addEventListener('click', () => { page -= 1; render(); });
    document.getElementById('maintenanceNext').addEventListener('click', () => { page += 1; render(); });
    document.getElementById('maintenanceRefresh').addEventListener('click', load);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
    window.addEventListener('focus', load);
    setInterval(() => { if (!document.hidden) load(); }, 60000);
    load();
})();
