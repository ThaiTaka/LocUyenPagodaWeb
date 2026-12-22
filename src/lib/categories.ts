export const CATEGORY_IDS = [
  'thong-bao',
  'tin-tuc',
  'giang-phap',
  'khoa-tu',
  'tu-thien',
  'kinh',
  'ram-le',
  'thong-tin',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** Categories with a generic listing at /<category>. */
export const LISTED_CATEGORIES = [
  'thong-bao',
  'tin-tuc',
  'giang-phap',
  'khoa-tu',
  'tu-thien',
] as const;

export const CATEGORIES: Record<CategoryId, { label: string; description: string }> = {
  'thong-bao': { label: 'Thông báo', description: 'Thông báo từ nhà chùa.' },
  'tin-tuc': { label: 'Tin tức', description: 'Tin sinh hoạt Phật sự.' },
  'giang-phap': { label: 'Giảng pháp', description: 'Pháp thoại và video.' },
  'khoa-tu': { label: 'Khóa tu', description: 'Các khóa tu và đăng ký tham dự.' },
  'tu-thien': { label: 'Từ thiện', description: 'Hoạt động từ thiện.' },
  kinh: { label: 'Kinh', description: 'Kinh và kệ tụng.' },
  'ram-le': { label: 'Rằm lễ', description: 'Các ngày lễ theo âm lịch.' },
  'thong-tin': { label: 'Thông tin', description: 'Giới thiệu chùa.' },
};

export const COURSE_STATUS = {
  open: 'Đang mở đăng ký',
  closed: 'Chưa mở đăng ký',
  ended: 'Đã kết thúc',
} as const;

export const POST_STATUS = {
  draft: 'Nháp',
  pending: 'Chờ duyệt',
  published: 'Đã duyệt',
  rejected: 'Trả lại',
  hidden: 'Đã ẩn',
} as const;

export const postHref = (post: { category: string; slug: string }) => {
  if (post.category === 'thong-tin') return '/thong-tin';
  if (post.category === 'ram-le') return '/ram-le';
  return `/${post.category}/${post.slug}`;
};
