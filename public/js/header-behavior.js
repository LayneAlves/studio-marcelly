const sharedHeader = document.getElementById('siteHeader');
const sharedNavToggles = document.querySelectorAll('#navToggle, #headerNavToggle');
const sharedNavMenu = document.getElementById('navMenu');
const sharedNavClose = document.getElementById('navMenuClose');
const sharedNavBackdrop = document.getElementById('navMenuBackdrop');
const sharedAccountLink = document.getElementById('accountHeaderLink');
const sharedAccountName = document.getElementById('accountHeaderName');
const sharedMobileAccountLink = document.getElementById('mobileMenuAccountLink');
const sharedMobileAccountLabel = document.getElementById('mobileMenuAccountLabel');
const sharedMobileAccountName = document.getElementById('mobileMenuAccountName');

function updateSharedAccountLink() {
    const name = sharedHeader?.dataset.accountName;
    const icon = sharedAccountLink?.querySelector('i');

    if (sharedAccountLink) {
        sharedAccountLink.setAttribute('aria-label', name ? `Olá, ${name}` : 'Minha Conta');
        sharedAccountLink.title = name ? `Olá, ${name}` : 'Minha Conta';
    }
    if (sharedAccountName) {
        sharedAccountName.textContent = name ? `Olá, ${name}` : '';
        sharedAccountName.hidden = !name;
    }
    if (icon) icon.hidden = Boolean(name);

    if (sharedMobileAccountLink) {
        sharedMobileAccountLink.setAttribute('aria-label', name ? `Olá, ${name}` : 'Minha conta');
    }
    if (sharedMobileAccountLabel) sharedMobileAccountLabel.textContent = name ? 'Minha conta' : 'Acesse sua conta';
    if (sharedMobileAccountName) sharedMobileAccountName.textContent = name || 'Entre ou crie sua conta';
}

function setSharedNavState(isOpen) {
    if (!sharedNavMenu) return;
    sharedNavToggles.forEach((toggle) => {
        toggle.classList.toggle('open', isOpen);
        toggle.setAttribute('aria-expanded', String(isOpen));
        toggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
    });
    sharedNavMenu.classList.toggle('open', isOpen);
    sharedNavBackdrop?.classList.toggle('is-visible', isOpen);
    document.body.classList.toggle('mobile-menu-open', isOpen);
}

if (sharedNavMenu) {
    sharedNavToggles.forEach((toggle) => {
        toggle.addEventListener('click', () => setSharedNavState(!sharedNavMenu.classList.contains('open')));
    });
    window.matchMedia('(max-width: 1100px)').addEventListener('change', () => setSharedNavState(false));
    sharedNavClose?.addEventListener('click', () => setSharedNavState(false));
    sharedNavBackdrop?.addEventListener('click', () => setSharedNavState(false));
    sharedNavMenu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setSharedNavState(false)));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setSharedNavState(false);
    });
}

if (sharedHeader) {
    const updateHeaderState = () => sharedHeader.classList.toggle('scrolled', window.scrollY > 40);
    updateHeaderState();
    window.addEventListener('scroll', updateHeaderState, { passive: true });
}

function handleSharedAccountClick(event) {
        if (sharedHeader?.dataset.accountName) return;

        event.preventDefault();
        setSharedNavState(false);

        if (typeof window.openBookingAuthDialogForAccount === 'function' && window.openBookingAuthDialogForAccount()) return;

        window.location.href = '/index.html?auth=account';
}

sharedAccountLink?.addEventListener('click', handleSharedAccountClick);
sharedMobileAccountLink?.addEventListener('click', handleSharedAccountClick);

updateSharedAccountLink();
window.addEventListener('pageshow', updateSharedAccountLink);
