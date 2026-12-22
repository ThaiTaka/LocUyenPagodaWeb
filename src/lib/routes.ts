export const MAIN_NAV = [
  { href: '/thong-tin', label: 'Thông tin', hint: 'Giới thiệu chùa' },
  { href: '/tin-tuc', label: 'Tin tức', hint: 'Sinh hoạt tại chùa' },
  { href: '/giang-phap', label: 'Giảng pháp', hint: 'Pháp thoại, video' },
  { href: '/khoa-tu', label: 'Khóa tu', hint: 'Lịch và đăng ký' },
  { href: '/tu-thien', label: 'Từ thiện', hint: 'Chung tay sẻ chia' },
  { href: '/quan-chay', label: 'Quán chay', hint: 'Uyển Lạc Viên' },
] as const;

export const FOOTER_NAV = [
  { href: '/thong-bao', label: 'Thông báo' },
  { href: '/kinh', label: 'Kinh' },
  { href: '/tinh-tam', label: 'Tịnh tâm' },
  { href: '/ram-le', label: 'Rằm lễ' },
  { href: '/dien-dan', label: 'Diễn đàn' },
  { href: '/lien-he', label: 'Liên hệ' },
] as const;

export { CATEGORIES } from './categories';
export { formatDate } from './time';
