import { BUILTIN_STICKERS, STICKER_CATEGORIES } from '../stickerData.js';
import { JEV_TEMPLATES, getJevBalancedDecorations } from '../jevTemplates.js';

export { BUILTIN_STICKERS, STICKER_CATEGORIES, getJevBalancedDecorations };

export const TEMPLATE_STYLE_PRESETS = [
  {
    id: 'strip_3',
    name: 'แนวตั้ง 3 ช่อง (มาตรฐาน)',
    shots: 3,
    defaultCaptureCount: 5,
    vW: 800,
    vH: 2400,
    slotRadius: 4,
    slots: [
      { id: 0, x: 12, y: 7.5, w: 76, h: 23 },
      { id: 1, x: 12, y: 34.5, w: 76, h: 23 },
      { id: 2, x: 12, y: 61.5, w: 76, h: 23 },
    ],
  },
  {
    id: 'strip_4',
    name: 'แนวตั้ง 4 ช่อง (Haru 4-Cut)',
    shots: 4,
    defaultCaptureCount: 6,
    vW: 800,
    vH: 2400,
    slotRadius: 4,
    slots: [
      { id: 0, x: 12, y: 5.5, w: 76, h: 19.1 },
      { id: 1, x: 12, y: 27.8, w: 76, h: 19.1 },
      { id: 2, x: 12, y: 50.1, w: 76, h: 19.1 },
      { id: 3, x: 12, y: 72.4, w: 76, h: 19.1 },
    ],
  },
  {
    id: 'strip_4_tight',
    name: 'สตริป 4 ช่องชิด (6×2)',
    shots: 4,
    defaultCaptureCount: 6,
    vW: 800,
    vH: 2400,
    slotRadius: 0,
    slots: [
      { id: 0, x: 5, y: 4.2, w: 90, h: 21.6 },
      { id: 1, x: 5, y: 26.2, w: 90, h: 21.6 },
      { id: 2, x: 5, y: 48.2, w: 90, h: 21.6 },
      { id: 3, x: 5, y: 70.2, w: 90, h: 21.6 },
    ],
  },
  {
    id: 'grid_4',
    name: 'กริด 2×2 (4 รูป)',
    shots: 4,
    defaultCaptureCount: 6,
    vW: 1600,
    vH: 1600,
    slots: [
      { id: 0, x: 6, y: 8, w: 41.5, h: 38 },
      { id: 1, x: 52.5, y: 8, w: 41.5, h: 38 },
      { id: 2, x: 6, y: 50, w: 41.5, h: 38 },
      { id: 3, x: 52.5, y: 50, w: 41.5, h: 38 },
    ],
  },
  {
    id: 'portrait_1',
    name: 'เดี่ยว 1 ช่อง (โพลารอยด์)',
    shots: 1,
    defaultCaptureCount: 3,
    vW: 1200,
    vH: 1600,
    slots: [{ id: 0, x: 8, y: 8, w: 84, h: 74 }],
  },
];

export const DEFAULT_TEMPLATES = [
  {
    id: 'vintage_strip',
    name: 'สตริปคลาสสิก (3 รูป)',
    badge: '3 ช่อง · ถ่าย 5 ใบ',
    description: 'แนวตั้ง 3 ช่องพื้นขาวเรียบ ถ่ายเผื่อเลือก 5 ใบ คัด 3 ใบ แล้วเลือกธีม/สีกรอบในหน้าตกแต่ง',
    shots: 3,
    captureCount: 5,
    vW: 800,
    vH: 2400,
    slotRadius: 4,
    slots: [
      { id: 0, x: 12, y: 7.5, w: 76, h: 23 },
      { id: 1, x: 12, y: 34.5, w: 76, h: 23 },
      { id: 2, x: 12, y: 61.5, w: 76, h: 23 },
    ],
    frameId: 'white',
    brandText: 'STUDIO BOOTH',
    decorations: [],
    enabled: true,
  },
  {
    id: 'cowboy_strip',
    name: 'โฟร์คัทแนวตั้ง (4 รูป)',
    badge: '4 ช่อง · ถ่าย 6 ใบ',
    description: 'แนวตั้ง 4 ช่องพื้นขาวเรียบ ถ่ายเผื่อเลือก 6 ใบ คัด 4 ใบ แล้วเลือกธีม/สีกรอบในหน้าตกแต่ง',
    shots: 4,
    captureCount: 6,
    vW: 800,
    vH: 2400,
    slotRadius: 4,
    slots: [
      { id: 0, x: 12, y: 5.5, w: 76, h: 19.1 },
      { id: 1, x: 12, y: 27.8, w: 76, h: 19.1 },
      { id: 2, x: 12, y: 50.1, w: 76, h: 19.1 },
      { id: 3, x: 12, y: 72.4, w: 76, h: 19.1 },
    ],
    frameId: 'white',
    brandText: 'STUDIO BOOTH',
    decorations: [],
    enabled: true,
  },
  {
    id: 'wanted_noir',
    name: 'สตริป 4 ช่องชิด (6×2)',
    badge: '4 ช่อง · ถ่าย 6 ใบ',
    description: 'สตริป 4 รูปเรียงชิดกัน ขอบบางสไตล์ 6×2 พื้นขาวเรียบ ถ่ายเผื่อเลือก 6 ใบ คัด 4 ใบ',
    shots: 4,
    captureCount: 6,
    vW: 800,
    vH: 2400,
    slotRadius: 0,
    slots: [
      { id: 0, x: 5, y: 4.2, w: 90, h: 21.6 },
      { id: 1, x: 5, y: 26.2, w: 90, h: 21.6 },
      { id: 2, x: 5, y: 48.2, w: 90, h: 21.6 },
      { id: 3, x: 5, y: 70.2, w: 90, h: 21.6 },
    ],
    frameId: 'white',
    brandText: 'STUDIO BOOTH',
    decorations: [],
    enabled: true,
  },
];

export const DEFAULT_FRAMES = [
  {
    id: 'white',
    name: 'ขาวคลาสสิก',
    type: 'color',
    bg: '#ffffff',
    text: '#111827',
    accent: '#52525b',
  },
  ...JEV_TEMPLATES.map((t) => t.frame),
  {
    id: 'cream_linen',
    name: 'ครีมอบอุ่นมินิมอล',
    type: 'color',
    bg: '#faf6ee',
    text: '#292524',
    accent: '#b45309',
  },
  {
    id: 'black',
    name: 'ดำหรูสตูดิโอ',
    type: 'color',
    bg: '#141417',
    text: '#fef08a',
    accent: '#fbbf24',
  },
  {
    id: 'rose_pastel',
    name: 'ชมพูพาสเทล',
    type: 'gradient',
    design: 'rodeo_pink',
    baseColor: '#fdf2f8',
    accent: '#db2777',
    text: '#831843',
    bg: 'linear-gradient(180deg, #fdf2f8 0%, #fbcfe8 100%)',
  },
  {
    id: 'checkered',
    name: 'ลายตารางหมากรุก',
    type: 'pattern',
    bg: 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 36px 36px',
    baseColor: '#ffffff',
    patternColor: '#cbd5e1',
    text: '#111827',
    accent: '#475569',
  },
];

export const FILTERS = [
  { id: 'none', name: 'สีธรรมชาติ', css: '', swatch: 'bg-gradient-to-br from-rose-200 to-amber-100' },
  { id: 'soft', name: 'ละมุนเกาหลี', css: 'brightness(108%) contrast(94%) saturate(92%)', swatch: 'bg-gradient-to-br from-pink-100 to-sky-100' },
  { id: 'warm', name: 'ฟิล์มอบอุ่น', css: 'sepia(24%) saturate(130%) contrast(104%)', swatch: 'bg-gradient-to-br from-amber-300 to-orange-200' },
  { id: 'sepia', name: 'วินเทจคาวบอย', css: 'sepia(75%) contrast(110%) brightness(95%)', swatch: 'bg-gradient-to-br from-amber-700 to-yellow-600' },
  { id: 'cool', name: 'คลีนสว่าง', css: 'saturate(112%) brightness(106%) contrast(103%)', swatch: 'bg-gradient-to-br from-cyan-200 to-blue-200' },
  { id: 'grayscale', name: 'ขาวดำคลาสสิก', css: 'grayscale(100%) contrast(122%)', swatch: 'bg-gradient-to-br from-zinc-300 to-zinc-700' },
];

export const DEFAULT_STICKERS = ['★', '♥', '✨', '🤠', '🎀', '🌸', '🔥', '😎', '👑', '🎉'];

export const LANDING_THEME_PRESETS = {
  noir: {
    title: 'Saloon Photo Studio',
    subtitle: 'เลือกเทมเพลตที่ชอบ ถ่ายเผื่อเลือกแล้วคัดช็อตที่ดีที่สุด พร้อมรับรูปและคลิป Timelapse ผ่าน QR Code ทันที',
    buttonText: 'เริ่มถ่ายรูปเลย',
    brandText: 'WILD WEST STUDIO',
    shareTitle: 'รูปภาพของคุณพร้อมแล้ว!',
    shareSubtitle: 'สแกน QR Code เพื่อดาวน์โหลดทั้งรูปภาพความละเอียดสูงและคลิป Timelapse ลงมือถือ',
    accentColor: '#f59e0b',
    bgColor1: '#09090b',
    bgColor2: '#1a1208',
    theme: 'noir',
  },
  haru: {
    title: 'Studio Snap Booth',
    subtitle: 'ตู้ถ่ายรูปสไตล์เกาหลี คัดช็อตสวย แต่งสติกเกอร์ได้อิสระ และสแกน QR Code รับไฟล์ครบทั้งภาพและวิดีโอ',
    buttonText: 'เริ่มถ่ายรูป',
    brandText: 'STUDIO BOOTH',
    shareTitle: 'บันทึกภาพและวิดีโอของคุณได้เลย!',
    shareSubtitle: 'สแกน QR Code ด้านล่างเพื่อโหลดรูป HD และคลิป Timelapse',
    accentColor: '#38bdf8',
    bgColor1: '#09090b',
    bgColor2: '#0f172a',
    theme: 'haru',
  },
  rose: {
    title: 'Sweet Memories Booth',
    subtitle: 'เก็บทุกโมเมนต์สุดพิเศษ เลือกรูปที่ชอบที่สุด ตกแต่งสติกเกอร์ และแชร์ผ่าน QR Code ได้ทันที',
    buttonText: 'แตะเพื่อเริ่มถ่ายรูป',
    brandText: 'MEMORIES STUDIO',
    shareTitle: 'ภาพของคุณพร้อมดาวน์โหลดแล้ว!',
    shareSubtitle: 'สแกน QR Code เพื่อเซฟทั้งรูปสตริปและคลิปเบื้องหลัง Timelapse',
    accentColor: '#f472b6',
    bgColor1: '#09090b',
    bgColor2: '#230b1a',
    theme: 'rose',
  },
};

export const DEFAULT_LANDING_CONFIG = {
  ...LANDING_THEME_PRESETS.noir,
  fontFamily: 'Kanit',
  defaultTimer: 5,
  defaultTemplateId: 'vintage_strip',
  showStars: true,
  bgImage: '',
};

export const DEFAULT_PHOTO_CONFIG = {
  borderRadius: 4,
  padding: 5,
  spacing: 5,
  borderWidth: 0,
  borderColor: '#ffffff',
  showDate: true,
  timelapseSpeed: 2,
};

export const DEFAULT_CLOUD_CONFIG = {
  cloudName: 'rrhsmhqn',
  uploadPreset: 'RT_Photobooth',
};

export const DEFAULT_SYNC_CONFIG = {
  firebaseDbUrl: 'https://my-photobooth-d60b9-default-rtdb.asia-southeast1.firebasedatabase.app',
};
