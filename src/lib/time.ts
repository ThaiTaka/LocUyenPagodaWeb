export const TIME_ZONE = 'Asia/Ho_Chi_Minh';

const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });
const dateTimeFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
});

/** YYYY-MM-DD in Vietnam. */
export const todayInVietnam = (now = new Date()) => dateFormat.format(now);
export const formatDateTime = (ms: number) => dateTimeFormat.format(new Date(ms));
export const formatDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
