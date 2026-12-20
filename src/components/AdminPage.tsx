import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { getAqiVisualTokens } from '../data/airQualityData';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import { Icon } from './Icon';

const AQI_LEVEL_OPTIONS: { value: string; range: string }[] = [
  { value: 'Сайн', range: '0–50' },
  { value: 'Дунд', range: '51–100' },
  { value: 'Мэдрэмтгий', range: '101–150' },
  { value: 'Муу', range: '151–200' },
  { value: 'Маш муу', range: '201–300' },
  { value: 'Аюултай', range: '301+' },
];

interface DashboardStats {
  avgAqi: number | null;
  level: string | null;
  updatedAt: Date | null;
  readingsCount: number | null;
  latestInsight: {
    id: string;
    text: string;
    level: string;
    station: string;
    createdAt: Date | null;
  } | null;
}

export interface AdminAd {
  id: string;
  partner: string;
  title: string;
  imageUrl: string;
  link: string;
  levels: string[];
  active: boolean;
  views: number;
  clicks: number;
  ctr: number;
  updatedAt: Date | null;
}

interface AdFormState {
  partner: string;
  title: string;
  imageUrl: string;
  link: string;
  levels: string[];
  active: boolean;
}

const EMPTY_FORM: AdFormState = {
  partner: '',
  title: '',
  imageUrl: '',
  link: '',
  levels: [],
  active: true,
};

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  if (typeof (value as { seconds?: number }).seconds === 'number') {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function formatDateTime(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleString('mn-MN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function computeCtr(clicks: number, views: number): number {
  if (!views || views <= 0) return 0;
  return (clicks / views) * 100;
}

function getAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Имэйл хаягийн формат буруу байна.';
    case 'auth/user-disabled':
      return 'Энэ хэрэглэгчийн эрх түр хаагдсан байна.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Имэйл эсвэл нууц үг буруу байна.';
    case 'auth/too-many-requests':
      return 'Хэт олон удаа буруу оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.';
    case 'auth/operation-not-allowed':
      return 'Firebase Console дээр энэ нэвтрэх аргыг идэвхжүүлээгүй байна.';
    case 'auth/popup-closed-by-user':
      return 'Google-ээр нэвтрэх цонхыг хаалаа. Дахин оролдоно уу.';
    case 'auth/popup-blocked':
      return 'Хөтөч нэвтрэх цонхыг хаасан байна. Pop-up зөвшөөрөөд дахин оролдоно уу.';
    case 'auth/unauthorized-domain':
      return 'Энэ домэйн Firebase Authentication дээр зөвшөөрөгдөөгүй байна.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Нэвтрэх үед алдаа гарлаа.';
  }
}

export const AdminPage: React.FC = () => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Data state
  const [stats, setStats] = useState<DashboardStats>({
    avgAqi: null,
    level: null,
    updatedAt: null,
    readingsCount: null,
    latestInsight: null,
  });
  const [ads, setAds] = useState<AdminAd[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  // Table filter & sort state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [ctrSortDir, setCtrSortDir] = useState<'desc' | 'asc'>('desc');

  // Create / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<AdminAd | null>(null);
  const [form, setForm] = useState<AdFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingAd, setIsSavingAd] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Throw async Firestore errors cleanly into ErrorBoundary
  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!auth.currentUser) return;
    setIsLoadingData(true);

    try {
      // 1. Cache latest (current AQI, level, updatedAt)
      let cacheData: { avgAqi: number | null; level: string | null; updatedAt: Date | null } = {
        avgAqi: null,
        level: null,
        updatedAt: null,
      };
      try {
        const cacheSnap = await getDoc(doc(db, 'cache', 'latest'));
        if (cacheSnap.exists()) {
          const data = cacheSnap.data();
          cacheData = {
            avgAqi: typeof data.avgAqi === 'number' ? data.avgAqi : null,
            level: typeof data.level === 'string' ? data.level : null,
            updatedAt: toDate(data.updatedAt),
          };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'cache/latest');
      }

      // 2. Readings total count
      let readingsCount: number | null = null;
      try {
        const countSnap = await getCountFromServer(collection(db, 'readings'));
        readingsCount = countSnap.data().count;
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'readings');
      }

      // 3. Latest AI insight
      let latestInsight: DashboardStats['latestInsight'] = null;
      try {
        const insightQuery = query(
          collection(db, 'insights'),
          orderBy('createdAt', 'desc'),
          limit(1)
        );
        const insightSnap = await getDocs(insightQuery);
        if (!insightSnap.empty) {
          const d = insightSnap.docs[0];
          const data = d.data();
          latestInsight = {
            id: d.id,
            text: String(data.text || ''),
            level: String(data.level || ''),
            station: String(data.station || ''),
            createdAt: toDate(data.createdAt),
          };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'insights');
      }

      // 4. Ads list
      let loadedAds: AdminAd[] = [];
      try {
        const adsQuery = query(collection(db, 'ads'), limit(200));
        const adsSnap = await getDocs(adsQuery);
        loadedAds = adsSnap.docs.map((d) => {
          const data = d.data();
          const views = typeof data.views === 'number' ? data.views : 0;
          const clicks = typeof data.clicks === 'number' ? data.clicks : 0;
          return {
            id: d.id,
            partner: String(data.partner || data.sponsor || '—'),
            title: String(data.title || 'Гарчиггүй'),
            imageUrl: String(data.imageUrl || ''),
            link: String(data.link || data.linkUrl || ''),
            levels: Array.isArray(data.levels)
              ? data.levels.filter((lv): lv is string => typeof lv === 'string')
              : [],
            active: Boolean(data.active),
            views,
            clicks,
            ctr: computeCtr(clicks, views),
            updatedAt: toDate(data.updatedAt),
          };
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'ads');
      }

      setStats({
        avgAqi: cacheData.avgAqi,
        level: cacheData.level,
        updatedAt: cacheData.updatedAt,
        readingsCount,
        latestInsight,
      });
      setAds(loadedAds);
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      loadAdminData();
    }
  }, [authReady, user, loadAdminData]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setAuthError('Имэйл болон нууц үгээ оруулна уу.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      setPassword('');
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setAds([]);
    } catch (err) {
      setAuthError(getAuthErrorMessage(err));
    }
  };

  const openCreateModal = () => {
    setEditingAd(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (ad: AdminAd) => {
    setEditingAd(ad);
    setForm({
      partner: ad.partner === '—' ? '' : ad.partner,
      title: ad.title,
      imageUrl: ad.imageUrl,
      link: ad.link,
      levels: ad.levels,
      active: ad.active,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSavingAd) return;
    setIsModalOpen(false);
    setEditingAd(null);
    setFormError(null);
  };

  const toggleLevel = (levelValue: string) => {
    setForm((prev) => {
      const exists = prev.levels.includes(levelValue);
      return {
        ...prev,
        levels: exists
          ? prev.levels.filter((lv) => lv !== levelValue)
          : [...prev.levels, levelValue],
      };
    });
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const partner = form.partner.trim();
    const title = form.title.trim();
    const imageUrl = form.imageUrl.trim();
    const link = form.link.trim();
    const levels = AQI_LEVEL_OPTIONS.map((o) => o.value).filter((lv) =>
      form.levels.includes(lv)
    );

    if (!partner) {
      setFormError('Хамтрагчийн нэрийг оруулна уу.');
      return;
    }
    if (partner.length > 100) {
      setFormError('Хамтрагчийн нэр 100 тэмдэгтээс хэтрэхгүй байна.');
      return;
    }
    if (!title) {
      setFormError('Зарын гарчгийг оруулна уу.');
      return;
    }
    if (title.length > 120) {
      setFormError('Гарчиг 120 тэмдэгтээс хэтрэхгүй байна.');
      return;
    }
    if (imageUrl.length > 500) {
      setFormError('Зургийн URL 500 тэмдэгтээс хэтрэхгүй байна.');
      return;
    }
    if (link.length > 500) {
      setFormError('Холбоос URL 500 тэмдэгтээс хэтрэхгүй байна.');
      return;
    }
    if (imageUrl && !/^https?:\/\//i.test(imageUrl) && !imageUrl.startsWith('/')) {
      setFormError('Зургийн URL нь https:// эсвэл / -ээр эхлэх ёстой.');
      return;
    }
    if (link && !/^https?:\/\//i.test(link)) {
      setFormError('Холбоос URL нь http:// эсвэл https:// -ээр эхлэх ёстой.');
      return;
    }

    setIsSavingAd(true);
    try {
      if (editingAd) {
        const adRef = doc(db, 'ads', editingAd.id);
        try {
          // Never send views or clicks in admin updates
          await updateDoc(adRef, {
            partner,
            title,
            imageUrl,
            link,
            levels,
            active: form.active,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `ads/${editingAd.id}`);
        }
      } else {
        try {
          await addDoc(collection(db, 'ads'), {
            partner,
            title,
            imageUrl,
            link,
            levels,
            active: form.active,
            views: 0,
            clicks: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'ads');
        }
      }

      setIsModalOpen(false);
      setEditingAd(null);
      await loadAdminData();
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsSavingAd(false);
    }
  };

  const handleToggleActive = async (ad: AdminAd) => {
    setTogglingId(ad.id);
    const nextActive = !ad.active;
    try {
      try {
        await updateDoc(doc(db, 'ads', ad.id), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `ads/${ad.id}`);
      }
      setAds((prev) =>
        prev.map((item) =>
          item.id === ad.id ? { ...item, active: nextActive, updatedAt: new Date() } : item
        )
      );
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setTogglingId(null);
    }
  };

  const filteredAndSortedAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ads
      .filter((ad) => {
        if (statusFilter === 'active' && !ad.active) return false;
        if (statusFilter === 'inactive' && ad.active) return false;
        if (!q) return true;
        return (
          ad.partner.toLowerCase().includes(q) ||
          ad.title.toLowerCase().includes(q) ||
          ad.levels.some((lv) => lv.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const diff = ctrSortDir === 'desc' ? b.ctr - a.ctr : a.ctr - b.ctr;
        if (Math.abs(diff) > 0.0001) return diff;
        if (b.clicks !== a.clicks) return b.clicks - a.clicks;
        return b.views - a.views;
      });
  }, [ads, searchQuery, statusFilter, ctrSortDir]);

  const totalViews = useMemo(() => ads.reduce((sum, a) => sum + a.views, 0), [ads]);
  const totalClicks = useMemo(() => ads.reduce((sum, a) => sum + a.clicks, 0), [ads]);
  const overallCtr = computeCtr(totalClicks, totalViews);

  // Loading auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-sky-mid flex items-center justify-center p-6">
        <div className="w-8 h-8 rounded-full border-2 border-light-outline-variant border-t-light-primary animate-spin" />
      </div>
    );
  }

  // Unauthenticated: render ONLY the login form
  if (!user) {
    return (
      <div className="min-h-screen bg-sky-mid flex items-center justify-center p-6">
        <main className="w-full max-w-md bg-white border border-light-outline-variant rounded-2xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Icon name="admin_panel_settings" className="text-[22px] text-light-primary" />
              <h1 className="text-[20px] font-semibold text-light-on-surface">
                Админ нэвтрэх
              </h1>
            </div>
            <a
              href="#/"
              className="text-[13px] font-medium text-light-primary hover:underline whitespace-nowrap"
            >
              Нүүр хуудас
            </a>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 rounded-xl border border-light-outline-variant bg-white text-[14px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
            >
              <Icon name="login" className="text-[18px] text-light-primary" />
              <span>Google-ээр нэвтрэх</span>
            </button>
            <p className="text-[12px] text-light-on-surface-variant text-center leading-snug">
              Зөвшөөрөгдсөн админ Google хаягаар (ж: ganndanand@gmail.com) шууд нэвтэрнэ.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[12px] text-light-on-surface-variant">
            <span className="h-px flex-1 bg-light-outline-variant" aria-hidden="true" />
            <span>эсвэл имэйл, нууц үгээр</span>
            <span className="h-px flex-1 bg-light-outline-variant" aria-hidden="true" />
          </div>

          <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-email"
                className="text-[13px] font-medium text-light-on-surface"
              >
                Имэйл хаяг
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-white text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-password"
                className="text-[13px] font-medium text-light-on-surface"
              >
                Нууц үг
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-white text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-aqi-unhealthy/60 bg-aqi-unhealthy/10 px-3.5 py-2.5 text-[13px] text-light-on-surface"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-light-primary text-white text-[14px] font-medium hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap"
            >
              {authSubmitting ? 'Нэвтэрч байна...' : 'Нэвтрэх'}
            </button>
          </form>
        </main>
      </div>
    );
  }

  const aqiTokens = getAqiVisualTokens(stats.avgAqi ?? 0);

  return (
    <div className="min-h-screen bg-sky-mid text-light-on-surface">
      {/* Top Bar */}
      <header className="bg-white border-b border-light-outline-variant px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="#/"
              className="text-[18px] font-semibold text-light-on-surface whitespace-nowrap shrink-0 hover:text-light-primary transition-colors"
            >
              Агаар УБ
            </a>
            <span className="text-light-outline-variant" aria-hidden="true">
              /
            </span>
            <span className="text-[14px] font-medium text-light-on-surface-variant whitespace-nowrap">
              Админ самбар
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-[13px] text-light-on-surface-variant truncate max-w-[220px]">
              {user.email || user.uid}
            </span>
            <button
              type="button"
              onClick={loadAdminData}
              disabled={isLoadingData}
              className="px-3 py-1.5 rounded-xl border border-light-outline-variant text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Icon name="refresh" className={`text-[16px] ${isLoadingData ? 'animate-spin' : ''}`} />
              <span>Шинэчлэх</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-1.5 rounded-xl border border-light-outline-variant text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0"
            >
              Гарах
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6 flex flex-col gap-6">
        {/* 1. Dashboard Overview */}
        <section aria-label="Ерөнхий самбар" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-[20px] font-semibold text-light-on-surface">Самбар</h1>
            <span className="text-[12px] text-light-on-surface-variant tabular-nums">
              Сүүлд шинэчилсэн: {formatDateTime(stats.updatedAt)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Current AQI */}
            <article className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface-variant">
                Одоогийн AQI
              </span>
              {isLoadingData && stats.avgAqi === null ? (
                <div className="h-8 w-20 bg-light-surface-container-low rounded animate-pulse" />
              ) : (
                <div className="flex items-baseline gap-2">
                  <span className="text-[28px] font-semibold tabular-nums text-light-on-surface">
                    {stats.avgAqi ?? '—'}
                  </span>
                  {stats.level && (
                    <span className="text-[13px] font-medium text-light-on-surface-variant">
                      · {stats.level}
                    </span>
                  )}
                </div>
              )}
            </article>

            {/* Level */}
            <article className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface-variant">
                Агаарын түвшин
              </span>
              {isLoadingData && stats.level === null ? (
                <div className="h-8 w-28 bg-light-surface-container-low rounded animate-pulse" />
              ) : (
                <div className="flex items-center gap-2 pt-0.5">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: aqiTokens.hex }}
                    aria-hidden="true"
                  />
                  <span className="text-[20px] font-semibold text-light-on-surface truncate">
                    {stats.level || '—'}
                  </span>
                </div>
              )}
            </article>

            {/* Readings Count */}
            <article className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface-variant">
                Хэмжилтийн тоо (readings)
              </span>
              {isLoadingData && stats.readingsCount === null ? (
                <div className="h-8 w-24 bg-light-surface-container-low rounded animate-pulse" />
              ) : (
                <span className="text-[28px] font-semibold tabular-nums text-light-on-surface">
                  {stats.readingsCount !== null
                    ? stats.readingsCount.toLocaleString('mn-MN')
                    : '—'}
                </span>
              )}
            </article>

            {/* Last Updated Time */}
            <article className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-light-on-surface-variant">
                Сүүлд шинэчилсэн цаг
              </span>
              {isLoadingData && !stats.updatedAt ? (
                <div className="h-8 w-36 bg-light-surface-container-low rounded animate-pulse" />
              ) : (
                <span className="text-[16px] font-semibold tabular-nums text-light-on-surface pt-1">
                  {formatDateTime(stats.updatedAt)}
                </span>
              )}
            </article>
          </div>

          {/* Latest AI Insight */}
          <article className="bg-white border border-light-outline-variant rounded-2xl p-5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-light-on-surface">
                Сүүлийн AI тайлбар
              </h2>
              {stats.latestInsight && (
                <div className="flex items-center gap-2 text-[12px] text-light-on-surface-variant tabular-nums">
                  <span>Станц: {stats.latestInsight.station}</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.latestInsight.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(stats.latestInsight.createdAt)}</span>
                </div>
              )}
            </div>
            {isLoadingData && !stats.latestInsight ? (
              <div className="flex flex-col gap-2 py-1">
                <div className="h-4 w-full bg-light-surface-container-low rounded animate-pulse" />
                <div className="h-4 w-4/5 bg-light-surface-container-low rounded animate-pulse" />
              </div>
            ) : stats.latestInsight ? (
              <p className="text-[14px] text-light-on-surface leading-relaxed">
                {stats.latestInsight.text}
              </p>
            ) : (
              <p className="text-[13px] text-light-on-surface-variant">
                Одоогоор хадгалагдсан AI тайлбар алга.
              </p>
            )}
          </article>
        </section>

        {/* 2. Ads Management Table */}
        <section
          aria-label="Зарууд"
          className="bg-white border border-light-outline-variant rounded-2xl overflow-hidden flex flex-col"
        >
          {/* Section Header + Controls */}
          <div className="p-5 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[18px] font-semibold text-light-on-surface">Зарууд</h2>
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-light-on-surface-variant tabular-nums">
                <span>Нийт {ads.length} зар</span>
                <span aria-hidden="true">·</span>
                <span>Үзэлт {totalViews.toLocaleString('mn-MN')}</span>
                <span aria-hidden="true">·</span>
                <span>Даралт {totalClicks.toLocaleString('mn-MN')}</span>
                <span aria-hidden="true">·</span>
                <span>Дундаж CTR {overallCtr.toFixed(2)}%</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Хамтрагч, гарчиг хайх..."
                aria-label="Зар хайх"
                className="px-3 py-2 rounded-xl border border-light-outline-variant text-[13px] text-light-on-surface bg-white focus:outline-none focus:border-light-primary w-48 sm:w-56"
              />

              <div
                role="tablist"
                aria-label="Төлөвөөр шүүх"
                className="inline-flex items-center p-1 bg-light-surface-container-low rounded-xl"
              >
                {(
                  [
                    { id: 'all', label: 'Бүгд' },
                    { id: 'active', label: 'Идэвхтэй' },
                    { id: 'inactive', label: 'Идэвхгүй' },
                  ] as const
                ).map((tab) => {
                  const active = statusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-3 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-white text-light-on-surface border border-light-outline-variant'
                          : 'text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Icon name="add" className="text-[18px]" />
                <span>Зар нэмэх</span>
              </button>
            </div>
          </div>

          {/* Table / Empty / Loading */}
          {isLoadingData && ads.length === 0 ? (
            <div className="p-5 flex flex-col gap-3">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="h-11 w-full bg-light-surface-container-low rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : filteredAndSortedAds.length === 0 ? (
            <div className="p-10 flex flex-col items-center justify-center text-center gap-3">
              <p className="text-[14px] text-light-on-surface-variant">
                {ads.length === 0
                  ? 'Одоогоор бүртгэгдсэн зар алга байна.'
                  : 'Хайлтын шүүлтүүрт тохирох зар олдсонгүй.'}
              </p>
              {ads.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="px-4 py-2 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  Эхний зар нэмэх
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low/70 text-[12px] font-medium text-light-on-surface-variant">
                    <th className="py-3 px-4 whitespace-nowrap">Хамтрагч</th>
                    <th className="py-3 px-4 whitespace-nowrap">Гарчиг</th>
                    <th className="py-3 px-4 whitespace-nowrap">Levels</th>
                    <th className="py-3 px-4 whitespace-nowrap">Төлөв</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Views</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Clicks</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setCtrSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                        }
                        className="inline-flex items-center gap-1 font-medium text-light-on-surface hover:text-light-primary transition-colors whitespace-nowrap"
                        aria-label="CTR-ээр эрэмбэлэх"
                      >
                        <span>CTR</span>
                        <Icon
                          name={ctrSortDir === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                          className="text-[14px]"
                        />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/70 text-[13px]">
                  {filteredAndSortedAds.map((ad) => (
                    <tr
                      key={ad.id}
                      className="hover:bg-light-surface-container-low/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-light-on-surface whitespace-nowrap">
                        {ad.partner}
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {ad.imageUrl && (
                            <img
                              src={ad.imageUrl}
                              alt={ad.title}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-md object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low"
                            />
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-medium text-light-on-surface truncate">
                              {ad.title}
                            </span>
                            {ad.link && (
                              <a
                                href={ad.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-light-primary hover:underline truncate"
                              >
                                {ad.link}
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-light-on-surface-variant max-w-[200px]">
                        {ad.levels.length > 0 ? ad.levels.join(' · ') : 'Бүх түвшин'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-[12px] font-medium ${
                            ad.active ? 'text-[#16A34A]' : 'text-light-on-surface-variant'
                          }`}
                        >
                          {ad.active ? 'Идэвхтэй' : 'Идэвхгүй'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-light-on-surface whitespace-nowrap">
                        {ad.views.toLocaleString('mn-MN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-light-on-surface whitespace-nowrap">
                        {ad.clicks.toLocaleString('mn-MN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-light-on-surface whitespace-nowrap">
                        {ad.ctr.toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(ad)}
                            className="px-2.5 py-1 rounded-lg border border-light-outline-variant text-[12px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                          >
                            Засах
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === ad.id}
                            onClick={() => handleToggleActive(ad)}
                            className="px-2.5 py-1 rounded-lg border border-light-outline-variant text-[12px] font-medium text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors whitespace-nowrap disabled:opacity-50"
                          >
                            {togglingId === ad.id
                              ? '...'
                              : ad.active
                              ? 'Идэвхгүй болгох'
                              : 'Идэвхжүүлэх'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Create / Edit Ad Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ad-modal-title"
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4">
              <h2 id="ad-modal-title" className="text-[18px] font-semibold text-light-on-surface">
                {editingAd ? 'Зар засах' : 'Шинэ зар нэмэх'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Хаах"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <form onSubmit={handleSaveAd} className="flex flex-col gap-4" noValidate>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ad-partner" className="text-[13px] font-medium text-light-on-surface">
                  Хамтрагч (partner)
                </label>
                <input
                  id="ad-partner"
                  type="text"
                  maxLength={100}
                  required
                  value={form.partner}
                  onChange={(e) => setForm((p) => ({ ...p, partner: e.target.value }))}
                  placeholder="Жишээ: Агаар Шүүгч ХХК"
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="ad-title" className="text-[13px] font-medium text-light-on-surface">
                  Гарчиг (title)
                </label>
                <input
                  id="ad-title"
                  type="text"
                  maxLength={120}
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Жишээ: HEPA H13 агаар шүүгч 20% хямдрал"
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="ad-image" className="text-[13px] font-medium text-light-on-surface">
                  Зургийн URL (image URL)
                </label>
                <input
                  id="ad-image"
                  type="url"
                  maxLength={500}
                  value={form.imageUrl}
                  onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="ad-link" className="text-[13px] font-medium text-light-on-surface">
                  Холбоос (link)
                </label>
                <input
                  id="ad-link"
                  type="url"
                  maxLength={500}
                  value={form.link}
                  onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant text-[14px] text-light-on-surface focus:outline-none focus:border-light-primary"
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-light-on-surface">
                    AQI түвшин (levels)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        levels:
                          p.levels.length === AQI_LEVEL_OPTIONS.length
                            ? []
                            : AQI_LEVEL_OPTIONS.map((o) => o.value),
                      }))
                    }
                    className="text-[12px] font-medium text-light-primary hover:underline"
                  >
                    {form.levels.length === AQI_LEVEL_OPTIONS.length
                      ? 'Бүгдийг цэвэрлэх'
                      : 'Бүгдийг сонгох'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {AQI_LEVEL_OPTIONS.map((opt) => {
                    const checked = form.levels.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border cursor-pointer text-[13px] transition-colors ${
                          checked
                            ? 'border-light-primary bg-light-surface-container-low text-light-on-surface'
                            : 'border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low/50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLevel(opt.value)}
                          className="w-4 h-4 accent-[#2F6B8C]"
                        />
                        <span className="font-medium text-light-on-surface">{opt.value}</span>
                        <span className="text-[11px] text-light-on-surface-variant tabular-nums ml-auto">
                          {opt.range}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between gap-4 py-2 px-3.5 rounded-xl border border-light-outline-variant">
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-light-on-surface">
                    Идэвхтэй эсэх (active)
                  </span>
                  <span className="text-[12px] text-light-on-surface-variant">
                    Идэвхгүй болгосноор зар устгалгүй нуугдана
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.active}
                  onClick={() => setForm((p) => ({ ...p, active: !p.active }))}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    form.active ? 'bg-light-primary' : 'bg-light-outline-variant'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      form.active ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Read-only Views / Clicks info when editing */}
              {editingAd && (
                <div className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant/60 flex items-center justify-between gap-4 text-[12px]">
                  <span className="text-light-on-surface-variant">
                    Үзэлт / Даралт (засах боломжгүй)
                  </span>
                  <div className="flex items-center gap-3 tabular-nums font-medium text-light-on-surface">
                    <span>Views: {editingAd.views.toLocaleString('mn-MN')}</span>
                    <span aria-hidden="true">·</span>
                    <span>Clicks: {editingAd.clicks.toLocaleString('mn-MN')}</span>
                    <span aria-hidden="true">·</span>
                    <span>CTR: {editingAd.ctr.toFixed(2)}%</span>
                  </div>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-aqi-unhealthy/60 bg-aqi-unhealthy/10 px-3.5 py-2 text-[13px] text-light-on-surface"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSavingAd}
                  className="px-4 py-2 rounded-xl border border-light-outline-variant text-[13px] font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors whitespace-nowrap"
                >
                  Болих
                </button>
                <button
                  type="submit"
                  disabled={isSavingAd}
                  className="px-4 py-2 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap"
                >
                  {isSavingAd ? 'Хадгалж байна...' : editingAd ? 'Хадгалах' : 'Зар үүсгэх'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
