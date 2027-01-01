/* ==========================================================================
   CORELITE 3D DRIVE — SHARED ANIMATION CATALOG & LOCOMOTION REGISTRY
   Centralizes all Mixamo FBX animation definitions, bake flags, and
   staggered loading tiers for Taleel, Iris, Cutscenes, and Outfit Studio.
   ========================================================================== */

export const DEFAULT_IDLE_FBX_URL = 'assets/idle2.fbx';
export const DEFAULT_WALK_FBX_URL = 'assets/walking.fbx';
export const DEFAULT_RUN_FBX_URL = 'assets/running.fbx';

/**
 * Full catalog of Mixamo animations keyed by logical action/locomotion key.
 * Flags:
 *   loop: boolean (LoopRepeat vs LoopOnce)
 *   clamp: boolean (clampWhenFinished for one-shot actions)
 *   neutralizeYawDelta: boolean (strips progressive hip yaw rotation so turn/arc clips
 *                       stay aligned with procedural playerYaw/worldYaw without loop snap)
 *   preserveHorizontalHips: boolean (keeps hip XZ motion for paired/entry sequences)
 *   normalizeLadderY: boolean (shifts elevated ladder start Y down onto ground plane)
 */
export const ANIMATION_CATALOG = Object.freeze({
  // --- Unarmed Core Locomotion ---
  idle: {
    url: 'assets/idle2.fbx',
    label: 'Idle (Stance)',
    category: 'Unarmed Movement',
    loop: true
  },
  walk: {
    url: 'assets/walking.fbx',
    label: 'Walk Forward',
    category: 'Unarmed Movement',
    loop: true
  },
  run: {
    url: 'assets/running.fbx',
    label: 'Run Forward',
    category: 'Unarmed Movement',
    loop: true
  },
  strafe_walk_l: {
    url: 'assets/left strafe walking.fbx',
    label: 'Strafe Walk Left',
    category: 'Unarmed Movement',
    loop: true
  },
  strafe_walk_r: {
    url: 'assets/right strafe walking.fbx',
    label: 'Strafe Walk Right',
    category: 'Unarmed Movement',
    loop: true
  },
  strafe_run_l: {
    url: 'assets/left strafe.fbx',
    label: 'Strafe Run Left',
    category: 'Unarmed Movement',
    loop: true
  },
  strafe_run_r: {
    url: 'assets/right strafe.fbx',
    label: 'Strafe Run Right',
    category: 'Unarmed Movement',
    loop: true
  },
  turn_l: {
    url: 'assets/left turn.fbx',
    label: 'Turn Left (180)',
    category: 'Unarmed Movement',
    loop: true,
    neutralizeYawDelta: true
  },
  turn_r: {
    url: 'assets/right turn.fbx',
    label: 'Turn Right (180)',
    category: 'Unarmed Movement',
    loop: true,
    neutralizeYawDelta: true
  },
  turn90_l: {
    url: 'assets/left turn 90.fbx',
    label: 'Turn Left 90',
    category: 'Unarmed Movement',
    loop: true,
    neutralizeYawDelta: true
  },
  turn90_r: {
    url: 'assets/right turn 90.fbx',
    label: 'Turn Right 90',
    category: 'Unarmed Movement',
    loop: true,
    neutralizeYawDelta: true
  },
  jump: {
    url: 'assets/jump.fbx',
    label: 'Jump',
    category: 'Unarmed Movement',
    loop: false,
    clamp: true
  },

  // --- Crouch & Vault ---
  crouch_idle: {
    url: 'assets/Crouch Idle.fbx',
    label: 'Crouch Idle',
    category: 'Crouch & Vault',
    loop: true
  },
  crouch_walk: {
    url: 'assets/Crouched Walking.fbx',
    label: 'Crouched Walking',
    category: 'Crouch & Vault',
    loop: true
  },
  crouch_sneak_l: {
    url: 'assets/Crouched Sneaking Left.fbx',
    label: 'Crouched Sneaking Left',
    category: 'Crouch & Vault',
    loop: true
  },
  crouch_sneak_r: {
    url: 'assets/Crouched Sneaking Right.fbx',
    label: 'Crouched Sneaking Right',
    category: 'Crouch & Vault',
    loop: true
  },
  stand_to_crouch: {
    url: 'assets/Standing To Crouched.fbx',
    label: 'Standing To Crouched',
    category: 'Crouch & Vault',
    loop: false,
    clamp: true
  },
  crouch_to_sprint: {
    url: 'assets/Crouched To Sprinting.fbx',
    label: 'Crouched To Sprinting',
    category: 'Crouch & Vault',
    loop: false,
    clamp: true
  },
  vault: {
    url: 'assets/Vault Over Box.fbx',
    label: 'Vault Over Box',
    category: 'Crouch & Vault',
    loop: false,
    clamp: true
  },

  // --- Pistol Combat Locomotion ---
  pistol_grab: {
    url: 'assets/Grabbing Pistol.fbx',
    label: 'Grabbing Pistol',
    category: 'Pistol Combat',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true
  },
  pistol_idle: {
    url: 'assets/pistol idle.fbx',
    label: 'Pistol Idle',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_walk: {
    url: 'assets/pistol walk.fbx',
    label: 'Pistol Walk Forward',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_walk_back: {
    url: 'assets/pistol walk backward.fbx',
    label: 'Pistol Walk Backward',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_strafe_l: {
    url: 'assets/pistol strafe.fbx',
    label: 'Pistol Strafe Left',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_strafe_r: {
    url: 'assets/pistol strafe (2).fbx',
    label: 'Pistol Strafe Right',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_walk_arc_r: {
    url: 'assets/pistol walk arc.fbx',
    label: 'Pistol Walk Arc Right',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_walk_arc_l: {
    url: 'assets/pistol walk arc (2).fbx',
    label: 'Pistol Walk Arc Left',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_walk_back_arc_r: {
    url: 'assets/pistol walk backward arc.fbx',
    label: 'Pistol Walk Backward Arc Right',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_walk_back_arc_l: {
    url: 'assets/pistol walk backward arc (2).fbx',
    label: 'Pistol Walk Backward Arc Left',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_run: {
    url: 'assets/pistol run.fbx',
    label: 'Pistol Run Forward',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_run_back: {
    url: 'assets/pistol run backward.fbx',
    label: 'Pistol Run Backward',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_run_arc_r: {
    url: 'assets/pistol run arc.fbx',
    label: 'Pistol Run Arc Right',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_run_arc_l: {
    url: 'assets/pistol run arc (2).fbx',
    label: 'Pistol Run Arc Left',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_run_back_arc_r: {
    url: 'assets/pistol run backward arc.fbx',
    label: 'Pistol Run Backward Arc Right',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_run_back_arc_l: {
    url: 'assets/pistol run backward arc (2).fbx',
    label: 'Pistol Run Backward Arc Left',
    category: 'Pistol Combat',
    loop: true,
    neutralizeYawDelta: true
  },
  pistol_jump: {
    url: 'assets/pistol jump.fbx',
    label: 'Pistol Jump (Standing)',
    category: 'Pistol Combat',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    startFrac: 0.26,
    endFrac: 0.90
  },
  pistol_jump_run: {
    url: 'assets/pistol jump (2).fbx',
    label: 'Pistol Jump (Running)',
    category: 'Pistol Combat',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    endFrac: 0.92
  },
  pistol_stand_to_kneel: {
    url: 'assets/pistol stand to kneel.fbx',
    label: 'Pistol Stand To Kneel',
    category: 'Pistol Combat',
    loop: false,
    clamp: true
  },
  pistol_kneel_idle: {
    url: 'assets/pistol kneeling idle.fbx',
    label: 'Pistol Kneeling Idle',
    category: 'Pistol Combat',
    loop: true
  },
  pistol_kneel_to_stand: {
    url: 'assets/pistol kneel to stand.fbx',
    label: 'Pistol Kneel To Stand',
    category: 'Pistol Combat',
    loop: false,
    clamp: true
  },

  // --- Vehicle ---
  driving: {
    url: 'assets/Driving.fbx',
    label: 'Driving (Seated)',
    category: 'Vehicle',
    loop: true
  },
  enter_car_l: {
    url: 'assets/Entering Car.fbx',
    label: 'Entering Car (Left)',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    endFrac: 0.85
  },
  enter_car_r: {
    url: 'assets/Entering Car right side.fbx',
    label: 'Entering Car (Right)',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    endFrac: 0.85
  },
  exit_car_l: {
    url: 'assets/Exiting Car.fbx',
    label: 'Exiting Car (Left)',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    startFrac: 0.38,
    endFrac: 0.86
  },
  exit_car_r: {
    url: 'assets/Exiting Car right side.fbx',
    label: 'Exiting Car (Right)',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    startFrac: 0.38,
    endFrac: 0.86
  },
  remove_driver: {
    url: 'assets/Removing Driver.fbx',
    label: 'Removing Driver',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    startFrac: 0.24,
    endFrac: 0.88
  },
  pull_pilot_l: {
    url: 'assets/Pull Pilot From Seatleft side.fbx',
    label: 'Pull Pilot (Left Side)',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    endFrac: 0.86
  },
  pull_pilot_r: {
    url: 'assets/Pull Pilot From Seatright side.fbx',
    label: 'Pull Pilot (Right Side)',
    category: 'Vehicle',
    loop: false,
    clamp: true,
    neutralizeYawDelta: true,
    endFrac: 0.86
  },

  // --- World Interactions, Lifestyle & Combat ---
  climb: {
    url: 'assets/Climbing.fbx',
    label: 'Climbing Ledge',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  climb_ladder: {
    url: 'assets/Climbing Ladder.fbx',
    label: 'Climbing Ladder',
    category: 'Actions & Lifestyle',
    loop: true,
    normalizeLadderY: true
  },
  locked_door: {
    url: 'assets/locked door.fbx',
    label: 'Locked Door',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  hiding_grab: {
    url: 'assets/Hiding Grab.fbx',
    label: 'Hiding Grab',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  pickup: {
    url: 'assets/pick up.fbx',
    label: 'Pick Up',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  pickup_low: {
    url: 'assets/low pick up.fbx',
    label: 'Low Pick Up',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  drinking: {
    url: 'assets/Drinking.fbx',
    label: 'Drinking',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  smoking: {
    url: 'assets/Smoking.fbx',
    label: 'Smoking',
    category: 'Actions & Lifestyle',
    loop: true
  },
  bartending: {
    url: 'assets/Bartending.fbx',
    label: 'Bartending',
    category: 'Actions & Lifestyle',
    loop: true
  },
  drunk_idle: {
    url: 'assets/Drunk Idle.fbx',
    label: 'Drunk Idle',
    category: 'Actions & Lifestyle',
    loop: true
  },
  drunk_walk: {
    url: 'assets/Drunk Walk.fbx',
    label: 'Drunk Walk',
    category: 'Actions & Lifestyle',
    loop: true
  },
  bed_lie_down: {
    url: 'assets/edge of bed Lying Down.fbx',
    label: 'Edge of Bed Lying Down',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },
  stabbing: {
    url: 'assets/Stabbing.fbx',
    label: 'Stabbing',
    category: 'Actions & Lifestyle',
    loop: false,
    clamp: true
  },

  // --- Paired Interactions ---
  tal_short_kiss: {
    url: 'assets/talshortkiss.fbx',
    label: 'Short Kiss (Taleel)',
    category: 'Paired Scenes',
    loop: false,
    clamp: true,
    preserveHorizontalHips: true
  },
  tal_kiss: {
    url: 'assets/talkiss.fbx',
    label: 'Kiss (Taleel)',
    category: 'Paired Scenes',
    loop: false,
    clamp: true,
    preserveHorizontalHips: true
  },
  iris_short_kiss: {
    url: 'assets/irisshortkiss.fbx',
    label: 'Short Kiss (Iris)',
    category: 'Paired Scenes',
    loop: false,
    clamp: true,
    preserveHorizontalHips: true
  },
  iris_kiss: {
    url: 'assets/iriskiss.fbx',
    label: 'Kiss (Iris)',
    category: 'Paired Scenes',
    loop: false,
    clamp: true,
    preserveHorizontalHips: true
  }
});

// Loaded right at startup (minimal blocking footprint on Chromebook/mobile)
export const INITIAL_CORE_ANIM_KEYS = Object.freeze([
  'idle',
  'walk',
  'run'
]);

// Loaded silently in staggered background batches immediately after startup
export const BACKGROUND_LOCOMOTION_KEYS = Object.freeze([
  'strafe_walk_l',
  'strafe_walk_r',
  'strafe_run_l',
  'strafe_run_r',
  'turn90_l',
  'turn90_r',
  'turn_l',
  'turn_r',
  'jump',
  'crouch_idle',
  'crouch_walk',
  'crouch_sneak_l',
  'crouch_sneak_r',
  'stand_to_crouch',
  'crouch_to_sprint',
  'vault',
  'driving',
  'enter_car_l',
  'enter_car_r',
  'exit_car_l',
  'exit_car_r'
]);

// Preloaded when weapon system is active or weapon equipped (or staggered behind core movement)
export const PISTOL_LOCOMOTION_KEYS = Object.freeze([
  'pistol_grab',
  'pistol_idle',
  'pistol_walk',
  'pistol_walk_back',
  'pistol_strafe_l',
  'pistol_strafe_r',
  'pistol_walk_arc_l',
  'pistol_walk_arc_r',
  'pistol_walk_back_arc_l',
  'pistol_walk_back_arc_r',
  'pistol_run',
  'pistol_run_back',
  'pistol_run_arc_l',
  'pistol_run_arc_r',
  'pistol_run_back_arc_l',
  'pistol_run_back_arc_r',
  'pistol_jump',
  'pistol_jump_run',
  'pistol_stand_to_kneel',
  'pistol_kneel_idle',
  'pistol_kneel_to_stand'
]);

// Curated in-game Emotes & Actions drawer list (playable on Taleel, Iris, or Both)
export const EMOTE_ACTION_MENU = Object.freeze([
  { key: 'smoking', label: 'Smoke', sub: 'Looping Cigarette Idle', toggleable: true },
  { key: 'drinking', label: 'Drink', sub: 'Take a Drink', toggleable: false },
  { key: 'drunk_mode', label: 'Drunk Stance', sub: 'Drunk Idle + Walk Toggle', toggleable: true },
  { key: 'bartending', label: 'Bartend', sub: 'Mix & Serve Loop', toggleable: true },
  { key: 'vault', label: 'Vault', sub: 'Vault Over Obstacle', toggleable: false },
  { key: 'climb', label: 'Climb Ledge', sub: 'Scale Low Wall', toggleable: false },
  { key: 'climb_ladder', label: 'Climb Ladder', sub: 'Ladder Climb Loop', toggleable: true },
  { key: 'pickup', label: 'Pick Up', sub: 'Grab Waist-High Item', toggleable: false },
  { key: 'pickup_low', label: 'Low Pick Up', sub: 'Grab Ground Item', toggleable: false },
  { key: 'hiding_grab', label: 'Hiding Grab', sub: 'Cover Reach & Grab', toggleable: false },
  { key: 'locked_door', label: 'Try Locked Door', sub: 'Test Door Handle', toggleable: false },
  { key: 'bed_lie_down', label: 'Lie Down (Bed)', sub: 'Sit & Lie on Bed Edge', toggleable: true },
  { key: 'stabbing', label: 'Melee Strike', sub: 'Close Quarters Strike', toggleable: false },
  { key: 'enter_car_l', label: 'Enter Car (Driver)', sub: 'Driver Door Entry', toggleable: false },
  { key: 'enter_car_r', label: 'Enter Car (Pass.)', sub: 'Passenger Door Entry', toggleable: false },
  { key: 'exit_car_l', label: 'Exit Car (Driver)', sub: 'Driver Door Exit', toggleable: false },
  { key: 'exit_car_r', label: 'Exit Car (Pass.)', sub: 'Passenger Door Exit', toggleable: false },
  { key: 'remove_driver', label: 'Hijack Driver', sub: 'Pull Driver Out', toggleable: false },
  { key: 'pull_pilot_l', label: 'Pull Pilot Left', sub: 'Left Seat Pull', toggleable: false },
  { key: 'pull_pilot_r', label: 'Pull Pilot Right', sub: 'Right Seat Pull', toggleable: false }
]);

export function resolveAnimationUrl(keyOrUrl) {
  if (!keyOrUrl) return DEFAULT_IDLE_FBX_URL;
  if (ANIMATION_CATALOG[keyOrUrl]) return ANIMATION_CATALOG[keyOrUrl].url;
  return String(keyOrUrl);
}
