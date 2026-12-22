// Keeps only the next N events on a statically built page, using Vietnam's date.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

document.querySelectorAll<HTMLElement>('[data-upcoming]').forEach((list) => {
  const limit = Number(list.dataset.upcoming);
  let shown = 0;
  list.querySelectorAll<HTMLElement>('[data-date]').forEach((item) => {
    item.hidden = item.dataset.date! < today || shown >= limit;
    if (!item.hidden) shown++;
  });
});
