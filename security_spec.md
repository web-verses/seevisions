# VESPERA Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`private`, `preferences`, `saves`, `endings`) belongs strictly to the verified authenticated user whose `request.auth.uid == userId`.
2. Verified email (`request.auth.token.email_verified == true`) is required on all writes; guest/unauthenticated access is denied in Firestore and handled locally via `localStorage`.
3. Subcollection documents (`private/account`, `preferences/reader`, `saves/{storyId}`, `endings/{storyId}`) require the parent `/users/{userId}` profile document to exist on create (Master Gate) and enforce immutable ownership (`uid`/`userId`), path ID binding (`storyId == incoming().storyId`), and strict `request.time` timestamps (`createdAt` immutable, `updatedAt == request.time`).
4. PII (`email`) is isolated inside `/users/{userId}/private/account` and never placed on `/users/{userId}`.
5. Every string, map, and array enforces strict size limits to prevent resource exhaustion attacks, and blanket collection listing on `/users` is disabled.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write** on `/users/{uid}` -> denied (`request.auth == null`).
2. **Unverified email write** (`email_verified: false`) on `/users/{uid}` -> denied.
3. **Cross-user profile read or update** (`auth.uid != userId`) -> denied.
4. **Users collection scrape (`list` on `/users`)** -> denied (`allow list: if false`).
5. **Cross-user subcollection read/list** (`auth.uid != userId` on `saves`/`endings`/`private`/`preferences`) -> denied.
6. **Shadow/Ghost field injection on create** (e.g., `role: 'admin'`, `isAdmin: true`) -> denied by `keys().hasOnly(...)`.
7. **Shadow/Ghost field injection on update** -> denied by `affectedKeys().hasOnly(...)`.
8. **Ownership spoofing** (`incoming().uid != request.auth.uid` or `incoming().userId != request.auth.uid`) -> denied.
9. **Path/Payload ID mismatch** (`saves/{storyId}` where `incoming().storyId != storyId`) -> denied.
10. **Client-forged timestamps** (`createdAt != request.time` or `updatedAt != request.time` or mutating `createdAt` on update) -> denied.
11. **Oversized/Poisoned string or array** (`displayName.size() > 80`, `wishlistStoryIds.size() > 50`, invalid ID pattern in `{storyId}`) -> denied.
12. **Orphaned subcollection create** (creating `/users/{uid}/saves/embers-of-aurelia` before `/users/{uid}` exists) -> denied by Master Gate `exists(...)`.

## 3. Multiplayer 3D Drive Invariants (`/driveRooms`)
1. Only verified authenticated users (`isVerifiedUser()`) can read or write multiplayer rooms, peers, or WebRTC signals; zero PII (`email`, etc.) is stored in `/driveRooms`.
2. `/driveRooms` `list` is restricted strictly to `resource.data.isPublic == true` so private invite-code rooms cannot be scraped.
3. `/driveRooms/{roomId}/peers/{peerId}` requires the parent room (`hasParentRoom(roomId)`) on create, enforces `ownerUid == request.auth.uid`, and allows mutations/deletes strictly by the owning `ownerUid` with bounded coordinates/strings and server `request.time`.
4. `/driveRooms/{roomId}/signals/{signalId}` is immutable (`allow update: if false`), requires both `fromPeerId` (owned by `request.auth.uid`) and `toPeerId` (owned by `recipientUid`) to exist in the room, and restricts `get`/`list`/`delete` strictly to `senderUid == request.auth.uid || recipientUid == request.auth.uid`.

## 4. Dual Wallet & Locked Joint Savings Invariants (`/users/{userId}/wallet/main`)
1. Only verified authenticated owner (`isVerifiedUser() && isOwner(userId)`) can read/create/update `/users/{userId}/wallet/main`; listing and deletion (`allow list: if false`, `allow delete: if false`) are denied so locked vault balances cannot be wiped.
2. Separate `onlineBalance` and `storyBalance` numeric fields are strictly bounded (`0 <= val <= 100000000`), and `activeMode` must be `'online'` or `'story'`.
3. Taleel & Iris Joint Savings (`jointSavings`, `jointContributedOnline`, `jointContributedStory`) enforces monotonic non-decreasing updates (`incoming().jointSavings >= existing().jointSavings`, etc.) so deposited money can never be withdrawn via client tampering, with `jointGoal >= 10000`.

## 5. Published World Builder Layout Invariants (`/worldLayouts/{layoutId}`)
1. Public read (`allow get`) is scoped strictly to `layoutId == 'default'` so every player (including guests) automatically spawns into the creator-published city layout, while collection scraping (`allow list: if false`) and non-default layout reads remain blocked.
2. Zero PII (`email`, etc.) is ever stored in `/worldLayouts/default` (only `updatedByUid`, `updatedByName` display label, version counter, and geometry transforms/placements/road specs).
3. All writes (`create`, `update`, `delete`) require `isAdmin()`: both `request.auth != null`, `request.auth.token.email_verified == true`, AND `request.auth.token.email in ['jamesboom9o1@gmail.com', 'speakerboom166@gmail.com']`.
4. Strict bounds prevent payload bloat or DoS: `removedIds.size() <= 300`, `overrides.keys().size() <= 200`, `placedItems.size() <= 300`, `customRoads.size() <= 200`, immutable `layoutId`/`createdAt`, and server `request.time`.
5. **WorldLayout Dirty Dozen**:
   - Unverified admin email spoof (`email_verified: false`) -> rejected by `isAdmin()`.
   - Non-admin verified user write -> rejected by `isAdmin()`.
   - Collection `list` scrape on `/worldLayouts` -> rejected (`allow list: if false`).
   - Ghost field (`isApproved: true`) or `JSON.stringify` blob spoofing -> rejected by `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)` + type checks.
   - Oversized arrays (`placedItems.size() > 300`) or invalid `layoutId != 'default'` -> rejected.

## 6. Shared TV Video Library Invariants (`/sharedVideos/{videoId}`)
1. Public read (`allow get, list: if true;`) allows all players (including guests) to browse and play videos saved for everyone on the Room 114 Smart TV; zero PII (`email`, etc.) is stored.
2. Creating a shared video record requires `isVerifiedUser()`, `isValidId(videoId)`, `incoming().uploadedByUid == request.auth.uid`, strict size/field bounds (`title <= 80`, `videoUrl <= 500`, `sizeBytes <= 104857600`), and server `request.time`.
3. Updates/Deletes are strictly scoped to the creator (`existing().uploadedByUid == request.auth.uid`) or `isAdmin()`, keeping `videoId`, `uploadedByUid`, and `createdAt` immutable.

## 7. Studio Clothing & Accessories Invariants (`/studioItems/{itemId}` and `/studioItems/{itemId}/chunks/{chunkId}`)
1. Public read (`allow get, list: if true;` / `resource.data.itemId == itemId`) allows all 3D Drive players (including guests on static hosting) to load published custom clothes and accessories in Neon Threads Boutique; zero PII (`email`, etc.) is stored.
2. Creating a `/studioItems/{itemId}` document requires `isVerifiedUser()`, `isValidId(itemId)`, `incoming().uploadedByUid == request.auth.uid`, strict key allowlists (`hasAll`/`hasOnly`), nested map checks (`boneLocalTransform`, `modelLocalTransform`, `hideParts`), bounded numbers/strings (`name <= 60`, `sizeBytes 1..36700160`, `chunkCount 0..100`), and server `request.time`.
3. Subcollection `/studioItems/{itemId}/chunks/{chunkId}` stores base64-encoded binary GLB slices (`<= 750000` chars per doc, immutable `allow update: if false`), gated on Master Gate `hasParentStudioItem(itemId)` and creator/admin ownership (`isStudioItemOwnerOrAdmin(itemId)`) for `create` and `delete`.
4. **StudioItems Dirty Dozen**:
   - Unauthenticated / unverified write to `/studioItems/{id}` or `/chunks/{cid}` -> rejected (`isVerifiedUser()`).
   - Shadow/Ghost field injection (`isFeatured: true`) -> rejected (`keys().hasOnly(...)`).
   - Ownership spoofing (`uploadedByUid != request.auth.uid`) -> rejected.
   - Orphaned chunk write without existing parent `/studioItems/{itemId}` -> rejected by Master Gate `exists(...)`.
   - Oversized GLB chunk string (`data.size() > 750000`) -> rejected.
   - Non-owner mutating or deleting another creator's item/chunks -> rejected.

## 8. User Wardrobe Sync Invariants (`/users/{userId}/wardrobe/{docId}`)
1. Only verified authenticated owner (`isVerifiedUser() && isOwner(userId)`) can read/create/update/delete `/users/{userId}/wardrobe/main`; `allow list: if false`.
2. Requires parent `/users/{userId}` document (`hasParentUser(userId)`), strict schema validation (`isValidUserWardrobe`), and bounded arrays (`ownedStudioItems <= 120`, `equippedStudioItems <= 40`).

## 9. Shared Radio Song Library Invariants (`/sharedSongs/{songId}`)
1. Public read (`allow get, list: if true;`) allows all players (including guests) to browse and play songs published for everyone on the Asset Manager and 3D Drive Car Radio; zero PII (`email`, etc.) is stored.
2. Creating a shared song record requires `isVerifiedUser()`, `isValidId(songId)`, `incoming().uploadedByUid == request.auth.uid`, strict key allowlists (`hasAll`/`hasOnly`), bounded fields (`title <= 80`, `artist <= 60`, `stationId in ['community', 'hiphop']`, `songUrl <= 500`, `sizeBytes <= 52428800`), and server `request.time`.
3. Updates/Deletes are strictly scoped to the creator (`existing().uploadedByUid == request.auth.uid`) or `isAdmin()`, keeping `songId`, `uploadedByUid`, and `createdAt` immutable.

## 10. Shared Vehicle & Dealership Library Invariants (`/sharedVehicles/{vehicleId}`)
1. Public read (`allow get, list: if true;`) allows all 3D Drive players (including guests) to inspect, test drive, and purchase community vehicles displayed in the multi-brand dealerships; zero PII (`email`, etc.) is stored.
2. Creating a shared vehicle record requires `isVerifiedUser()`, `isValidId(vehicleId)`, `incoming().uploadedByUid == request.auth.uid`, strict key allowlists (`hasAll`/`hasOnly`), bounded fields (`name <= 80`, `brand <= 48`, `dealershipId in ['dealer_euro', 'dealer_jdm', 'dealer_exotic', 'dealer_custom']`, `price 0..50000000`, `sizeBytes <= 68157440`), and server `request.time`.
3. Updates/Deletes are strictly scoped to the creator (`existing().uploadedByUid == request.auth.uid`) or `isAdmin()`, keeping `vehicleId`, `uploadedByUid`, and `createdAt` immutable.

## 11. Shared Buildings & Props Library Invariants (`/sharedBuildings/{buildId}` and `/chunks/{chunkId}`)
1. Public read (`allow get, list: if true;` / `resource.data.buildId == buildId`) allows all 3D Drive players (including guests on static hosting) to load published custom buildings and props in World Builder; zero PII (`email`, etc.) is stored.
2. Creating a `/sharedBuildings/{buildId}` document requires `isVerifiedUser()`, `isValidId(buildId)`, `incoming().uploadedByUid == request.auth.uid`, strict key allowlists (`hasAll`/`hasOnly`), bounded fields (`label <= 72`, `desc <= 160`, `kind in ['building', 'prop']`, `category in ['buildings', 'props']`, `sizeBytes 1..36700160`, `chunkCount 0..100`), and server `request.time`.
3. Subcollection `/sharedBuildings/{buildId}/chunks/{chunkId}` stores base64-encoded binary GLB slices (`<= 750000` chars per doc, immutable `allow update: if false`), gated on Master Gate `hasParentSharedBuilding(buildId)` and creator/admin ownership (`isSharedBuildingOwnerOrAdmin(buildId)`) for `create` and `delete`.

