(() => {
    const nav = document.querySelector('.mobile-bottom-nav');
    if (!nav) return;
    const mobile = window.matchMedia('(max-width: 768px)');
    const links = Array.from(nav.querySelectorAll('a[data-mobile-section]'));
    const sections = links.map(link => ({
        link,
        id: link.dataset.mobileSection,
        target: document.getElementById(link.dataset.mobileSection),
    }));
    let pinned = null;
    let frame = 0;
    let navigationUntil = 0;

    function select(section) {
        sections.forEach(item => {
            const active = mobile.matches && item === section;
            item.link.classList.toggle('is-active', active);
            if (active) item.link.setAttribute('aria-current', 'location');
            else item.link.removeAttribute('aria-current');
        });
    }

    function visible(section) {
        if (!section?.target) return false;
        const rect = section.target.getBoundingClientRect();
        const top = document.getElementById('siteHeader')?.getBoundingClientRect().bottom || 0;
        return rect.bottom > top && rect.top < nav.getBoundingClientRect().top;
    }

    function updateFromScroll() {
        frame = 0;
        if (!mobile.matches) { select(null); return; }
        // Keep a clicked destination selected while it is still in view,
        // even when the service selector and calendar share the viewport.
        if (pinned && (visible(pinned) || performance.now() < navigationUntil)) return;
        pinned = null;
        const headerBottom = document.getElementById('siteHeader')?.getBoundingClientRect().bottom || 0;
        const guide = headerBottom + 80;
        const candidates = sections.filter(item => visible(item));
        const current = candidates.filter(item => item.target.getBoundingClientRect().top <= guide)
            .sort((a, b) => b.target.getBoundingClientRect().top - a.target.getBoundingClientRect().top)[0];
        select(current || candidates.sort((a, b) => a.target.getBoundingClientRect().top - b.target.getBoundingClientRect().top)[0] || null);
    }

    function fromHash() {
        const aliases = { '#bookingForm': 'calendarCard', '#agendamento': 'calendarCard' };
        const id = aliases[window.location.hash] || window.location.hash.slice(1);
        const section = sections.find(item => item.id === id && item.target);
        pinned = section || null;
        navigationUntil = performance.now() + 1200;
        select(section || null);
        if (!section) updateFromScroll();
    }

    links.forEach(link => link.addEventListener('click', () => {
        if (!mobile.matches) return;
        const section = sections.find(item => item.link === link && item.target);
        if (!section) return; // The anchor navigates to the home page normally.
        pinned = section;
        navigationUntil = performance.now() + 1200;
        select(section);
    }));
    window.addEventListener('scroll', () => {
        if (!frame) frame = requestAnimationFrame(updateFromScroll);
    }, { passive: true });
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('pageshow', fromHash);
    mobile.addEventListener('change', fromHash);
    window.addEventListener('resize', () => {
        if (!frame) frame = requestAnimationFrame(updateFromScroll);
    });
    fromHash();
})();
