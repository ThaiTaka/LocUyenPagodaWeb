import type { CategoryId } from './content/schemas';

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
  { href: '/ram-le', label: 'Rằm lễ' },
  { href: '/dien-dan', label: 'Diễn đàn' },
  { href: '/lien-he', label: 'Liên hệ' },
] as const;

export const CATEGORIES: Record<CategoryId, { label: string; description: string }> = {
  'thong-bao': { label: 'Thông báo', description: 'Thông báo từ nhà chùa.' },
  'tin-tuc': { label: 'Tin tức', description: 'Tin sinh hoạt Phật sự.' },
  'giang-phap': { label: 'Giảng pháp', description: 'Pháp thoại và video.' },
  'khoa-tu': { label: 'Khóa tu', description: 'Các khóa tu và đăng ký tham dự.' },
  'tu-thien': { label: 'Từ thiện', description: 'Hoạt động từ thiện.' },
};

export const formatDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
