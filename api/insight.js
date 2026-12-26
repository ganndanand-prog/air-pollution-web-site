import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './_firebase.js';

const inFlightInsights = new Map();

export const ADVICE_RULES = [
  {
    maxAqi: 50,
    level: 'Сайн',
    range: '0–50',
    mask: 'Хэрэггүй',
    warnGroup: '—',
  },
  {
    maxAqi: 100,
    level: 'Дунд',
    range: '51–100',
    mask: 'Мэдрэмтгий хүн энгийн маск',
    warnGroup: 'Амьсгалын өвчтэй хүн',
  },
  {
    maxAqi: 150,
    level: 'Мэдрэмтгий бүлэгт муу',
    range: '101–150',
    mask: 'KN95',
    warnGroup: 'Хүүхэд, өндөр настан, жирэмсэн эх',
  },
  {
    maxAqi: 200,
    level: 'Муу',
    range: '151–200',
    mask: 'Заавал KN95 / N95',
    warnGroup: 'Бүгд — гадаа удаан бүү бай',
  },
  {
    maxAqi: 300,
    level: 'Маш муу',
    range: '201–300',
    mask: 'Заавал N95, гадаа гарахаа цөөл',
    warnGroup: 'Бүгд — цонх хаа, агаар цэвэршүүлэгч',
  },
  {
    maxAqi: Infinity,
    level: 'Аюултай',
    range: '301+',
    mask: 'Заавал N95, гэртээ бай',
    warnGroup: 'Бүгд — гадуур хөдөлгөөн хийхгүй',
  },
];

export function getInsightRule(aqi) {
  const numericAqi = Number(aqi);
  const safeAqi = Number.isFinite(numericAqi) && numericAqi >= 0 ? numericAqi : 0;
  return ADVICE_RULES.find((rule) => safeAqi <= rule.maxAqi) || ADVICE_RULES[ADVICE_RULES.length - 1];
}

function getUlaanbaatarTimeParts(date = new Date()) {
  const ubMs = date.getTime() + 8 * 60 * 60 * 1000;
  const ub = new Date(ubMs);
  const year = ub.getUTCFullYear();
  const month = String(ub.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ub.getUTCDate()).padStart(2, '0');
  const hour = String(ub.getUTCHours()).padStart(2, '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    hourStr: hour,
  };
}

function getStationParam(req) {
  if (req?.query && req.query.station !== undefined) {
    const raw = Array.isArray(req.query.station) ? req.query.station[0] : req.query.station;
    return String(raw || '').trim();
  }
  if (req?.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return String(parsed.searchParams.get('station') || '').trim();
    } catch {
      return '';
    }
  }
  return '';
}

function getGeminiApiKey() {
  const key = String(process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return '';
  }
  return key;
}

function toIsoTimestamp(value) {
  if (!value) return new Date().toISOString();
  if (typeof value.toMillis === 'function') {
    return new Date(value.toMillis()).toISOString();
  }
  if (typeof value.seconds === 'number') {
    return new Date(value.seconds * 1000).toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const stationParam = getStationParam(req);
  if (!stationParam) {
    res.status(400).json({ error: 'station параметр шаардлагатай (?station=<uid>).' });
    return;
  }

  try {
    // 1. Find the requested station in cache/latest
    const cacheRef = doc(db, 'cache', 'latest');
    const cacheSnap = await getDoc(cacheRef);
    if (!cacheSnap.exists()) {
      res.status(400).json({ error: 'cache/latest өгөгдөл олдсонгүй.' });
      return;
    }

    const cacheData = cacheSnap.data() || {};
    const stations = Array.isArray(cacheData.stations) ? cacheData.stations : [];
    const matchedStation = stations.find(
      (s) =>
        s &&
        ((s.uid !== undefined && s.uid !== null && String(s.uid) === stationParam) ||
          (s.id !== undefined && s.id !== null && String(s.id) === stationParam))
    );

    if (!matchedStation) {
      res.status(400).json({ error: 'Тухайн станц cache/latest-д олдсонгүй.' });
      return;
    }

    const stationUid = String(matchedStation.uid ?? matchedStation.id);
    const stationName = String(matchedStation.name || stationUid);
    const stationAqi = Math.round(Number(matchedStation.aqi) || 0);
    const rule = getInsightRule(stationAqi);

    const avgAqi =
      typeof cacheData.avgAqi === 'number' && Number.isFinite(cacheData.avgAqi)
        ? Math.round(cacheData.avgAqi)
        : Math.round(
            stations.reduce((sum, item) => sum + (Number(item?.aqi) || 0), 0) /
              Math.max(1, stations.length)
          );

    // 2. Build cache key: YYYY-MM-DD-HH-uid-level
    const { dateStr, hourStr } = getUlaanbaatarTimeParts();
    const safeStationKey = stationUid.replace(/[^a-zA-Z0-9_\-]/g, '_');
    const safeLevelKey = rule.level.trim().replace(/\s+/g, '-');
    const insightKey = `${dateStr}-${hourStr}-${safeStationKey}-${safeLevelKey}`;

    const insightRef = doc(db, 'insights', insightKey);
    const existingSnap = await getDoc(insightRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      res.status(200).json({
        key: insightKey,
        text: existingData.text,
        level: existingData.level || rule.level,
        station: existingData.station || stationUid,
        stationName,
        aqi: stationAqi,
        avgAqi,
        mask: rule.mask,
        warnGroup: rule.warnGroup,
        cached: true,
        createdAt: toIsoTimestamp(existingData.createdAt),
      });
      return;
    }

    // 3. Deduplicate concurrent generation + write for the same insightKey
    const computeAndStore = async () => {
      const apiKey = getGeminiApiKey();
      if (!apiKey) {
        const err = new Error('GEMINI_API_KEY тохируулагдаагүй байна.');
        err.statusCode = 500;
        throw err;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const diff = stationAqi - avgAqi;
      const comparisonText =
        diff > 0
          ? `хотын дундаж (${avgAqi})-аас ${diff} нэгжээр их`
          : diff < 0
          ? `хотын дундаж (${avgAqi})-аас ${Math.abs(diff)} нэгжээр бага`
          : `хотын дундаж (${avgAqi})-тай тэнцүү`;

      const prompt = [
        `Станц: ${stationName}`,
        `Агаарын бохирдлын тоо: ${stationAqi}`,
        `Түвшин: ${rule.level} (${rule.range})`,
        `Хотын дундаж бохирдлын тоо: ${avgAqi} (${comparisonText})`,
        `Одоогийн цаг (УБ): ${hourStr}:00`,
        `Зөвлөгөөний дүрэм — Маск: ${rule.mask} | Хэнд анхааруулах: ${rule.warnGroup}`,
        '',
        'Дээрх мэдээлэлд тулгуурлан Монгол хэлээр, энгийн хүмүүст ойлгомжтой, хэрэглэгч рүү "та" гэж хандсан яг 3 өгүүлбэр бич ("AQI" гэсэн англи товчлол бүү ашигла, "бохирдлын тоо" эсвэл "агаарын бохирдол" гэж бич):',
        '1) Одоо ямар байна — тухайн станц орчимд бохирдлын тоо хэд, хотын дунджаас их эсвэл бага байгааг товч хэл (тоо өндөр байх тусам агаар муу гэдгийг ойлгомжтой илэрхийл).',
        '2) Юу хийх — гарахдаа дээрх дүрэмд заасан яг тэр маскийг зүүх, хүүхэд, өндөр настан, амьсгалын өвчтэй хүн юу анхаарахыг шууд зөвлө.',
        '3) Хэзээ — өнөөдөр гадуур гарах, цонх онгойлгоход аль цаг тохиромжтой эсвэл онгойлгохгүй байхыг зөвлө.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          systemInstruction:
            'Та Улаанбаатарын агаарын чанарын туслах. Хэрэглэгч рүү "та" гэж хандаж, "AQI" зэрэг англи товчлол хэрэглэлгүйгээр энгийн хүнд ойлгомжтой, айлгахгүй, товч шууд зөвлөгөө хэлбэрээр яг 3 өгүүлбэр бичнэ. Түвшин, тоо, маскны төрлийг огт өөрчилж шинээр зохиохгүй, зөвхөн өгөгдсөн дүрмийн утгыг ашиглана.',
          maxOutputTokens: 200,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
        },
      });

      const generatedText = (response.text || '').trim().slice(0, 1200);
      if (!generatedText) {
        const err = new Error('AI зөвлөгөө үүсгэхэд хоосон хариу ирлээ.');
        err.statusCode = 502;
        throw err;
      }

      // 4. Create-only write inside a transaction so concurrent instances never trigger PERMISSION_DENIED on update
      try {
        const txResult = await runTransaction(db, async (tx) => {
          const snap = await tx.get(insightRef);
          if (snap.exists()) {
            return { cached: true, data: snap.data() };
          }
          tx.set(insightRef, {
            text: generatedText,
            level: rule.level,
            station: stationUid,
            createdAt: serverTimestamp(),
          });
          return { cached: false, data: null };
        });

        if (txResult.cached && txResult.data) {
          return {
            key: insightKey,
            text: txResult.data.text,
            level: txResult.data.level || rule.level,
            station: txResult.data.station || stationUid,
            stationName,
            aqi: stationAqi,
            avgAqi,
            mask: rule.mask,
            warnGroup: rule.warnGroup,
            cached: true,
            createdAt: toIsoTimestamp(txResult.data.createdAt),
          };
        }
      } catch (writeErr) {
        console.warn(
          'api/insight Firestore write warning:',
          writeErr instanceof Error ? writeErr.message : 'Unknown error'
        );
      }

      return {
        key: insightKey,
        text: generatedText,
        level: rule.level,
        station: stationUid,
        stationName,
        aqi: stationAqi,
        avgAqi,
        mask: rule.mask,
        warnGroup: rule.warnGroup,
        cached: false,
        createdAt: new Date().toISOString(),
      };
    };

    let pending = inFlightInsights.get(insightKey);
    if (!pending) {
      pending = computeAndStore().finally(() => {
        if (inFlightInsights.get(insightKey) === pending) {
          inFlightInsights.delete(insightKey);
        }
      });
      inFlightInsights.set(insightKey, pending);
    }

    const payload = await pending;
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json(payload);
  } catch (err) {
    const statusCode = Number(err?.statusCode) || 502;
    const msg = err instanceof Error ? err.message : 'Unknown error';
    if (statusCode === 500) {
      res.status(500).json({ error: msg });
      return;
    }
    console.error('api/insight error:', msg);
    res.status(502).json({ error: statusCode === 502 && msg.startsWith('AI ') ? msg : 'AI зөвлөгөө авахад алдаа гарлаа.' });
  }
}
