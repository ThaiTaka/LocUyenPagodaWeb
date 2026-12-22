/** Dhammapada verses, Vietnamese translation by Most Ven. Thích Minh Châu. */
export const VERSES = [
  {
    no: 1,
    lines: [
      'Ý dẫn đầu các pháp,',
      'Ý làm chủ, ý tạo;',
      'Nếu với ý ô nhiễm,',
      'Nói lên hay hành động,',
      'Khổ não bước theo sau,',
      'Như xe, chân vật kéo.',
    ],
  },
  {
    no: 5,
    lines: [
      'Với hận diệt hận thù,',
      'Đời này không có được.',
      'Không hận diệt hận thù,',
      'Là định luật ngàn thu.',
    ],
  },
  {
    no: 103,
    lines: [
      'Dầu tại bãi chiến trường,',
      'Thắng ngàn ngàn quân địch,',
      'Tự thắng mình tốt hơn,',
      'Thật chiến thắng tối thượng.',
    ],
  },
  {
    no: 183,
    lines: [
      'Không làm mọi điều ác,',
      'Thành tựu các hạnh lành,',
      'Tâm ý giữ trong sạch,',
      'Chính lời chư Phật dạy.',
    ],
  },
  {
    no: 204,
    lines: [
      'Không bệnh, lợi tối thắng,',
      'Biết đủ, tiền tối thắng,',
      'Thành tín đối với nhau,',
      'Là bà con tối thắng,',
      'Niết Bàn, lạc tối thắng.',
    ],
  },
  {
    no: 223,
    lines: [
      'Lấy không giận thắng giận,',
      'Lấy thiện thắng không thiện,',
      'Lấy thí thắng xan tham,',
      'Lấy chân thắng hư ngụy.',
    ],
  },
] as const;

/** One verse per calendar day (YYYY-MM-DD), the same for every visitor. */
export const verseOfDay = (isoDate: string) =>
  VERSES[Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000) % VERSES.length]!;

export const FOUR_TRUTHS = [
  { name: 'Khổ đế', text: 'Nhận diện khổ đau đang có mặt trong đời sống.' },
  { name: 'Tập đế', text: 'Thấy rõ nguyên nhân của khổ: tham ái và chấp thủ.' },
  { name: 'Diệt đế', text: 'Khổ có thể chấm dứt; đó là sự an lạc của Niết Bàn.' },
  { name: 'Đạo đế', text: 'Con đường đưa đến chấm dứt khổ: Bát Chánh Đạo.' },
] as const;

export const NOBLE_PATH = [
  { name: 'Chánh kiến', text: 'Thấy đúng: hiểu nhân quả và Bốn Sự Thật.' },
  { name: 'Chánh tư duy', text: 'Nghĩ đúng: hướng tâm về buông xả, không sân, không hại.' },
  { name: 'Chánh ngữ', text: 'Nói đúng: lời chân thật, hòa nhã và có ích.' },
  { name: 'Chánh nghiệp', text: 'Làm đúng: không sát sanh, trộm cắp, tà hạnh.' },
  { name: 'Chánh mạng', text: 'Sống đúng: nuôi thân bằng nghề lương thiện.' },
  { name: 'Chánh tinh tấn', text: 'Siêng đúng: dứt điều ác, làm lớn điều lành.' },
  { name: 'Chánh niệm', text: 'Nhớ đúng: tỉnh giác nơi thân, thọ, tâm, pháp.' },
  { name: 'Chánh định', text: 'Định đúng: tâm chuyên nhất, lắng trong.' },
] as const;
