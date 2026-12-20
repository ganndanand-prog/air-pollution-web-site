export type AirMode = 'clean' | 'smog';
export type UxGroupId = 'general' | 'child' | 'elderly' | 'pregnant' | 'respiratory';
export type ProductId = 'mask' | 'purifier' | 'humidifier';
export type MobileTab = 'today' | 'map' | 'traffic' | 'advice' | 'products';
export type DesktopView = 'dashboard' | MobileTab;

export interface StationData {
  id: string;
  uid?: number;
  name: string;
  district: string;
  aqi: number;
  level: string;
  pm25: number;
  pm10: number;
  temp: number | null;
  wind: number | null;
  feelsLike?: number | null;
  humidity?: number | null;
  weatherStation?: string | null;
  weatherTime?: string | null;
  mode: AirMode;
  markerLeft: string;
  range: string;
  mapTop: string;
  mapLeft: string;
  lat: number;
  lng: number;
  time?: string | null;
}

export interface ReadingPoint {
  at: string;
  avgAqi: number;
  level: string;
  stationCount: number;
}

export interface AirApiResponse {
  stations: StationData[];
  avgAqi: number;
  level: string;
  cleanest3: StationData[];
  dirtiest3: StationData[];
  updatedAt: string;
  history: ReadingPoint[];
  source?: string;
  weatherUpdatedAt?: string | null;
  weatherObservationAt?: string | null;
  weatherStation?: string | null;
  weatherSource?: string | null;
}

export interface InsightResponse {
  key: string;
  text: string;
  level: string;
  station: string;
  stationName: string;
  aqi: number;
  avgAqi: number;
  mask: string;
  warnGroup: string;
  cached: boolean;
  createdAt: string;
}

export function findNearestStation(
  lat: number,
  lng: number,
  stations: StationData[]
): StationData | null {
  if (!stations.length) return null;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let bestStation: StationData | null = null;
  let minDist = Infinity;

  for (const s of stations) {
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) continue;
    const dLat = toRad(s.lat - lat);
    const dLng = toRad(s.lng - lng);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat)) *
        Math.cos(toRad(s.lat)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (c < minDist) {
      minDist = c;
      bestStation = s;
    }
  }
  return bestStation;
}

export function formatTimeHHMM(isoString?: string | null): string {
  if (!isoString) return '--:--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ulaanbaatar',
  });
}

export function formatTemperature(temp?: number | null): string {
  if (typeof temp !== 'number' || !Number.isFinite(temp)) return '--';
  const rounded = Math.round(temp * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}°C` : `${rounded.toFixed(1)}°C`;
}

export function formatWind(wind?: number | null): string {
  if (typeof wind !== 'number' || !Number.isFinite(wind)) return '--';
  const rounded = Math.round(wind * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export interface AdviceCardItem {
  icon: string;
  title: string;
  description: string;
  tintClass: string;
}

export interface AdviceGroupContent {
  items: [AdviceCardItem, AdviceCardItem, AdviceCardItem];
  fallback: string;
}

export interface ProductItem {
  id: ProductId;
  name: string;
  defaultTag: string;
  description: string;
  price: string;
  image: string;
  fallbackImage: string;
  filtration: string;
  usage: string;
  coverage: string;
}

export interface TrafficRoute {
  name: string;
  minutes: number;
  severityLabel: string;
  dotColorClass: string;
}

export const STATIONS: StationData[] = [
  {
    id: 'sukhbaatar',
    name: 'Сүхбаатар',
    district: 'Төв талбай',
    aqi: 42,
    level: 'Сайн',
    pm25: 10,
    pm10: 28,
    temp: null,
    wind: null,
    mode: 'clean',
    markerLeft: '8%',
    range: '0–50',
    mapTop: '46%',
    mapLeft: '50%',
    lat: 47.9188,
    lng: 106.9176,
  },
  {
    id: 'zaisan',
    name: 'Зайсан',
    district: 'Хан-Уул',
    aqi: 28,
    level: 'Сайн',
    pm25: 7,
    pm10: 19,
    temp: null,
    wind: null,
    mode: 'clean',
    markerLeft: '5%',
    range: '0–50',
    mapTop: '76%',
    mapLeft: '52%',
    lat: 47.8868,
    lng: 106.9163,
  },
  {
    id: 'ikhtenger',
    name: 'Их Тэнгэр',
    district: 'Баянзүрх',
    aqi: 31,
    level: 'Сайн',
    pm25: 8,
    pm10: 21,
    temp: null,
    wind: null,
    mode: 'clean',
    markerLeft: '6%',
    range: '0–50',
    mapTop: '78%',
    mapLeft: '74%',
    lat: 47.8895,
    lng: 106.9522,
  },
  {
    id: 'yarmag',
    name: 'Яармаг',
    district: 'Хан-Уул',
    aqi: 36,
    level: 'Сайн',
    pm25: 9,
    pm10: 24,
    temp: null,
    wind: null,
    mode: 'clean',
    markerLeft: '7%',
    range: '0–50',
    mapTop: '74%',
    mapLeft: '26%',
    lat: 47.8886,
    lng: 106.8425,
  },
  {
    id: 'bayanzurkh',
    name: 'Баянзүрх',
    district: 'Офицер',
    aqi: 76,
    level: 'Дунд',
    pm25: 24,
    pm10: 48,
    temp: null,
    wind: null,
    mode: 'clean',
    markerLeft: '25%',
    range: '51–100',
    mapTop: '48%',
    mapLeft: '78%',
    lat: 47.9165,
    lng: 106.9765,
  },
  {
    id: '100ail',
    name: '100 айл',
    district: 'Сүхбаатар',
    aqi: 118,
    level: 'Мэдрэмтгий',
    pm25: 44,
    pm10: 82,
    temp: null,
    wind: null,
    mode: 'smog',
    markerLeft: '42%',
    range: '101–150',
    mapTop: '24%',
    mapLeft: '52%',
    lat: 47.9348,
    lng: 106.9241,
  },
  {
    id: '1khoroolol',
    name: '1-р хороолол',
    district: 'Баянгол',
    aqi: 142,
    level: 'Мэдрэмтгий',
    pm25: 56,
    pm10: 96,
    temp: null,
    wind: null,
    mode: 'smog',
    markerLeft: '46%',
    range: '101–150',
    mapTop: '36%',
    mapLeft: '22%',
    lat: 47.9178,
    lng: 106.8371,
  },
  {
    id: 'bayankhoshuu',
    name: 'Баянхошуу',
    district: 'Сонгинохайрхан',
    aqi: 218,
    level: 'Маш муу',
    pm25: 168,
    pm10: 215,
    temp: null,
    wind: null,
    mode: 'smog',
    markerLeft: '75%',
    range: '201–300',
    mapTop: '16%',
    mapLeft: '18%',
    lat: 47.9585,
    lng: 106.8286,
  },
];

export const CLEANEST_STATIONS = [...STATIONS]
  .sort((a, b) => a.aqi - b.aqi)
  .slice(0, 3);

export const UX_GROUPS: { id: UxGroupId; label: string; shortLabel: string; productAllLabel?: string; icon: string }[] = [
  { id: 'general', label: 'Энгийн', shortLabel: 'Энгийн', productAllLabel: 'Бүгд', icon: 'person' },
  { id: 'child', label: 'Хүүхэд', shortLabel: 'Хүүхэд', icon: 'child_care' },
  { id: 'elderly', label: 'Ахмад настан', shortLabel: 'Ахмад', icon: 'elderly' },
  { id: 'pregnant', label: 'Жирэмсэн эх', shortLabel: 'Жирэмсэн', icon: 'pregnant_woman' },
  { id: 'respiratory', label: 'Амьсгалын өвчтэй', shortLabel: 'Амьсгал', icon: 'pulmonology' },
];

export const AQI_SCALE_LABELS = ['Сайн', 'Дунд', 'Эмзэг', 'Муу', 'Хүнд', 'Аюул'];

export function getAqiVisualTokens(aqi: number) {
  if (aqi <= 50) {
    return {
      bgClass: 'bg-aqi-good',
      borderClass: 'border-aqi-good',
      textClass: 'text-[#181C20]',
      pillText: 'Бага',
      hex: '#68A87A',
    };
  }
  if (aqi <= 100) {
    return {
      bgClass: 'bg-aqi-moderate',
      borderClass: 'border-aqi-moderate',
      textClass: 'text-[#181C20]',
      pillText: 'Дунд',
      hex: '#D9B44A',
    };
  }
  if (aqi <= 150) {
    return {
      bgClass: 'bg-aqi-sensitive',
      borderClass: 'border-aqi-sensitive',
      textClass: 'text-[#181C20]',
      pillText: 'Эмзэг',
      hex: '#D98A4E',
    };
  }
  if (aqi <= 200) {
    return {
      bgClass: 'bg-aqi-unhealthy',
      borderClass: 'border-aqi-unhealthy',
      textClass: 'text-[#181C20]',
      pillText: 'Муу',
      hex: '#CF7373',
    };
  }
  if (aqi <= 300) {
    return {
      bgClass: 'bg-aqi-very-unhealthy',
      borderClass: 'border-aqi-very-unhealthy',
      textClass: 'text-[#181C20]',
      pillText: 'Хүнд',
      hex: '#9E7EB5',
    };
  }
  return {
    bgClass: 'bg-aqi-hazardous',
    borderClass: 'border-aqi-hazardous',
    textClass: 'text-white',
    pillText: 'Аюул',
    hex: '#4B5563',
  };
}

export const ADVICE_CONTENT: Record<AirMode, Record<UxGroupId, AdviceGroupContent>> = {
  clean: {
    general: {
      items: [
        { icon: 'directions_walk', title: '1. Гадаа алхах', description: 'Өдрийн цагаар гадаа дасгал хийхэд аюулгүй.', tintClass: 'bg-aqi-good/20' },
        { icon: 'window', title: '2. Агааржуулалт хийх', description: 'Цонхыг 15 минут нээж агаар сэлгэнэ үү.', tintClass: 'bg-light-primary-container' },
        { icon: 'schedule', title: '3. Оройг анхаарах', description: '19:00 цагаас хойш дахин шалгана уу.', tintClass: 'bg-aqi-moderate/25' },
      ],
      fallback: 'Цонхоо хааж, агаар шүүгч ажиллуулна уу.',
    },
    child: {
      items: [
        { icon: 'child_care', title: '1. Гадаа тоглох', description: 'Хүүхдийг өдрийн цагаар 30–60 минут тоглуулаарай.', tintClass: 'bg-aqi-good/20' },
        { icon: 'window', title: '2. Өрөө сэлгэх', description: 'Унтлагын өрөөний цонхыг 15 минут нээнэ үү.', tintClass: 'bg-light-primary-container' },
        { icon: 'humidity_percentage', title: '3. Чийгшил хадгалах', description: 'Дотор чийгшлийг 45–55% түвшинд барина уу.', tintClass: 'bg-aqi-moderate/25' },
      ],
      fallback: 'Хүүхдийг дотор тоглуулж, шүүгч асаана уу.',
    },
    elderly: {
      items: [
        { icon: 'elderly', title: '1. Хөнгөн алхалт', description: 'Өглөө, өдөр тайван алхалт хийхэд тохиромжтой.', tintClass: 'bg-aqi-good/20' },
        { icon: 'water_drop', title: '2. Шингэн уух', description: 'Бүлээн ус тогтмол ууж амьсгалаа дэмжээрэй.', tintClass: 'bg-light-primary-container' },
        { icon: 'monitor_heart', title: '3. Биеэ хянах', description: 'Даралт болон зүрхний хэмнэлээ шалгана уу.', tintClass: 'bg-aqi-moderate/25' },
      ],
      fallback: 'Гэртээ амарч, цонхоо хаалттай байлгаарай.',
    },
    pregnant: {
      items: [
        { icon: 'pregnant_woman', title: '1. Тайван алхах', description: 'Цэвэр агаарт 20–30 минут алхахад тустай.', tintClass: 'bg-aqi-good/20' },
        { icon: 'air', title: '2. Агаар сэлгэлт', description: 'Зөвхөн цэвэр цагаар өрөөндөө агаар оруулна уу.', tintClass: 'bg-light-primary-container' },
        { icon: 'route', title: '3. Зам сонгох', description: 'Төв замаас хол, цэцэрлэгт хүрээлэнд алхаарай.', tintClass: 'bg-aqi-moderate/25' },
      ],
      fallback: 'Өрөөндөө агаар шүүгч, чийгшүүлэгч ажиллуулна уу.',
    },
    respiratory: {
      items: [
        { icon: 'pulmonology', title: '1. Бага ачаалал', description: 'Хэт их хүч шаардсан дасгал хөдөлгөөнөөс зайлсхий.', tintClass: 'bg-aqi-good/20' },
        { icon: 'masks', title: '2. Хүйтнээс хамгаалах', description: 'Хүйтэн агаарт амны хаалт зүүж явна уу.', tintClass: 'bg-light-primary-container' },
        { icon: 'medication', title: '3. Эм бэлдэх', description: 'Цацлага болон эмээ биедээ авч яваарай.', tintClass: 'bg-aqi-moderate/25' },
      ],
      fallback: 'Гадаа гаралгүй агаар шүүгчтэй өрөөнд байна уу.',
    },
  },
  smog: {
    general: {
      items: [
        { icon: 'masks', title: '1. N95 маск зүүх', description: 'Гадагш гарах бүрдээ N95 амны хаалт зүүнэ үү.', tintClass: 'bg-aqi-sensitive/20' },
        { icon: 'air_purifier', title: '2. Агаар шүүх', description: 'Гэртээ HEPA агаар шүүгч тасралтгүй асаана уу.', tintClass: 'bg-light-primary-container' },
        { icon: 'do_not_step', title: '3. Гадаа удахгүй', description: 'Оройн цагаар гадаа дасгал хөдөлгөөн бүү хий.', tintClass: 'bg-aqi-unhealthy/20' },
      ],
      fallback: 'Цонх, хаалгаа нягт хааж дотор байна уу.',
    },
    child: {
      items: [
        { icon: 'home', title: '1. Дотор байлгах', description: 'Хүүхдийг гадаа тоглуулахыг түр зогсооно уу.', tintClass: 'bg-aqi-sensitive/20' },
        { icon: 'masks', title: '2. Хүүхдийн маск', description: 'Сургууль, цэцэрлэгт заавал хүүхдийн N95 зүүлгээрэй.', tintClass: 'bg-light-primary-container' },
        { icon: 'air_purifier', title: '3. Өрөө цэвэрлэх', description: 'Хүүхдийн өрөөнд шүүгч, чийгшүүлэгч хамт ажиллуул.', tintClass: 'bg-aqi-unhealthy/20' },
      ],
      fallback: 'Бүлээн шингэн уулгаж, цонхыг огт нээхгүй.',
    },
    elderly: {
      items: [
        { icon: 'home', title: '1. Гадагш гарахгүй', description: 'Зайлшгүй шаардлагагүй бол гэртээ байна уу.', tintClass: 'bg-aqi-sensitive/20' },
        { icon: 'air_purifier', title: '2. HEPA шүүлтүүр', description: 'Амрах өрөөний агаарыг тогтмол шүүнэ үү.', tintClass: 'bg-light-primary-container' },
        { icon: 'medical_services', title: '3. Шинж тэмдэг хянах', description: 'Цээж давчдах, ханиалгах үед эмчид хандана уу.', tintClass: 'bg-aqi-unhealthy/20' },
      ],
      fallback: 'Зайлшгүй гарахдаа N95 маск заавал зүүнэ үү.',
    },
    pregnant: {
      items: [
        { icon: 'schedule', title: '1. Хугацаа хязгаарлах', description: 'Гадаа 15 минутаас илүү хугацаагаар бүү бай.', tintClass: 'bg-aqi-sensitive/20' },
        { icon: 'masks', title: '2. N95 хамгаалалт', description: 'Утаатай үед амны хаалтыг нягт тааруулж зүүгээрэй.', tintClass: 'bg-light-primary-container' },
        { icon: 'humidity_percentage', title: '3. Дотор орчин', description: 'Агаар шүүгч болон чийгшүүлэгчийг хамт ажиллуулна уу.', tintClass: 'bg-aqi-unhealthy/20' },
      ],
      fallback: 'Хүргэлт, онлайн үйлчилгээгээр ажлаа зохицуулна уу.',
    },
    respiratory: {
      items: [
        { icon: 'warning', title: '1. Хатуу хязгаарлалт', description: 'Гадаа гарахгүй байхыг эмч нар зөвлөж байна.', tintClass: 'bg-aqi-sensitive/20' },
        { icon: 'medication', title: '2. Эмчилгээгээ дагах', description: 'Эм болон ингалятороо ойр бэлэн байлгаарай.', tintClass: 'bg-light-primary-container' },
        { icon: 'air_purifier', title: '3. Дээд горим', description: 'HEPA агаар шүүгчийг хамгийн өндөр горимд ажиллуул.', tintClass: 'bg-aqi-unhealthy/20' },
      ],
      fallback: 'Амьсгал давчдах бол яаралтай тусламж дуудаарай.',
    },
  },
};

export const TODAY_SINGLE_ADVICE: Record<AirMode, string> = {
  clean: 'Агаар цэвэр байна. Гадаа алхах болон спортоор хичээллэхэд тохиромжтой.',
  smog: 'Агаарын бохирдол өндөр байна. Гадагш гарахдаа N95 маск зүүж, цонхоо хаана уу.',
};

export const MAP_GROUP_ADVICE: Record<AirMode, Record<UxGroupId, string>> = {
  clean: {
    general: 'Гадаа алхахад аюулгүй.',
    child: 'Хүүхдийг гадаа тоглуулахад тохиромжтой.',
    elderly: 'Өдрийн цагаар хөнгөн алхалт хийж болно.',
    pregnant: 'Тайван алхалт хийхэд аюулгүй.',
    respiratory: 'Амьсгал хэвийн ч хүйтэн үед маск зүүнэ үү.',
  },
  smog: {
    general: 'N95 амны хаалт зүүж гадагш гарна уу.',
    child: 'Хүүхдийг гадаа гаргахгүй байхыг зөвлөнө.',
    elderly: 'Ахмад настан гэртээ байж агаар шүүнэ үү.',
    pregnant: 'Гадаа 15 минутаас илүү бүү байгаарай.',
    respiratory: 'Гадаа гаралгүй эм, шүүгчээ бэлэн байлгана уу.',
  },
};

export const PRODUCTS: ProductItem[] = [
  {
    id: 'mask',
    name: 'N95 Амны хаалт',
    defaultTag: 'Гадаа',
    description: 'PM2.5 шүүлт 95% • 5 ширхэг',
    price: '18,000₮',
    image: '/src/assets/images/product_n95_mask_1796527043270.jpg',
    fallbackImage:
      'https://lh3.googleusercontent.com/aida/ALJJyrB-bMYZoRK19UPCdSNWEF4J6_zRliHl7POzDUR0PqJfYR9nqDmYwz2CzRcWuWEea9Vn3eRDp9QDUwG5rViQmpCVM4f-IML21SY27KaD3KumkujDkhGa6wxzm-HZoW7E7_oZt3ooeckU1EaBvH5v7YguOM5n1opa18QBHdV-mUWqwzAk_ThS8QFFXG1So6nbMgbw-ifEZdTdKfeeuZgAyXMFaow9Jh_aK-GVUqnnShQjA9SSwoW3fA',
    filtration: '95% PM2.5 болон нарийн ширхэгт тоосонцор шүүлт (5 давхар)',
    usage: 'Утаатай болон хүйтэн үед гадаа гарах бүрдээ хамрын хавчуургыг нягт тааруулж зүүнэ.',
    coverage: 'Хувь хүний хамгаалалт • 1 удаагийн эсвэл 8 цаг хүртэл',
  },
  {
    id: 'purifier',
    name: 'HEPA Агаар шүүгч',
    defaultTag: 'Гэрт',
    description: '45 м² хүртэлх өрөөнд',
    price: '490,000₮',
    image: '/src/assets/images/product_hepa_purifier_1796527045368.jpg',
    fallbackImage:
      'https://lh3.googleusercontent.com/aida/ALJJyrAE0W-V699x1e-HID7OvbXf6uVCX7dTWEiao4n80SrgDXqiaqMOycNb67Ll4xDSmh7pZ8shG_m9ikvSPYaKnoTR2ydDCHHS87lN_fPl9anIlsAau46aYNymwj0NbSmcNXy5q5S_9dJynLjHn8RMS0NiJumbD2jS8O9GkM3D1L2g473-JU8vM-jsDKqN8k6-6ZSNtpfh92SRBtZRtw2LemUAC8sFhy4ZOKQvdiqZOOVI30BaGImqICRgTC_n',
    filtration: 'True HEPA H13 + Идэвхжүүлсэн нүүрс шүүлтүүр (99.97%)',
    usage: 'Цонх хаалттай үед унтлагын болон зочны өрөөнд автомат эсвэл дунд горимоор тасралтгүй ажиллуулна.',
    coverage: '45 м² хүртэл • CADR 380 м³/цаг',
  },
  {
    id: 'humidifier',
    name: 'Агаар чийгшүүлэгч',
    defaultTag: 'Чийгшил',
    description: 'Хуурай агаарыг тэнцвэржүүлнэ',
    price: '165,000₮',
    image: '/src/assets/images/product_air_humidifier_1796527044641.jpg',
    fallbackImage:
      'https://lh3.googleusercontent.com/aida/ALJJyrBGHjZAny3NPrQHF9NU38yimS1VmA50MfEb8J3p5X2V9XBpNfdzCoM7EmMjU77v1Knz5x2xgl7BHhy4j2y7KPjpICnvUi7L0lpOl-LBoXd_-oBfkv8PO6ZEYmKejB9iDLr4g6vylxam-lk78UTkGLHvkHbJ-IhhcdbWCFiMqUBQtK2wXyRXqTXW9SwBq1hT7vdnnqNF4SCpQxv2U3aiTONJmsdEinW7qDOWy6f7sddIQqTedPGNwOihny-pjA',
    filtration: 'Хэт авианы нарийн ууршуулагч • Бактерийн эсрэг мөнгөн ионтой сав',
    usage: 'Өвлийн улиралд халаалтаас үүдсэн хуурай агаарыг 45–55% чийгшилтэй болгоно.',
    coverage: '30 м² хүртэл • 4.5 литр усны сав',
  },
];

export const PRODUCT_UX_NOTES: Record<AirMode, Record<UxGroupId, string>> = {
  clean: {
    general: 'Цэвэр үед өдөр тутмын хамгаалалт болон гэрийн чийгшилд анхаарна уу.',
    child: 'Хүүхдийн өрөөний чийгшлийг тэнцвэржүүлэхэд чийгшүүлэгч тохиромжтой.',
    elderly: 'Өвлийн хуурай агаарт амьсгалын замыг хамгаалах чийгшүүлэгч хэрэгтэй.',
    pregnant: 'Гэрийн агаарын чийгшил, цэвэр байдлыг тогтмол хадгалаарай.',
    respiratory: 'Хүйтэн агаарт гарахдаа амны хаалт болон гэрийн шүүгч ашиглаарай.',
  },
  smog: {
    general: 'Утаатай үед N95 амны хаалт болон HEPA агаар шүүгч нэн тэргүүнд хэрэгтэй.',
    child: 'Хүүхдийн өрөөнд HEPA шүүгч + чийгшүүлэгч хамт ажиллуулахыг зөвлөнө.',
    elderly: 'Ахмад настны амрах өрөөнд HEPA агаар шүүгч тасралтгүй ажиллуулна уу.',
    pregnant: 'Гадаа N95 маск, гэртээ HEPA агаар шүүгч заавал хэрэглэнэ үү.',
    respiratory: 'HEPA шүүгч болон N95 маск нь амьсгалын замын ачааллыг бууруулна.',
  },
};

export const PRODUCT_HIGHLIGHTS: Record<AirMode, Record<UxGroupId, ProductId[]>> = {
  clean: {
    general: ['humidifier'],
    child: ['humidifier'],
    elderly: ['humidifier'],
    pregnant: ['humidifier'],
    respiratory: ['mask', 'purifier'],
  },
  smog: {
    general: ['mask', 'purifier'],
    child: ['purifier', 'humidifier'],
    elderly: ['purifier'],
    pregnant: ['mask', 'purifier'],
    respiratory: ['purifier', 'mask'],
  },
};

export const TRAFFIC_BY_MODE: Record<
  AirMode,
  {
    badgeText: string;
    badgeBgClass: string;
    routes: TrafficRoute[];
  }
> = {
  clean: {
    badgeText: 'Гарч болно • Бага',
    badgeBgClass: 'bg-aqi-good text-[#181C20]',
    routes: [
      { name: 'Энхтайван', minutes: 12, severityLabel: 'Чөлөөтэй', dotColorClass: 'bg-aqi-good' },
      { name: 'Нарны зам', minutes: 18, severityLabel: 'Дунд', dotColorClass: 'bg-aqi-moderate' },
      { name: 'Баянхошуу', minutes: 32, severityLabel: 'Ачаалалтай', dotColorClass: 'bg-aqi-sensitive' },
    ],
  },
  smog: {
    badgeText: 'Гарч болно • Дунд',
    badgeBgClass: 'bg-aqi-moderate text-[#181C20]',
    routes: [
      { name: 'Энхтайван', minutes: 22, severityLabel: 'Дунд', dotColorClass: 'bg-aqi-moderate' },
      { name: 'Нарны зам', minutes: 28, severityLabel: 'Ачаалалтай', dotColorClass: 'bg-aqi-sensitive' },
      { name: 'Баянхошуу', minutes: 42, severityLabel: 'Түгжрэлтэй', dotColorClass: 'bg-aqi-unhealthy' },
    ],
  },
};
