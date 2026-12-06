import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Public Firebase client config copied from firebase-applet-config.json / src/firebase.ts
export const firebaseConfig = {
  projectId: 'gen-lang-client-0023460383',
  appId: '1:834850480846:web:3ca92b172afbd639b7269f',
  apiKey: 'AIzaSyDCAgdi8Lnwxwhy4mmMm-9jM5J0p_Tigjo',
  authDomain: 'gen-lang-client-0023460383.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-ba6fab4d-e52d-4f12-bdc0-3cf664744210',
  storageBucket: 'gen-lang-client-0023460383.firebasestorage.app',
  messagingSenderId: '834850480846',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db =
  firebaseConfig.firestoreDatabaseId &&
  firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
