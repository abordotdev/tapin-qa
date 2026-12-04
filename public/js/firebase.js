// Firebase sign-in, and nothing else — all data goes through rest.js.
//
// The SDK files are served from our own domain (public/vendor/) rather than
// gstatic.com, because blockers that cut Google-owned hosts otherwise stop the
// panel from loading at all. They are the official Apache-2.0 builds, version
// 12.18.0, with the one absolute import inside firebase-auth.js pointed at the
// local copy.
//
// Persistence is pinned to localStorage. The default is IndexedDB, and privacy
// extensions can leave IndexedDB hanging rather than failing, which freezes the
// panel on "just a moment" with no error to show.
//
// The config below is not a secret. It ships to every browser that opens the
// site; access is guarded by firestore.rules.

import { initializeApp } from '/vendor/firebase-app.js';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  initializeAuth,
} from '/vendor/firebase-auth.js';

const firebaseConfig = {
  apiKey: '', // removed from the public copy; set your own Firebase web config
  authDomain: 'tapin-studio.firebaseapp.com',
  projectId: 'tapin-studio',
  storageBucket: 'tapin-studio.firebasestorage.app',
  messagingSenderId: '',
  appId: '',
};

export const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: browserLocalPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
