import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  mergeProgressionStates,
  ProgressionState,
  sanitizeProgressionState,
  saveProgressionState,
} from './progression';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefined(val);
      }
    }
    return result as T;
  }
  return value;
}

/**
 * Syncs local progression with Firestore `/players/{uid}` when an authenticated Firebase user exists.
 * Fails gracefully offline so solo mode never blocks on network availability.
 */
export async function syncProgressionWithCloud(
  localState: ProgressionState
): Promise<ProgressionState | null> {
  const user = auth.currentUser;
  if (!user) return null;

  const ref = doc(db, 'players', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const cleanLocal = sanitizeProgressionState(localState);
      await setDoc(ref, {
        uid: user.uid,
        ...stripUndefined(cleanLocal),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return cleanLocal;
    }

    const remoteData = snap.data();
    const merged = mergeProgressionStates(localState, remoteData);
    saveProgressionState(merged);

    if (
      merged.xp > Number(remoteData.xp ?? 0) ||
      merged.equippedTitleId !== remoteData.equippedTitleId ||
      merged.equippedChipThemeId !== remoteData.equippedChipThemeId ||
      merged.equippedCardBackThemeId !== remoteData.equippedCardBackThemeId ||
      merged.equippedCardFrontThemeId !== remoteData.equippedCardFrontThemeId
    ) {
      await updateDoc(ref, {
        ...stripUndefined(merged),
        updatedAt: serverTimestamp(),
      });
    }

    return merged;
  } catch {
    return null;
  }
}

export async function pushProgressionToCloud(state: ProgressionState): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const clean = sanitizeProgressionState(state);
  const ref = doc(db, 'players', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        ...stripUndefined(clean),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const merged = mergeProgressionStates(clean, snap.data());
      await updateDoc(ref, {
        ...stripUndefined(merged),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking background sync: local storage keeps authoritative backup
  }
}
