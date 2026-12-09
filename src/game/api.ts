import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  calculateMaxHp,
  DEFAULT_CAT_APPEARANCE,
  getExpNeeded,
  getInitialPlayerStats,
} from './gameState';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { AuthUser, CatAccessoryId, CatAppearance, CatBreedId, PlayerStats } from './types';

export interface AuthSessionResponse {
  user: AuthUser;
  hasCustomized: boolean;
  appearance: CatAppearance;
  stats: PlayerStats;
}

export const SUPREME_ADMIN_EMAIL = 'ngandres92@gmail.com';

export function isSupremeAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === SUPREME_ADMIN_EMAIL);
}

const VALID_BREEDS: CatBreedId[] = ['bombay', 'maine_coon', 'siamese', 'sphynx', 'persian'];
const VALID_ACCESSORIES: CatAccessoryId[] = ['none', 'cloak', 'crown', 'visor', 'scarf', 'horns', 'halo'];

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(val.trim())) {
    return val.trim().slice(0, 16);
  }
  return fallback;
}

export function sanitizeAppearance(raw?: Partial<CatAppearance> | null): CatAppearance {
  const breed = raw?.breed && VALID_BREEDS.includes(raw.breed) ? raw.breed : DEFAULT_CAT_APPEARANCE.breed;
  const accessory =
    raw?.accessory && VALID_ACCESSORIES.includes(raw.accessory)
      ? raw.accessory
      : DEFAULT_CAT_APPEARANCE.accessory;

  return {
    breed,
    furColor: sanitizeHex(raw?.furColor, DEFAULT_CAT_APPEARANCE.furColor),
    furSecondaryColor: sanitizeHex(raw?.furSecondaryColor, DEFAULT_CAT_APPEARANCE.furSecondaryColor),
    eyeColor: sanitizeHex(raw?.eyeColor, DEFAULT_CAT_APPEARANCE.eyeColor),
    accessory,
  };
}

export function sanitizeStats(raw: PlayerStats, appearance: CatAppearance, hasCustomized: boolean): PlayerStats {
  const base = getInitialPlayerStats();
  const level = Math.max(1, Math.min(100, Math.floor(Number(raw.level) || 1)));
  const armorId = String(raw.equippedArmor || base.equippedArmor).slice(0, 64);
  const maxHp = Math.max(1, Math.min(100000, calculateMaxHp(level, armorId)));
  const hp = Math.max(0, Math.min(maxHp, Math.round(Number(raw.hp ?? maxHp))));

  const ownedWeapons = Array.isArray(raw.ownedWeapons) && raw.ownedWeapons.length > 0
    ? raw.ownedWeapons.slice(0, 20).map((w) => String(w).slice(0, 64))
    : [...base.ownedWeapons];

  const ownedArmors = Array.isArray(raw.ownedArmors) && raw.ownedArmors.length > 0
    ? raw.ownedArmors.slice(0, 20).map((a) => String(a).slice(0, 64))
    : [...base.ownedArmors];

  const completedLevels: Record<number, { stars: number; highscore: number }> = {};
  if (raw.completedLevels && typeof raw.completedLevels === 'object') {
    for (const [k, v] of Object.entries(raw.completedLevels).slice(0, 55)) {
      const lvlNum = Number(k);
      if (Number.isFinite(lvlNum) && v && typeof v === 'object') {
        completedLevels[lvlNum] = {
          stars: Math.max(0, Math.min(3, Number((v as { stars?: number }).stars) || 0)),
          highscore: Math.max(0, Number((v as { highscore?: number }).highscore) || 0),
        };
      }
    }
  }

  const weaponEnchantments: Record<string, string> = {};
  if (raw.weaponEnchantments && typeof raw.weaponEnchantments === 'object') {
    for (const [k, v] of Object.entries(raw.weaponEnchantments).slice(0, 20)) {
      const keyStr = String(k).slice(0, 64);
      const valStr = String(v).trim();
      if (/^(flama|hielo|recarga|tormenta|vampirismo|perforacion)_[123]$/.test(valStr)) {
        weaponEnchantments[keyStr] = valStr;
      }
    }
  }

  return {
    level,
    currentExp: Math.max(0, Math.floor(Number(raw.currentExp) || 0)),
    expToNext: Math.max(1, Math.floor(Number(raw.expToNext) || getExpNeeded(level))),
    maxHp,
    hp,
    stamina: Math.max(0, Math.min(1000, Number(raw.stamina ?? 100))),
    gold: Math.max(0, Math.min(100000000, Math.floor(Number(raw.gold) || 0))),
    souls: Math.max(0, Math.min(100000000, Math.floor(Number(raw.souls) || 0))),
    equippedWeapon: String(raw.equippedWeapon || base.equippedWeapon).slice(0, 64),
    weaponUpgrades: raw.weaponUpgrades && typeof raw.weaponUpgrades === 'object' ? raw.weaponUpgrades : base.weaponUpgrades,
    weaponEnchantments,
    ownedWeapons,
    equippedArmor: armorId,
    ownedArmors,
    potions: {
      regen: Math.max(0, Math.floor(Number(raw.potions?.regen) || 0)),
      frenzy: Math.max(0, Math.floor(Number(raw.potions?.frenzy) || 0)),
      agility: Math.max(0, Math.floor(Number(raw.potions?.agility) || 0)),
    },
    skill1: String(raw.skill1 || base.skill1).slice(0, 32),
    skill2: String(raw.skill2 || base.skill2).slice(0, 32),
    activeSkillCooldowns: {},
    activeBuffs: base.activeBuffs,
    statusEffects: base.statusEffects,
    highestWorld: Math.max(1, Math.min(5, Math.floor(Number(raw.highestWorld) || 1))),
    highestLevel: Math.max(1, Math.min(50, Math.floor(Number(raw.highestLevel) || 1))),
    completedLevels,
    heroicModeUnlocked: Boolean(raw.heroicModeUnlocked),
    isHeroicMode: Boolean(raw.isHeroicMode),
    hasCustomized,
    appearance,
  };
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/email-already-in-use') {
    return 'Este correo electrónico ya está registrado.';
  }
  if (code === 'auth/invalid-email') {
    return 'El formato del correo electrónico no es válido.';
  }
  if (code === 'auth/weak-password') {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Correo o contraseña incorrectos.';
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return 'El proveedor Correo/Contraseña no está habilitado aún en Firebase Console (Authentication -> Sign-in method -> Correo electrónico/contraseña). También puedes usar "Entrar con Google".';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Se cerró la ventana de inicio de sesión antes de completar.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.';
  }
  return err instanceof Error ? err.message : 'Error de autenticación en Firebase.';
}

function sanitizeUsernameCandidate(raw: string, uidSuffix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, '_').replace(/_+/g, '_').slice(0, 18);
  const base = cleaned.length >= 3 ? cleaned : `Tartaro_${uidSuffix.slice(0, 5)}`;
  return base.slice(0, 24);
}

async function ensureUserProfileDocs(
  firebaseUser: User,
  desiredUsername?: string
): Promise<AuthSessionResponse> {
  const userDocPath = `users/${firebaseUser.uid}`;
  const privateDocPath = `users/${firebaseUser.uid}/private/info`;

  let snap;
  try {
    snap = await getDoc(doc(db, 'users', firebaseUser.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userDocPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    const appearance = sanitizeAppearance(data.appearance);
    const hasCustomized = Boolean(data.hasCustomized);
    const stats = sanitizeStats(data.stats as PlayerStats, appearance, hasCustomized);
    const username = String(data.username || firebaseUser.displayName || 'Tartaro');
    return {
      user: {
        id: firebaseUser.uid,
        email: firebaseUser.email || '',
        username,
        isNewAccount: !hasCustomized && stats.highestLevel <= 1,
        isSupremeAdmin: isSupremeAdminEmail(firebaseUser.email),
      },
      hasCustomized,
      appearance,
      stats,
    };
  }

  // Provision brand-new user profile + private PII doc + username claim
  const baseUsername = desiredUsername
    ? desiredUsername
    : sanitizeUsernameCandidate(
        firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Tartaro',
        firebaseUser.uid
      );

  let finalUsername = baseUsername;
  const key = finalUsername.toLowerCase();
  let existingClaim;
  try {
    existingClaim = await getDoc(doc(db, 'usernames', key));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `usernames/${key}`);
  }

  if (existingClaim.exists() && existingClaim.data()?.uid !== firebaseUser.uid) {
    if (desiredUsername) {
      throw new Error('USERNAME_TAKEN');
    }
    finalUsername = `${baseUsername.slice(0, 18)}_${firebaseUser.uid.slice(0, 5)}`;
  }

  const appearance = sanitizeAppearance(DEFAULT_CAT_APPEARANCE);
  const stats = sanitizeStats(getInitialPlayerStats(), appearance, false);
  const finalKey = finalUsername.toLowerCase();

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'usernames', finalKey), {
      uid: firebaseUser.uid,
      username: finalUsername,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', firebaseUser.uid), {
      uid: firebaseUser.uid,
      username: finalUsername,
      hasCustomized: false,
      appearance,
      stats,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', firebaseUser.uid, 'private', 'info'), {
      uid: firebaseUser.uid,
      email: (firebaseUser.email || '').slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${userDocPath} & ${privateDocPath}`);
  }

  return {
    user: {
      id: firebaseUser.uid,
      email: firebaseUser.email || '',
      username: finalUsername,
      isNewAccount: true,
      isSupremeAdmin: isSupremeAdminEmail(firebaseUser.email),
    },
    hasCustomized: false,
    appearance,
    stats,
  };
}

export async function registerAccount(payload: {
  email: string;
  username: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const email = payload.email.trim().toLowerCase();
  const username = payload.username.trim();
  const password = payload.password;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
    throw new Error('El username debe tener entre 3 y 24 caracteres (letras, números o _).');
  }
  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }

  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, password);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }

  try {
    await updateProfile(cred.user, { displayName: username });
    return await ensureUserProfileDocs(cred.user, username);
  } catch (err) {
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      try {
        await deleteUser(cred.user);
      } catch {
        // ignore rollback cleanup failure
      }
      throw new Error('Ese nombre de usuario ya está en uso. Elige otro.');
    }
    throw err;
  }
}

export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const email = payload.email.trim().toLowerCase();
  const password = payload.password;

  if (!email || !password) {
    throw new Error('Ingresa tu correo electrónico y contraseña.');
  }

  let cred;
  try {
    cred = await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }

  return await ensureUserProfileDocs(cred.user);
}

export async function loginWithGoogle(): Promise<AuthSessionResponse> {
  let cred;
  try {
    const provider = new GoogleAuthProvider();
    cred = await signInWithPopup(auth, provider);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
  return await ensureUserProfileDocs(cred.user);
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}

export async function saveProgressToDatabase(payload: {
  stats: PlayerStats;
  appearance: CatAppearance;
  hasCustomized: boolean;
}): Promise<{ ok: boolean }> {
  const user = auth.currentUser;
  if (!user) return { ok: false };

  const cleanAppearance = sanitizeAppearance(payload.appearance);
  const cleanStats = sanitizeStats(payload.stats, cleanAppearance, payload.hasCustomized);
  const path = `users/${user.uid}`;

  try {
    await updateDoc(doc(db, 'users', user.uid), {
      stats: cleanStats,
      appearance: cleanAppearance,
      hasCustomized: payload.hasCustomized,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeToAuthSession(
  onSession: (session: AuthSessionResponse | null) => void
): () => void {
  let unsubDoc: (() => void) | null = null;

  const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
    if (unsubDoc) {
      unsubDoc();
      unsubDoc = null;
    }

    if (!firebaseUser) {
      onSession(null);
      return;
    }

    const userPath = `users/${firebaseUser.uid}`;
    unsubDoc = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const appearance = sanitizeAppearance(data.appearance);
        const hasCustomized = Boolean(data.hasCustomized);
        const stats = sanitizeStats(data.stats as PlayerStats, appearance, hasCustomized);
        const username = String(data.username || firebaseUser.displayName || 'Tartaro');
        onSession({
          user: {
            id: firebaseUser.uid,
            email: firebaseUser.email || '',
            username,
            isNewAccount: !hasCustomized && stats.highestLevel <= 1,
            isSupremeAdmin: isSupremeAdminEmail(firebaseUser.email),
          },
          hasCustomized,
          appearance,
          stats,
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
  });

  return () => {
    unsubAuth();
    if (unsubDoc) unsubDoc();
  };
}

export function getAuthProviderInfo(): {
  hasPassword: boolean;
  hasGoogle: boolean;
  emailVerified: boolean;
} {
  const user = auth.currentUser;
  if (!user) {
    return { hasPassword: false, hasGoogle: false, emailVerified: false };
  }
  const providers = user.providerData || [];
  return {
    hasPassword: providers.some((p) => p.providerId === 'password'),
    hasGoogle: providers.some((p) => p.providerId === 'google.com'),
    emailVerified: Boolean(user.emailVerified),
  };
}

export async function changeUsername(rawUsername: string): Promise<{ username: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión para cambiar tu nombre de usuario.');
  }

  const newUsername = rawUsername.trim();
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(newUsername)) {
    throw new Error('El nombre de usuario debe tener entre 3 y 24 caracteres (letras, números o _).');
  }

  const userPath = `users/${user.uid}`;
  let userSnap;
  try {
    userSnap = await getDoc(doc(db, 'users', user.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const oldUsername = userSnap.exists()
    ? String(userSnap.data()?.username || user.displayName || '')
    : String(user.displayName || '');

  if (oldUsername === newUsername) {
    return { username: newUsername };
  }

  const oldKey = oldUsername.trim().toLowerCase();
  const newKey = newUsername.toLowerCase();

  let newClaimSnap;
  if (newKey !== oldKey) {
    try {
      newClaimSnap = await getDoc(doc(db, 'usernames', newKey));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `usernames/${newKey}`);
    }
    if (newClaimSnap.exists() && newClaimSnap.data()?.uid !== user.uid) {
      throw new Error('Ese nombre de usuario ya está en uso. Elige otro.');
    }
  }

  let oldClaimOwned = false;
  if (oldKey && oldKey !== newKey && /^[a-zA-Z0-9_]+$/.test(oldKey)) {
    try {
      const oldClaimSnap = await getDoc(doc(db, 'usernames', oldKey));
      oldClaimOwned = oldClaimSnap.exists() && oldClaimSnap.data()?.uid === user.uid;
    } catch {
      oldClaimOwned = false;
    }
  }

  try {
    const batch = writeBatch(db);
    if (oldClaimOwned) {
      batch.delete(doc(db, 'usernames', oldKey));
    }
    if (newKey !== oldKey) {
      batch.set(doc(db, 'usernames', newKey), {
        uid: user.uid,
        username: newUsername,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', user.uid), {
      username: newUsername,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  try {
    await updateProfile(user, { displayName: newUsername });
  } catch {
    // Firestore profile is already updated
  }

  return { username: newUsername };
}

export async function changeAccountPassword(payload: {
  currentPassword?: string;
  newPassword: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Debes iniciar sesión con una cuenta válida para cambiar la contraseña.');
  }

  const newPassword = payload.newPassword;
  if (newPassword.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  const { hasPassword } = getAuthProviderInfo();

  if (hasPassword) {
    const currentPassword = payload.currentPassword || '';
    if (!currentPassword) {
      throw new Error('Ingresa tu contraseña actual para confirmar el cambio.');
    }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        throw new Error('La contraseña actual es incorrecta.');
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error('Por seguridad, cierra sesión e inicia sesión de nuevo antes de cambiar tu contraseña.');
      }
      throw new Error(mapFirebaseAuthError(err));
    }
    return;
  }

  // Google-only user: link an Email/Password credential to their Firebase Auth account
  const credential = EmailAuthProvider.credential(user.email, newPassword);
  try {
    await linkWithCredential(user, credential);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/requires-recent-login') {
      try {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
        await linkWithCredential(user, credential);
        return;
      } catch (reauthErr) {
        throw new Error(mapFirebaseAuthError(reauthErr));
      }
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function verifyAdminCode(code: string): Promise<{ ok: boolean; adminToken: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión primero.');
  }
  if (!isSupremeAdminEmail(user.email)) {
    throw new Error('Solo el Admin Supremo tiene acceso a este modo.');
  }

  const idToken = await user.getIdToken();
  const resp = await fetch('/api/admin/unlock', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ code: code.trim() }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    adminToken?: string;
    error?: string;
  };
  if (!resp.ok || !data.ok || !data.adminToken) {
    throw new Error(data.error || 'No se pudo activar el Modo Administrador.');
  }
  return { ok: true, adminToken: data.adminToken };
}

export async function sendVerificationEmailToCurrentUser(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión primero.');
  }
  await sendEmailVerification(user);
}

export interface AdminPlayerSummary {
  uid: string;
  username: string;
  level: number;
  highestLevel: number;
  gold: number;
  souls: number;
}

export async function listAllPlayersForAdmin(): Promise<AdminPlayerSummary[]> {
  const user = auth.currentUser;
  if (!user || !isSupremeAdminEmail(user.email)) {
    throw new Error('Acceso restringido al Admin Supremo.');
  }
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const st = (data.stats || {}) as Partial<PlayerStats>;
      return {
        uid: String(data.uid || d.id),
        username: String(data.username || 'Sin nombre'),
        level: Number(st.level || 1),
        highestLevel: Number(st.highestLevel || 1),
        gold: Number(st.gold || 0),
        souls: Number(st.souls || 0),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
