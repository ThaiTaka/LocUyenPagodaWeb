// Header behaviour: mobile menu, search dialog, account menu, password visibility.
const menuButton = document.querySelector<HTMLButtonElement>('[data-menu-button]');
menuButton?.addEventListener('click', () => {
  const open = document.getElementById('main-nav')!.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});

const dialog = document.querySelector<HTMLDialogElement>('[data-search-dialog]');
document.querySelector('[data-search-open]')?.addEventListener('click', (event) => {
  if (!dialog?.showModal) return;
  event.preventDefault();
  dialog.showModal();
  dialog.querySelector('input')?.focus();
});
// A click on the dimmed backdrop closes it.
dialog?.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

const account = document.querySelector<HTMLDetailsElement>('[data-account]');
if (account) {
  addEventListener('click', (event) => {
    if (!account.contains(event.target as Node)) account.open = false;
  });
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') account.open = false;
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-reveal-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = button.parentElement!.querySelector('input')!;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
  });
});

const header = document.querySelector<HTMLElement>('[data-header]');
const onScroll = () => header?.toggleAttribute('data-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
