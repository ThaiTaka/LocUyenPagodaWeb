// Scroll reveal, hero parallax and particle pausing. No animation library.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const reveals = document.querySelectorAll<HTMLElement>('.reveal');
if (reduced || !('IntersectionObserver' in window)) {
  reveals.forEach((el) => el.classList.add('is-visible'));
} else {
  const observer = new IntersectionObserver((entries) => {
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach((entry, index) => {
        const el = entry.target as HTMLElement;
        el.style.setProperty('--delay', `${index * 80}ms`);
        el.classList.add('is-visible');
        observer.unobserve(el);
      });
  });
  reveals.forEach((el) => observer.observe(el));
}

const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero && !reduced) {
  const layer = hero.querySelector<HTMLElement>('[data-parallax]');
  let heroVisible = true;
  let frame = 0;

  const pause = () => hero.classList.toggle('particles-paused', document.hidden || !heroVisible);
  new IntersectionObserver(([entry]) => {
    heroVisible = entry!.isIntersecting;
    pause();
  }).observe(hero);
  document.addEventListener('visibilitychange', pause);

  addEventListener(
    'scroll',
    () => {
      if (frame || !layer || !heroVisible || innerWidth < 768) return;
      frame = requestAnimationFrame(() => {
        layer.style.transform = `translateY(${Math.min(scrollY * 0.12, 40)}px)`;
        frame = 0;
      });
    },
    { passive: true },
  );
}
