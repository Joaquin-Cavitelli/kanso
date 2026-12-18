# Security Specification — Kanso Poker Multiplayer

## 1. Data Invariants
1. **Authentication Gate**: All reads and writes require an authenticated Firebase session (`request.auth != null`), established silently via Anonymous Auth (`signInAnonymously`) with zero user registration UI.
2. **Room Isolation & Non-Enumerability**: `/rooms` forbids `allow list` so strangers cannot enumerate active rooms. Users may `get` `/rooms/{roomCode}` only by knowing the exact uppercase room code (`^[A-Z0-9]{4,8}$`).
3. **Host Authority on Game State & Secrets**: Only `hostUid` may advance `status`, modify `game`, read/write `/rooms/{roomCode}/secrets/dealer`, or write `/rooms/{roomCode}/hands/{playerUid}`.
4. **Private Hole Cards Isolation**: `/rooms/{roomCode}/hands/{playerUid}` is strictly readable (`get`) only by `playerUid` or the room's `hostUid`. `list` is forbidden on `hands` and `secrets`.
5. **Bounded Members & Identity Integrity**: `memberUids` and `members` on `/rooms/{roomCode}` are strictly bounded (`1..6`). New joiners may only append their own `request.auth.uid` while `status == 'LOBBY'` and `members.size() < 6`, using strict `affectedKeys().hasOnly(...)`.
6. **Action Integrity**: Only current room members (`request.auth.uid in room.memberUids`) can create `/rooms/{roomCode}/actions/{actionId}`, and `incoming().uid` MUST equal `request.auth.uid` and `incoming().roomCode` MUST equal `roomCode`.
7. **Temporal & Structural Integrity**: `createdAt` and `updatedAt` MUST match `request.time`; `createdAt`, `code`, and `startingStack` on rooms are immutable after creation; ghost fields are rejected via `hasAll` + `hasOnly` and `affectedKeys().hasOnly`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated `get` / `create` on `/rooms/K4N9` -> `PERMISSION_DENIED`.
2. Unauthenticated or stranger `list` on `/rooms` -> `PERMISSION_DENIED`.
3. Non-member creating a room with `hostUid` spoofed to another UID -> `PERMISSION_DENIED`.
4. Room creation with ghost field `{ ..., isAdmin: true }` -> `PERMISSION_DENIED`.
5. Oversized `roomCode` ID (> 8 chars or lowercase `'abcd'`) -> `PERMISSION_DENIED`.
6. Non-host member trying to overwrite `game` or `startingStack` on `/rooms/K4N9` -> `PERMISSION_DENIED`.
7. Non-host joining a room whose `status` is already `'PLAYING'` -> `PERMISSION_DENIED`.
8. Non-host joining a full room (`members.size() == 6`) -> `PERMISSION_DENIED`.
9. Player A attempting `get` on `/rooms/K4N9/hands/{playerBUid}` -> `PERMISSION_DENIED`.
10. Non-host player attempting `get` or `write` on `/rooms/K4N9/secrets/dealer` -> `PERMISSION_DENIED`.
11. Non-member or spoofed `uid` creating `/rooms/K4N9/actions/act1` with `uid != request.auth.uid` -> `PERMISSION_DENIED`.
12. Client forging `createdAt` / `updatedAt` to a past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
13. Reading, listing, creating, or updating `/players/{otherUid}` by a different `request.auth.uid` -> `PERMISSION_DENIED`.
14. Equipping a locked cosmetic or title (e.g., `equippedTitleId: 'meijin'` or `equippedChipThemeId: 'shogun'` while `xp < requiredXp`) -> `PERMISSION_DENIED`.
15. Lowering XP or inflating XP in a single update beyond legitimate boundaries (`incoming().xp < existing().xp` or `incoming().xp - existing().xp > 5000`) -> `PERMISSION_DENIED`.

