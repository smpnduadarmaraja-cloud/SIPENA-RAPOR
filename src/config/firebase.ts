import { deleteApp, getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { getFunctions, type Functions } from 'firebase/functions';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import firebaseConfigJson from '../../firebase-applet-config.json';

const resolvedConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || firebaseConfigJson.firestoreDatabaseId,
};

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(resolvedConfig);

export const db: Firestore = resolvedConfig.firestoreDatabaseId && resolvedConfig.firestoreDatabaseId !== '(default)'
  ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
  : getFirestore(app);

export const auth: Auth = getAuth(app);
export const storage: FirebaseStorage = getStorage(app);
export const functionsClient: Functions = getFunctions(
  app,
  import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || 'asia-southeast2',
);

export const firebaseRuntimeMeta = {
  projectId: resolvedConfig.projectId,
  firestoreDatabaseId: resolvedConfig.firestoreDatabaseId || '(default)',
  storageBucket: resolvedConfig.storageBucket,
  useCloudFunctions: import.meta.env.VITE_USE_CLOUD_FUNCTIONS === 'true',
};

let connectionChecked = false;

export async function testConnection(): Promise<{ connected: boolean; errorMessage?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionChecked = true;
    return { connected: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Koneksi Firestore offline. Periksa konfigurasi Firebase.');
      return { connected: false, errorMessage: 'Koneksi Firestore offline. Periksa jaringan atau konfigurasi proyek Firebase.' };
    }
    connectionChecked = true;
    return { connected: true };
  }
}

export function hasCheckedConnection(): boolean {
  return connectionChecked;
}

/**
 * Membuat instance aplikasi sekunder sementara untuk provisioning akun Email/Password
 * tanpa mengganggu sesi login Administrator yang sedang aktif.
 */
export async function withSecondaryAuth<T>(fn: (secondaryAuth: Auth) => Promise<T>): Promise<T> {
  const secondaryName = `sipena-secondary-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const secondaryApp = initializeApp(resolvedConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    return await fn(secondaryAuth);
  } finally {
    await deleteApp(secondaryApp);
  }
}

export default app;
