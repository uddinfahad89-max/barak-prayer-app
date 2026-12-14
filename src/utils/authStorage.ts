import { UserAccount } from '../types/auth';

const STORAGE_USERS_KEY = 'app_registered_users_v1';
const STORAGE_CURRENT_USER_KEY = 'app_current_user_v1';

async function getFirestoreHelpers() {
  const [{ db }, { doc, getDoc, setDoc, updateDoc }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);
  return { db, doc, getDoc, setDoc, updateDoc };
}

export function getStoredUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getCurrentUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setCurrentUser(user: UserAccount | null): void {
  try {
    if (user) {
      localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
    }
  } catch {
    // ignore
  }
}

/**
 * Register user with Email and mPIN.
 * Saves locally in localStorage and automatically syncs to Firebase Firestore in the cloud.
 */
export async function registerWithEmailAndPin(params: {
  name: string;
  email: string;
  mPin: string;
  phone?: string;
  district?: string;
}): Promise<{ success: boolean; error?: string; user?: UserAccount }> {
  const { name, email, mPin, phone, district } = params;

  const trimmedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();
  const trimmedPin = mPin.trim();

  if (!trimmedName) {
    return { success: false, error: 'দয়া করে আপনার নাম লিখুন (Please enter your name)' };
  }

  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { success: false, error: 'সঠিক ইমেইল এড্রেস প্রদান করুন (Please enter a valid email address)' };
  }

  if (!/^\d{4,6}$/.test(trimmedPin)) {
    return { success: false, error: 'mPIN অবশ্যই ৪ থেকে ৬ সংখ্যার নাম্বার হতে হবে (mPIN must be 4 to 6 digits)' };
  }

  // 1. Check local users
  const existingUsers = getStoredUsers();
  const existingLocal = existingUsers.find((u) => u.email.toLowerCase() === trimmedEmail);
  if (existingLocal) {
    return {
      success: false,
      error: 'এই ইমেইল দিয়ে ইতিমধ্যে একাউন্ট খোলা আছে। দয়া করে লগইন করুন (Email already registered. Please login)',
    };
  }

  // 2. Check cloud Firestore if account already exists
  try {
    const { db, doc, getDoc } = await getFirestoreHelpers();
    const userDocRef = doc(db, 'users', trimmedEmail);
    const cloudDoc = await getDoc(userDocRef);
    if (cloudDoc.exists()) {
      return {
        success: false,
        error: 'এই ইমেইল দিয়ে ইতিমধ্যে ক্লাউডে একাউন্ট রয়েছে। দয়া করে লগইন করুন (Account already exists on cloud. Please login)',
      };
    }
  } catch (err) {
    console.warn('Firebase check offline/warning:', err);
  }

  const newUser: UserAccount = {
    id: `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: trimmedName,
    email: trimmedEmail,
    mPin: trimmedPin,
    phone: phone?.trim() || '',
    district: district?.trim() || 'Karimganj',
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  };

  // 3. Save to localStorage
  const updatedList = [newUser, ...existingUsers];
  try {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(updatedList));
  } catch {
    // ignore
  }
  setCurrentUser(newUser);

  // 4. Sync to Firebase Firestore in the cloud
  try {
    const { db, doc, setDoc } = await getFirestoreHelpers();
    const userDocRef = doc(db, 'users', trimmedEmail);
    await setDoc(
      userDocRef,
      {
        ...newUser,
        syncedAt: new Date().toISOString(),
        firebaseProjectId: 'classic-fashion-pos',
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Firebase sync warning (offline or permissions):', err);
  }

  return { success: true, user: newUser };
}

/**
 * Login user with Email and mPIN.
 * Checks localStorage first, and queries cloud Firestore if logging in on a new device.
 */
export async function loginWithEmailAndPin(
  email: string,
  mPin: string
): Promise<{ success: boolean; error?: string; user?: UserAccount }> {
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedPin = mPin.trim();

  if (!trimmedEmail) {
    return { success: false, error: 'দয়া করে আপনার ইমেইল লিখুন (Please enter your email)' };
  }

  if (!trimmedPin) {
    return { success: false, error: 'দয়া করে আপনার গোপন mPIN লিখুন (Please enter your mPIN)' };
  }

  const users = getStoredUsers();
  let user = users.find((u) => u.email.toLowerCase() === trimmedEmail);

  // If not found in localStorage, fetch from cloud Firestore (cross-device login)
  if (!user) {
    try {
      const { db, doc, getDoc } = await getFirestoreHelpers();
      const userDocRef = doc(db, 'users', trimmedEmail);
      const cloudSnap = await getDoc(userDocRef);
      if (cloudSnap.exists()) {
        const cloudData = cloudSnap.data() as UserAccount;
        user = {
          id: cloudData.id || `user_${Date.now()}`,
          name: cloudData.name,
          email: cloudData.email,
          mPin: cloudData.mPin,
          phone: cloudData.phone || '',
          district: cloudData.district || 'Karimganj',
          createdAt: cloudData.createdAt || new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
        };
        // Cache to localStorage
        const mergedList = [user, ...users.filter((u) => u.email.toLowerCase() !== trimmedEmail)];
        localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(mergedList));
      }
    } catch (err) {
      console.warn('Firebase cloud fetch warning:', err);
    }
  }

  if (!user) {
    return {
      success: false,
      error: 'এই ইমেইলে কোনো একাউন্ট পাওয়া যায়নি। দয়া করে সাইন আপ করুন (No account found with this email. Please sign up)',
    };
  }

  if (user.mPin !== trimmedPin) {
    return {
      success: false,
      error: 'ভুল mPIN! দয়া করে সঠিক mPIN লিখুন (Incorrect mPIN. Please try again)',
    };
  }

  const updatedUser: UserAccount = {
    ...user,
    lastLoginAt: new Date().toISOString(),
  };

  const updatedList = users.map((u) => (u.id === user?.id ? updatedUser : u));
  try {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(updatedList));
  } catch {
    // ignore
  }

  setCurrentUser(updatedUser);

  // Background update on Firebase Firestore
  try {
    const { db, doc, updateDoc } = await getFirestoreHelpers();
    const userDocRef = doc(db, 'users', trimmedEmail);
    updateDoc(userDocRef, {
      lastLoginAt: updatedUser.lastLoginAt,
    }).catch(() => {
      // ignore
    });
  } catch {
    // ignore
  }

  return { success: true, user: updatedUser };
}

/**
 * Update user mPIN (Forgot PIN / Reset).
 * Synchronizes new PIN both locally and in Firebase Firestore.
 */
export async function updateUserPin(
  email: string,
  newPin: string
): Promise<{ success: boolean; error?: string }> {
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedPin = newPin.trim();

  if (!/^\d{4,6}$/.test(trimmedPin)) {
    return { success: false, error: 'নতুন mPIN অবশ্যই ৪ থেকে ৬ সংখ্যার হতে হবে (New mPIN must be 4 to 6 digits)' };
  }

  const users = getStoredUsers();
  const userIndex = users.findIndex((u) => u.email.toLowerCase() === trimmedEmail);

  if (userIndex !== -1) {
    users[userIndex].mPin = trimmedPin;
    try {
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    } catch {
      // ignore
    }
  }

  const current = getCurrentUser();
  if (current && current.email.toLowerCase() === trimmedEmail) {
    current.mPin = trimmedPin;
    setCurrentUser(current);
  }

  // Update in Firebase Firestore
  try {
    const { db, doc, updateDoc } = await getFirestoreHelpers();
    const userDocRef = doc(db, 'users', trimmedEmail);
    await updateDoc(userDocRef, {
      mPin: trimmedPin,
      pinUpdatedAt: new Date().toISOString(),
    });
    return { success: true };
  } catch (err) {
    console.warn('Firebase PIN update error:', err);
    // If updated locally, still allow success
    if (userIndex !== -1) {
      return { success: true };
    }
    return { success: false, error: 'একাউন্ট পাওয়া যায়নি (User account not found)' };
  }
}

export function logoutUser(): void {
  setCurrentUser(null);
}
