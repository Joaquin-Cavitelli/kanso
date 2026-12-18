/**
 * Phase 0 Security Specification Test Suite (Dirty Dozen Verification)
 * Verifies all 12 adversarial payloads against Firestore rules invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read/create on room',
    operation: 'create',
    path: '/rooms/K4N9',
    authUid: null,
    payload: { code: 'K4N9', hostUid: 'anon1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Enumeration via list on /rooms',
    operation: 'list',
    path: '/rooms',
    authUid: 'user-a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Spoofed hostUid during room create',
    operation: 'create',
    path: '/rooms/K4N9',
    authUid: 'user-a',
    payload: {
      code: 'K4N9',
      hostUid: 'user-victim',
      status: 'LOBBY',
      startingStack: 1000,
      memberUids: ['user-a'],
      members: [{ uid: 'user-a', seatIndex: 0, name: 'Ana', initial: 'A', connected: true, isHost: true, chips: 1000 }],
      game: null,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow ghost field isAdmin on room create',
    operation: 'create',
    path: '/rooms/K4N9',
    authUid: 'user-a',
    payload: {
      code: 'K4N9',
      hostUid: 'user-a',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Invalid lowercase/long roomCode path ID',
    operation: 'create',
    path: '/rooms/invalid_long_room_id',
    authUid: 'user-a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Non-host attempting to mutate game state',
    operation: 'update',
    path: '/rooms/K4N9',
    authUid: 'user-b',
    payload: { game: { pot: 999999 } },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Joining a room already in PLAYING status',
    operation: 'update',
    path: '/rooms/K4N9',
    authUid: 'user-c',
    payload: { memberUids: ['user-a', 'user-b', 'user-c'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Joining a full room (> 6 members)',
    operation: 'update',
    path: '/rooms/K4N9',
    authUid: 'user-7',
    payload: { memberUids: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'user-7'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Reading opponent private hole cards',
    operation: 'get',
    path: '/rooms/K4N9/hands/user-b',
    authUid: 'user-a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-host reading host dealer secret deck',
    operation: 'get',
    path: '/rooms/K4N9/secrets/dealer',
    authUid: 'user-b',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Spoofing another player UID in room action',
    operation: 'create',
    path: '/rooms/K4N9/actions/act1',
    authUid: 'user-b',
    payload: { uid: 'user-a', roomCode: 'K4N9', seatIndex: 0, type: 'fold' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Forging past client timestamp instead of request.time',
    operation: 'create',
    path: '/rooms/K4N9/actions/act2',
    authUid: 'user-b',
    payload: { uid: 'user-b', roomCode: 'K4N9', seatIndex: 1, type: 'call', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Reading another player progression document',
    operation: 'get',
    path: '/players/user-b',
    authUid: 'user-a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Listing /players collection',
    operation: 'list',
    path: '/players',
    authUid: 'user-a',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Equipping locked Shogun chip theme at 0 XP',
    operation: 'create',
    path: '/players/user-a',
    authUid: 'user-a',
    payload: {
      uid: 'user-a',
      version: 1,
      xp: 0,
      equippedTitleId: 'deshi',
      equippedChipThemeId: 'shogun',
      equippedCardBackThemeId: 'kanso',
      equippedCardFrontThemeId: 'kanso',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Inflating XP in single update above safety bound',
    operation: 'update',
    path: '/players/user-a',
    authUid: 'user-a',
    payload: { xp: 999999 },
    expected: 'PERMISSION_DENIED',
  },
];
