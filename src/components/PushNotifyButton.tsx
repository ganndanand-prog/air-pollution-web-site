import React, { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

const ALLOWED_PUSH_ENDPOINT_RE =
  /^https:\/\/(fcm\.googleapis\.com\/|web\.push\.apple\.com\/|updates\.push\.services\.mozilla\.com\/|[a-zA-Z0-9-]+\.notify\.windows\.com\/)/;

function isIOSDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent;
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function getSwRegistration(): Promise<ServiceWorkerRegistration> {
  const existing =
    (await navigator.serviceWorker.getRegistration('/sw.js')) ||
    (await navigator.serviceWorker.getRegistration());
  if (existing) {
    return navigator.serviceWorker.ready;
  }
  await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}

interface PushNotifyButtonProps {
  variant?: 'desktop' | 'mobile';
}

export const PushNotifyButton: React.FC<PushNotifyButtonProps> = ({ variant = 'desktop' }) => {
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const syncSubscription = async () => {
      if (
        typeof window === 'undefined' ||
        !('serviceWorker' in navigator) ||
        !('PushManager' in window)
      ) {
        return;
      }
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration('/sw.js')) ||
          (await navigator.serviceWorker.getRegistration());
        if (!reg) return;
        const sub = await reg.pushManager.getSubscription();
        if (active) {
          setIsSubscribed(Boolean(sub));
        }
      } catch {
        // Ignore initial subscription check errors
      }
    };
    syncSubscription();
    return () => {
      active = false;
    };
  }, []);

  const showMessage = (msg: string, error = false) => {
    setStatusMessage(msg);
    setIsError(error);
  };

  const handleClick = async () => {
    if (isBusy) return;
    setStatusMessage(null);
    setIsError(false);

    // If already subscribed, only call unsubscribe()
    if (isSubscribed) {
      setIsBusy(true);
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration('/sw.js')) ||
          (await navigator.serviceWorker.getRegistration());
        const existingSub = reg ? await reg.pushManager.getSubscription() : null;
        if (existingSub) {
          await existingSub.unsubscribe();
        }
        setIsSubscribed(false);
      } catch {
        showMessage('Мэдэгдэл унтраахад алдаа гарлаа. Дахин оролдоно уу.', true);
      } finally {
        setIsBusy(false);
      }
      return;
    }

    // iPhone not installed to Home Screen
    if (isIOSDevice() && !isStandaloneMode()) {
      showMessage('Эхлээд апп-аа нүүрэндээ нэмээрэй', true);
      return;
    }

    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      showMessage('Энэ хөтөч push мэдэгдэл дэмжихгүй байна.', true);
      return;
    }

    if (!window.crypto?.subtle) {
      showMessage('Энэ төхөөрөмж дээр аюулгүй мэдэгдэл идэвхжүүлэх боломжгүй байна.', true);
      return;
    }

    setIsBusy(true);
    try {
      const keyRes = await fetch('/api/push-key', { cache: 'no-store' });
      const keyJson = await keyRes.json().catch(() => null);
      if (!keyRes.ok || typeof keyJson?.publicKey !== 'string' || !keyJson.publicKey.trim()) {
        showMessage('Мэдэгдлийн түлхүүр одоогоор тохируулагдаагүй байна.', true);
        return;
      }
      const publicKey = keyJson.publicKey.trim();

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        showMessage(
          permission === 'denied'
            ? 'Мэдэгдлийн зөвшөөрөл хориглогдсон байна. Хөтчийн тохиргооноос зөвшөөрнө үү.'
            : 'Мэдэгдлийн зөвшөөрөл олгогдоогүй байна.',
          true
        );
        return;
      }

      const registration = await getSwRegistration();
      const subscription =
        (await registration.pushManager.getSubscription()) ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const json = subscription.toJSON();
      const endpoint = json.endpoint || subscription.endpoint;
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;

      if (
        typeof endpoint !== 'string' ||
        !endpoint ||
        endpoint.length >= 1000 ||
        !ALLOWED_PUSH_ENDPOINT_RE.test(endpoint) ||
        typeof p256dh !== 'string' ||
        !p256dh ||
        p256dh.length >= 200 ||
        typeof auth !== 'string' ||
        !auth ||
        auth.length >= 100
      ) {
        showMessage('Төхөөрөмжийн мэдэгдлийн хаяг хүчингүй байна.', true);
        return;
      }

      const docId = await sha256Hex(endpoint);
      const subRef = doc(db, 'pushSubs', docId);
      const snap = await getDoc(subRef);

      if (!snap.exists()) {
        await setDoc(subRef, {
          endpoint,
          p256dh,
          auth,
          createdAt: serverTimestamp(),
        });
      }

      setIsSubscribed(true);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        showMessage('Мэдэгдэл хадгалах эрх хүрэлцэхгүй байна.', true);
      } else {
        showMessage('Мэдэгдэл идэвхжүүлэхэд алдаа гарлаа. Дахин оролдоно уу.', true);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const buttonClass =
    variant === 'mobile'
      ? `min-h-[40px] px-4 rounded-xl border text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60 ${
          isSubscribed
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/80'
            : 'bg-white/95 border-light-outline-variant text-light-on-surface hover:bg-white'
        }`
      : `min-h-[40px] px-4 rounded-xl border text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
          isSubscribed
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/80'
            : 'bg-white/95 border-light-outline-variant text-light-on-surface hover:bg-white'
        }`;

  return (
    <div
      className={
        variant === 'mobile'
          ? 'flex flex-col items-center gap-1.5 w-full'
          : 'relative flex flex-col items-end shrink-0'
      }
    >
      <button
        type="button"
        onClick={handleClick}
        disabled={isBusy}
        aria-pressed={isSubscribed}
        className={buttonClass}
      >
        <span>
          {isBusy
            ? 'Уншиж байна...'
            : isSubscribed
            ? 'Мэдэгдэл асаалттай ✓'
            : '🔔 Мэдэгдэл авах'}
        </span>
      </button>

      {statusMessage && (
        <p
          role={isError ? 'alert' : 'status'}
          className={
            variant === 'mobile'
              ? `text-[12px] font-medium text-center leading-snug max-w-[34ch] ${
                  isError ? 'text-rose-700' : 'text-emerald-700'
                }`
              : `absolute top-full right-0 mt-1.5 z-30 bg-white border rounded-xl px-3 py-1.5 shadow-sm text-[12px] font-medium whitespace-nowrap ${
                  isError
                    ? 'border-rose-200 text-rose-700'
                    : 'border-emerald-200 text-emerald-700'
                }`
          }
        >
          {statusMessage}
        </p>
      )}
    </div>
  );
};
