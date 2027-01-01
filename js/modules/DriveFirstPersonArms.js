/* ==========================================================================
   CORELITE 3D DRIVE — TALEEL FULL CHARACTER & VEHICLE IK CONTROLLER
   Loads /assets/character___rigged.glb & retargets /assets/Breathing Idle.fbx
   cleanly via world-space delta quaternions onto Taleel's Mixamo skeleton.

   Supports 4 seamless modes:
     1. foot_fp      — 1st-person on foot (head hidden, arms/hands + phone IK)
     2. foot_tp      — 3rd-person on foot (full Taleel body with Breathing Idle + stride)
     3. car_interior — Inside cockpit (head hidden, Taleel's hands gripping wheel + phone)
     4. car_exterior — Exterior car cams (full seated Taleel body in driver seat steering)
   ========================================================================== */

import {
  applyOutfitToCharacterRig,
  applyStudioItemsToCharacterRig,
  fetchStudioDriveItems,
  getAvatarModelSpec,
  getOutfitSpec,
  isHairMeshNode,
  loadSavedOutfitState,
  resolveAvatarModelUrl
} from './DriveOutfits.js?v=4';
import { getQualityProfile, loadGltfCached, loadFbxCached } from './DrivePerfOptimizer.js?v=2';

import {
  ANIMATION_CATALOG,
  BACKGROUND_LOCOMOTION_KEYS,
  DEFAULT_IDLE_FBX_URL,
  DEFAULT_RUN_FBX_URL,
  DEFAULT_WALK_FBX_URL,
  PISTOL_LOCOMOTION_KEYS,
  resolveAnimationUrl
} from './DriveAnimations.js?v=1';

const DEFAULT_CHARACTER_URL = 'assets/ntaleel.glb';
const DEFAULT_TAL_SHORT_KISS_FBX_URL = 'assets/talshortkiss.fbx';
const DEFAULT_TAL_KISS_FBX_URL = 'assets/talkiss.fbx';
const DEFAULT_IRIS_URL = 'assets/niris.glb';
const DEFAULT_IRIS_SHORT_KISS_FBX_URL = 'assets/irisshortkiss.fbx';
const DEFAULT_IRIS_KISS_FBX_URL = 'assets/iriskiss.fbx';

const CANONICAL_HUMANOID_BONES = new Set([
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'LeftHandThumb1', 'LeftHandThumb2', 'LeftHandThumb3', 'LeftHandThumb4',
  'LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3', 'LeftHandIndex4',
  'LeftHandMiddle1', 'LeftHandMiddle2', 'LeftHandMiddle3', 'LeftHandMiddle4',
  'LeftHandRing1', 'LeftHandRing2', 'LeftHandRing3', 'LeftHandRing4',
  'LeftHandPinky1', 'LeftHandPinky2', 'LeftHandPinky3', 'LeftHandPinky4',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'RightHandThumb1', 'RightHandThumb2', 'RightHandThumb3', 'RightHandThumb4',
  'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3', 'RightHandIndex4',
  'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3', 'RightHandMiddle4',
  'RightHandRing1', 'RightHandRing2', 'RightHandRing3', 'RightHandRing4',
  'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3', 'RightHandPinky4',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftToe_End',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'RightToe_End'
]);

const DRIVEN_FACIAL_MORPHS = [
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeSquintLeft',
  'eyeSquintRight',
  'jawOpen',
  'mouthClose',
  'mouthFunnel',
  'mouthPucker',
  'mouthLowerDownLeft',
  'mouthLowerDownRight',
  'mouthUpperUpLeft',
  'mouthUpperUpRight',
  'mouthStretchLeft',
  'mouthStretchRight',
  'mouthSmileLeft',
  'mouthSmileRight',
  'cheekSquintLeft',
  'cheekSquintRight',
  'browInnerUp',
  'browOuterUpLeft',
  'browOuterUpRight',
  'browDownLeft',
  'browDownRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'eyeWideLeft',
  'eyeWideRight'
];

function dampAlpha(rate, dt) {
  return 1 - Math.exp(-Math.max(0.001, rate) * Math.min(0.1, Math.max(0.001, dt)));
}

export class DriveFirstPersonArms {
  constructor(THREE) {
    this.THREE = THREE;
    this.ready = false;
    this.loading = false;
    this.disposed = false;
    this.isIris = false;
    this.activeModelUrl = '';
    this.defaultModelUrl = DEFAULT_CHARACTER_URL;
    this.altModelUrl = DEFAULT_IRIS_URL;
    this.activeAvatarModelSpec = getAvatarModelSpec('default_avatar');
    this.activeOutfitSpec = getOutfitSpec('original_fit');
    this.activeTargetOutfitState = null;
    this._studioHideHair = false;
    this._studioHideParts = { top: false, bottom: false, shoes: false };
    this._studioItemGroups = [];
    this._studioHeadGroups = [];
    this._studioDisposables = [];
    this._studioSkinSampler = null;
    this._studioSamplerModelRoot = null;
    this._studioApplySeq = 0;
    this._sceneRef = null;
    this._gltfLoaderRef = null;
    this._fbxLoaderRef = null;
    this._fbxUrls = {
      idle: DEFAULT_IDLE_FBX_URL,
      walk: DEFAULT_WALK_FBX_URL,
      run: DEFAULT_RUN_FBX_URL,
      shortKiss: DEFAULT_TAL_SHORT_KISS_FBX_URL,
      kiss: DEFAULT_TAL_KISS_FBX_URL
    };

    this.rigRoot = new THREE.Group();
    this.rigRoot.name = 'TaleelCharacterRig';
    this.rigRoot.visible = false;

    this.modelRoot = null;
    this.skinnedMeshes = [];
    this.morphTargets = [];
    this.hasFacialMorphs = false;
    this._morphValues = new Map();
    this._morphZeroed = true;
    this._morphAccumDt = 0.05;
    this._isHeadHidden = false;
    this.blinkTimer = 1.1 + Math.random() * 2.2;
    this.blinkPhase = 0;
    this.blinkDoubleQueued = false;
    this.blinkDoubleDelay = 0;
    this.talkTimer = 0;
    this.talkContinuous = false;
    this.talkIntensity = 1.0;
    this.talkPhase = Math.random() * 6.28;
    this.talkBlend = 0;
    this.smileTimer = 0;
    this.smileBlend = 0;
    this.bones = {};
    this.restLocalQuats = new Map();
    this.restLocalPositions = new Map();
    this.restWorldQuats = new Map();
    this.shoulderMidLocalY = 1.377;
    this.shoulderMidLocalZ = -0.003;
    this.hipsRestLocalY = 0.9565;

    this.sides = { left: null, right: null };
    this.idleMixer = null;
    this.animClips = new Map();
    this.animActions = new Map();
    this.animLoadPromises = new Map();
    this._animWeights = new Map();
    this._smoothedAnimWeights = new Map();
    this._animTimeScales = new Map();
    this._animDt = 1 / 60;
    this._smoothLocalFwd = 0;
    this._smoothLocalStrafe = 0;
    this._liveShoulderMid = new THREE.Vector3();
    this._animSessionSeq = 0;
    this._bgPreloadStarted = false;
    this._pistolPreloadStarted = false;

    this.idleAction = null;
    this.idleClip = null;
    this.idleClipLoaded = false;
    this.walkAction = null;
    this.walkClip = null;
    this.walkClipLoaded = false;
    this.runAction = null;
    this.runClip = null;
    this.runClipLoaded = false;
    this.shortKissAction = null;
    this.shortKissClip = null;
    this.shortKissClipLoaded = false;
    this.kissAction = null;
    this.kissClip = null;
    this.kissClipLoaded = false;
    this.kissActive = false;
    this.kissKind = 'short';
    this.kissTimer = 0;
    this.kissDuration = 3.733;
    this.kissBlend = 0;
    this._onKissComplete = null;

    // Unified Action / Emote overlay state (Jump, Vault, Drink, Smoke, Pickup, Bed, Car Entry/Exit, etc.)
    this.activeActionOverlay = null;
    this.overlayBlend = 0;
    this.drunkMode = false;
    this.crouchBlend = 0;
    this._prevCrouching = false;
    this._prevCharYaw = 0;
    this._hasPrevCharYaw = false;
    this._charTurnRate = 0;
    this._prevEquippedWeaponId = null;
    this._prevJumpClip = false;

    this.currentMode = 'none'; // 'none' | 'foot_fp' | 'foot_tp' | 'car_interior' | 'car_exterior' | 'car_passenger'

    // Smoothed camera / look inertia
    this.prevYaw = 0;
    this.prevPitch = 0;
    this.swayYaw = 0;
    this.swayPitch = 0;
    this.breathTime = 0;

    // Smoothed arm pose targets (local to anchor / carBodyGroup)
    this.leftTargetPos = new THREE.Vector3(-0.235, -0.285, -0.34);
    this.rightTargetPos = new THREE.Vector3(0.235, -0.285, -0.34);
    this.leftTargetQuat = new THREE.Quaternion();
    this.rightTargetQuat = new THREE.Quaternion();
    this.hasInitializedTargets = false;
    this.smoothedReachRight = 0;
    this.walkBlend = 0;
    this.runBlend = 0;
    this.phoneBlend = 0;
    this.phoneGroup = null;

    // Held food prop + eating animation state
    this.heldFoodItem = null;
    this.foodPropGroup = null;
    this.eatActive = false;
    this.eatTimer = 0;
    this.cinematicExpression = 'neutral';
    this.cinematicExpressionTimer = 0;
    this.cinematicExpressionBlend = 0;
    this.cinematicGesture = null; // { kind, timer, duration }
    this.cinematicPosture = 'standing'; // 'standing' | 'sit' | 'lean'
    this.cinematicLookYaw = 0;
    this.cinematicLookPitch = 0;
    this.eatDuration = 2.15;
    this.eatBlend = 0;
    this.holdFoodBlend = 0;
    this._onEatComplete = null;
    this._foodAttachOffsetPos = new THREE.Vector3(-0.012, 0.088, 0.042);
    this._foodAttachOffsetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.1, -Math.PI * 0.18));

    this._phoneAttachOffsetPos = new THREE.Vector3(-0.014, 0.082, 0.044);
    this._phoneAttachOffsetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.25));

    // Weapon holding & shooting IK state (GTA 6 TPS + COD FPS ADS)
    this.weaponsSystem = null;
    this.weaponBlend = 0;
    this.aimBlend = 0;
    this.weaponRecoilKick = 0;
    this.reloadPoseBlend = 0;
    this._activeWeaponId = null;
    this._weaponAttachOffsetPos = new THREE.Vector3(0.018, 0.082, 0.036);
    // Align canonical pistol (-Z barrel, +Y slide) cleanly inside anatomical right-hand frame
    // Right hand anat frame for pistol: +Y_anat = forward (-Z), +X_anat = up (+Y), +Z_anat = palm inward (-X)
    this._weaponAttachOffsetQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, -1, 0)
      )
    );
    this._gunWristGoal = new THREE.Vector3();
    this._gunLeftWristGoal = new THREE.Vector3();
    this._gunQuatGoal = new THREE.Quaternion();
    this._gunLeftQuatGoal = new THREE.Quaternion();

    this._anchorMat = new THREE.Matrix4();
    this._anchorPos = new THREE.Vector3();
    this._anchorQuat = new THREE.Quaternion();
    this._anchorEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._phoneWristGoal = new THREE.Vector3();
    this._phoneQuatGoal = new THREE.Quaternion();
    this._foodWristGoal = new THREE.Vector3();
    this._foodQuatGoal = new THREE.Quaternion();

    // Cached steering wheel rim metrics (keyed by steering wheel Object3D)
    this._wheelMetricCache = new WeakMap();
    this._lastWheelObj = null;

    // Scratch math objects (zero per-frame GC)
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._v5 = new THREE.Vector3();
    this._v6 = new THREE.Vector3();
    this._shoulderPos = new THREE.Vector3();
    this._elbowPos = new THREE.Vector3();
    this._wristPos = new THREE.Vector3();
    this._polePos = new THREE.Vector3();
    this._dirSW = new THREE.Vector3();
    this._dirSE = new THREE.Vector3();
    this._dirEW = new THREE.Vector3();
    this._bendAxis = new THREE.Vector3();
    this._hingeAxis = new THREE.Vector3();
    this._basisX = new THREE.Vector3();
    this._basisY = new THREE.Vector3();
    this._basisZ = new THREE.Vector3();
    this._handX = new THREE.Vector3();
    this._handY = new THREE.Vector3();
    this._handZ = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._carFwd = new THREE.Vector3();
    this._carRight = new THREE.Vector3();
    this._carUp = new THREE.Vector3();
    this._wheelCenterW = new THREE.Vector3();
    this._wheelAxisW = new THREE.Vector3();
    this._gripLeftW = new THREE.Vector3();
    this._gripRightW = new THREE.Vector3();
    this._radialW = new THREE.Vector3();
    this._tangentW = new THREE.Vector3();
    this._mat4 = new THREE.Matrix4();
    this._q1 = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._q3 = new THREE.Quaternion();
    this._q4 = new THREE.Quaternion();
    this._qLeftGoal = new THREE.Quaternion();
    this._qRightGoal = new THREE.Quaternion();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this._walkBoneNames = [
      'mixamorigSpine', 'mixamorigSpine1',
      'mixamorigLeftUpLeg', 'mixamorigRightUpLeg', 'mixamorigLeftLeg', 'mixamorigRightLeg',
      'mixamorigLeftArm', 'mixamorigRightArm', 'mixamorigLeftForeArm', 'mixamorigRightForeArm'
    ];
    this._walkIdleQuats = this._walkBoneNames.map(() => new THREE.Quaternion());
  }

  async load(
    gltfLoader,
    scene,
    url = DEFAULT_CHARACTER_URL,
    fbxLoader = null,
    idleUrl = DEFAULT_IDLE_FBX_URL,
    walkUrl = DEFAULT_WALK_FBX_URL,
    runUrl = DEFAULT_RUN_FBX_URL
  ) {
    if (this.loading || this.ready || this.disposed || !gltfLoader || !scene) return false;
    this.loading = true;
    this._sceneRef = scene;
    this._gltfLoaderRef = gltfLoader;
    this._fbxLoaderRef = fbxLoader;
    this.activeModelUrl = url;
    this._fbxUrls = { idle: idleUrl, walk: walkUrl, run: runUrl };

    const extraOpts = arguments[7] || {};
    this._skeletonUtilsRef = extraOpts.skeletonUtils || this._skeletonUtilsRef || null;
    const shortKissUrl = extraOpts.shortKissUrl || this._fbxUrls.shortKiss || (this.isIris ? DEFAULT_IRIS_SHORT_KISS_FBX_URL : DEFAULT_TAL_SHORT_KISS_FBX_URL);
    const kissUrl = extraOpts.kissUrl || this._fbxUrls.kiss || (this.isIris ? DEFAULT_IRIS_KISS_FBX_URL : DEFAULT_TAL_KISS_FBX_URL);
    this._fbxUrls = { idle: idleUrl, walk: walkUrl, run: runUrl, shortKiss: shortKissUrl, kiss: kissUrl };

    try {
      const profile = getQualityProfile();
      const fallbackUrl = this.isIris ? DEFAULT_IRIS_URL : DEFAULT_CHARACTER_URL;
      let gltf = null;
      try {
        gltf = await loadGltfCached(this.THREE, gltfLoader, url, {
          skeletonUtils: this._skeletonUtilsRef,
          clone: true,
          maxTexSize: profile.heroTexSize,
          maxAnisotropy: profile.maxAnisotropy,
          label: this.isIris ? 'Iris Character Rig' : 'Taleel Character Rig'
        });
      } catch (primaryErr) {
        if (url !== fallbackUrl) {
          console.warn(`Primary avatar GLB (${url}) failed, falling back to ${fallbackUrl}:`, primaryErr);
          this.activeModelUrl = fallbackUrl;
          gltf = await loadGltfCached(this.THREE, gltfLoader, fallbackUrl, {
            skeletonUtils: this._skeletonUtilsRef,
            clone: true,
            maxTexSize: profile.heroTexSize,
            maxAnisotropy: profile.maxAnisotropy,
            label: this.isIris ? 'Iris Character Rig (Fallback)' : 'Taleel Character Rig (Fallback)'
          });
        } else {
          throw primaryErr;
        }
      }
      if (this.disposed || !gltf?.scene) {
        this.loading = false;
        return false;
      }

      const modelReady = this._setupModel(gltf.scene, scene);
      if (modelReady && this.activeOutfitSpec) {
        applyOutfitToCharacterRig(this, this.activeOutfitSpec);
      }

      // Load and bake Idle, Walking, Fast Run, and Paired Kiss FBX clips onto Mixamo skeleton
      if (fbxLoader && modelReady && !this.disposed) {
        const loadFbx = (fbxUrl, label) => {
          if (!fbxUrl) return Promise.resolve(null);
          return loadFbxCached(fbxLoader, fbxUrl, label);
        };

        const fbxJobs = [
          [idleUrl, 'idle2.fbx'],
          [walkUrl, 'walking.fbx'],
          [runUrl, 'running.fbx'],
          [shortKissUrl, this.isIris ? 'irisshortkiss.fbx' : 'talshortkiss.fbx'],
          [kissUrl, this.isIris ? 'iriskiss.fbx' : 'talkiss.fbx']
        ];

        let fbxResults;
        if (profile.mobile) {
          fbxResults = [];
          for (let j = 0; j < fbxJobs.length; j += 1) {
            if (this.disposed) break;
            const [fbxUrl, label] = fbxJobs[j];
            try {
              const val = await loadFbx(fbxUrl, label);
              fbxResults.push({ status: 'fulfilled', value: val });
            } catch (err) {
              fbxResults.push({ status: 'rejected', reason: err });
            }
            if (j + 1 < fbxJobs.length && !this.disposed) {
              await new Promise((resolve) => setTimeout(resolve, 24));
            }
          }
          while (fbxResults.length < fbxJobs.length) {
            fbxResults.push({ status: 'fulfilled', value: null });
          }
        } else {
          fbxResults = await Promise.allSettled(
            fbxJobs.map(([fbxUrl, label]) => loadFbx(fbxUrl, label))
          );
        }

        const [idleRes, walkRes, runRes, shortKissRes, kissRes] = fbxResults;

        if (!this.disposed) {
          const THREE = this.THREE;
          if (!this.idleMixer) {
            this.idleMixer = new THREE.AnimationMixer(this.modelRoot);
          }

          if (idleRes.status === 'fulfilled' && idleRes.value?.animations?.length) {
            const clip = this._bakeFbxClip(idleRes.value, idleRes.value.animations[0], 'anim_idle', ANIMATION_CATALOG.idle);
            if (clip) {
              this.idleClip = clip;
              this.idleAction = this._registerClipAction('idle', clip, ANIMATION_CATALOG.idle);
              if (this.idleAction) {
                this.idleAction.setEffectiveWeight(1);
                this.idleAction.play();
              }
              this.idleClipLoaded = true;
            }
          } else if (idleRes.status === 'rejected') {
            console.warn('Could not load idle FBX animation:', idleRes.reason);
          }

          if (walkRes.status === 'fulfilled' && walkRes.value?.animations?.length) {
            const clip = this._bakeFbxClip(walkRes.value, walkRes.value.animations[0], 'anim_walk', ANIMATION_CATALOG.walk);
            if (clip) {
              this.walkClip = clip;
              this.walkAction = this._registerClipAction('walk', clip, ANIMATION_CATALOG.walk);
              this.walkClipLoaded = true;
            }
          } else if (walkRes.status === 'rejected') {
            console.warn('Could not load walking FBX animation:', walkRes.reason);
          }

          if (runRes.status === 'fulfilled' && runRes.value?.animations?.length) {
            const clip = this._bakeFbxClip(runRes.value, runRes.value.animations[0], 'anim_run', ANIMATION_CATALOG.run);
            if (clip) {
              this.runClip = clip;
              this.runAction = this._registerClipAction('run', clip, ANIMATION_CATALOG.run);
              this.runClipLoaded = true;
            }
          } else if (runRes.status === 'rejected') {
            console.warn('Could not load running FBX animation:', runRes.reason);
          }

          if (shortKissRes.status === 'fulfilled' && shortKissRes.value?.animations?.length) {
            const sKey = this.isIris ? 'iris_short_kiss' : 'tal_short_kiss';
            const clip = this._bakeFbxClip(
              shortKissRes.value,
              shortKissRes.value.animations[0],
              this.isIris ? 'iris_short_kiss' : 'taleel_short_kiss',
              { preserveHorizontalHips: true }
            );
            if (clip) {
              this.shortKissClip = clip;
              this.shortKissAction = this._registerClipAction(sKey, clip, { loop: false, clamp: true });
              this.shortKissClipLoaded = true;
            }
          } else if (shortKissRes.status === 'rejected') {
            console.warn('Could not load Short Kiss FBX animation:', shortKissRes.reason);
          }

          if (kissRes.status === 'fulfilled' && kissRes.value?.animations?.length) {
            const kKey = this.isIris ? 'iris_kiss' : 'tal_kiss';
            const clip = this._bakeFbxClip(
              kissRes.value,
              kissRes.value.animations[0],
              this.isIris ? 'iris_kiss' : 'taleel_kiss',
              { preserveHorizontalHips: true }
            );
            if (clip) {
              this.kissClip = clip;
              this.kissAction = this._registerClipAction(kKey, clip, { loop: false, clamp: true });
              this.kissClipLoaded = true;
            }
          } else if (kissRes.status === 'rejected') {
            console.warn('Could not load Kiss FBX animation:', kissRes.reason);
          }

          if (this.idleClipLoaded && this.idleMixer) {
            this._setClipWeights(1, 0, 0, 1, 1);
            this.idleMixer.update(0.001);
            this.rigRoot.updateMatrixWorld(true);
          }

          // Kick off staggered background preloading for directional strafe, crouch, jump, turn, and driving
          this._startBackgroundAnimPreload();
        }
      }

      if (modelReady && !this.disposed) {
        this.ready = true;
        if (this.activeOutfitSpec) {
          applyOutfitToCharacterRig(this, this.activeOutfitSpec);
        }
        const savedAll = this.activeTargetOutfitState || loadSavedOutfitState()?.[this.isIris ? 'iris' : 'taleel'];
        const studioCatalog = await fetchStudioDriveItems({ force: true }).catch(() => []);
        if (!this.disposed && this.ready) {
          await applyStudioItemsToCharacterRig(this, studioCatalog, savedAll);
        }
      }
      this.loading = false;
      if (!this._outfitSwapInFlight && this._queuedOutfitApply && !this.disposed) {
        const queued = this._queuedOutfitApply;
        this._queuedOutfitApply = null;
        void this.applyOutfit(queued.outfitSpec, queued.avatarModelSpec, queued.targetOutfitState);
      }
      return this.ready;
    } catch (err) {
      this.loading = false;
      if (!this._outfitSwapInFlight && this._queuedOutfitApply && !this.disposed) {
        const queued = this._queuedOutfitApply;
        this._queuedOutfitApply = null;
        void this.applyOutfit(queued.outfitSpec, queued.avatarModelSpec, queued.targetOutfitState);
      }
      console.warn('Could not load rigged character GLB:', err);
      return false;
    }
  }

  _normalizeBoneKey(name) {
    const raw = String(name || '');
    const stripped = raw.replace(/^mixamorig\d*:?/i, '');
    if (raw !== stripped || CANONICAL_HUMANOID_BONES.has(stripped)) {
      return `mixamorig${stripped}`;
    }
    return raw;
  }

  _setupModel(rawScene, scene) {
    const THREE = this.THREE;
    this.bones = {};
    this.skinnedMeshes = [];
    this.restLocalQuats.clear();
    this.restLocalPositions.clear();
    this.restWorldQuats.clear();
    this.morphTargets = [];
    this.hasFacialMorphs = false;
    this._morphValues.clear();
    this._morphZeroed = true;
    this._isHeadHidden = false;

    const toRemove = [];
    rawScene.traverse((obj) => {
      if (obj.isLight || obj.isCamera || /^(Lamp|Camera)$/i.test(obj.name || '')) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => obj.parent?.remove(obj));

    rawScene.traverse((obj) => {
      if (obj.isBone) {
        const cleanName = this._normalizeBoneKey(obj.name);
        if (cleanName && obj.name !== cleanName) {
          obj.name = cleanName;
        }
        this.bones[cleanName] = obj;
        this.restLocalQuats.set(cleanName, obj.quaternion.clone());
        this.restLocalPositions.set(cleanName, obj.position.clone());
      }
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.castShadow = !scene.userData?.isSoftwareGl;
        obj.receiveShadow = true;
        // Clone material instances so outfits/tints on Taleel or Iris never mutate shared GLB cache materials
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => (m && typeof m.clone === 'function' ? m.clone() : m));
        } else if (obj.material && typeof obj.material.clone === 'function') {
          obj.material = obj.material.clone();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const matName = String(mat.name || obj.name || '');
          const isCornea = /cornea/i.test(matName);
          const isHairOrLash = /hair|lash/i.test(matName);
          if (!isHairOrLash) {
            mat.side = THREE.FrontSide;
          }
          if (isCornea || mat.transparent) {
            mat.depthWrite = false;
            if (isCornea) {
              mat.roughness = Math.min(0.22, typeof mat.roughness === 'number' ? mat.roughness : 0.14);
              mat.envMapIntensity = 1.35;
              obj.castShadow = false;
            }
          } else {
            if (typeof mat.roughness === 'number') {
              mat.roughness = Math.max(0.54, Math.min(0.88, mat.roughness));
            }
            if (typeof mat.envMapIntensity === 'number') {
              mat.envMapIntensity = 0.9;
            }
          }
          mat.needsUpdate = true;
        });
        if (obj.geometry?.morphAttributes && Object.keys(obj.geometry.morphAttributes).length > 0) {
          if (!obj.morphTargetDictionary || !obj.morphTargetInfluences) {
            obj.updateMorphTargets?.();
          }
          if (obj.morphTargetDictionary && Array.isArray(obj.morphTargetInfluences)) {
            obj.morphTargetInfluences = obj.morphTargetInfluences.slice();
            this.morphTargets.push({
              mesh: obj,
              dict: obj.morphTargetDictionary,
              influences: obj.morphTargetInfluences
            });
          }
        }
        if (obj.isSkinnedMesh) {
          this.skinnedMeshes.push(obj);
        }
      }
    });
    this.hasFacialMorphs = this.morphTargets.length > 0;

    // CRITICAL: Calibrate restWorldQuats, shoulderMidLocal, and hand frames with rigRoot at
    // identity origin so mid-game outfit swaps never bake world position/yaw into FBX clips or IK!
    this.rigRoot.position.set(0, 0, 0);
    this.rigRoot.quaternion.identity();
    this.rigRoot.scale.setScalar(1.0);

    // Character faces +Z at 1.75m height in raw GLB -> rotate Y=PI to face -Z (forward)
    rawScene.rotation.set(0, Math.PI, 0);
    rawScene.scale.setScalar(1.0);
    rawScene.position.set(0, 0, 0);

    this.rigRoot.add(rawScene);
    this.modelRoot = rawScene;
    this.rigRoot.updateMatrixWorld(true);

    // Record world rest quaternions for FBX retargeting & procedural world-space posing
    Object.entries(this.bones).forEach(([bName, bone]) => {
      const q = new THREE.Quaternion();
      bone.getWorldQuaternion(q);
      this.restWorldQuats.set(bName, q);
    });

    // Resolve left & right arm rigs
    this.sides.left = this._buildSideRig('Left');
    this.sides.right = this._buildSideRig('Right');

    if (!this.sides.left || !this.sides.right) {
      console.warn('Avatar GLB missing expected mixamorig arm bones.');
      this.ready = false;
      return false;
    }

    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    this.sides.left.upper.getWorldPosition(pL);
    this.sides.right.upper.getWorldPosition(pR);
    const mid = pL.add(pR).multiplyScalar(0.5);
    this.shoulderMidLocalY = mid.y;
    this.shoulderMidLocalZ = mid.z;

    if (this.bones.mixamorigHips) {
      this.hipsRestLocalY = this.bones.mixamorigHips.position.y;
    }

    this._measureArmSide(this.sides.left);
    this._measureArmSide(this.sides.right);
    this._calibrateHandFrame(this.sides.left);
    this._calibrateHandFrame(this.sides.right);

    scene.add(this.rigRoot);
    return true;
  }

  _buildSideRig(sideName) {
    const THREE = this.THREE;
    const isLeft = sideName === 'Left';
    const clavicle = this.bones[`mixamorig${sideName}Shoulder`] || null;
    const upper = this.bones[`mixamorig${sideName}Arm`] || null;
    const lower = this.bones[`mixamorig${sideName}ForeArm`] || null;
    const hand = this.bones[`mixamorig${sideName}Hand`] || null;
    const handTip = this.bones[`mixamorig${sideName}HandMiddle4`] || null;
    if (!upper || !lower || !hand) return null;

    return {
      side: isLeft ? 'left' : 'right',
      sign: isLeft ? -1 : 1,
      clavicle,
      clavicleRestQuat: clavicle ? clavicle.quaternion.clone() : null,
      upper,
      upperRestQuat: upper.quaternion.clone(),
      lower,
      lowerRestQuat: lower.quaternion.clone(),
      hand,
      handRestQuat: hand.quaternion.clone(),
      handTip,
      handAnatQuat: new THREE.Quaternion(),
      handAnatInv: new THREE.Quaternion(),
      anatToLowerRestQuat: new THREE.Quaternion(),
      upperLen: 0.215,
      lowerLen: 0.250
    };
  }

  _measureArmSide(sideRig) {
    const THREE = this.THREE;
    const pU = new THREE.Vector3();
    const pL = new THREE.Vector3();
    const pH = new THREE.Vector3();
    sideRig.upper.getWorldPosition(pU);
    sideRig.lower.getWorldPosition(pL);
    sideRig.hand.getWorldPosition(pH);
    sideRig.upperLen = Math.max(0.14, pU.distanceTo(pL));
    sideRig.lowerLen = Math.max(0.14, pL.distanceTo(pH));
  }

  // Calibrate anatomical hand frame (X = sideSign*thumb, Y = fingers, Z = palmIn)
  // while rawScene sits in neutral T-pose facing -Z (palms down -Y, thumbs forward -Z).
  _calibrateHandFrame(sideRig) {
    const THREE = this.THREE;
    const { hand, lower, handTip, sign } = sideRig;

    // 1. World direction from wrist -> fingertips
    const fingersW = new THREE.Vector3(sign, 0, 0);
    if (handTip) {
      const pH = new THREE.Vector3();
      const pT = new THREE.Vector3();
      hand.getWorldPosition(pH);
      handTip.getWorldPosition(pT);
      fingersW.subVectors(pT, pH);
      if (fingersW.lengthSq() > 1e-6) fingersW.normalize();
      else fingersW.set(sign, 0, 0);
    }

    // 2. In T-pose facing -Z, palms point down (-Y world) orthogonal to fingers
    const palmInW = new THREE.Vector3(0, -1, 0);
    palmInW.addScaledVector(fingersW, -fingersW.dot(palmInW));
    if (palmInW.lengthSq() < 1e-6) palmInW.set(0, -1, 0);
    else palmInW.normalize();

    // 3. Build right-handed world anatomical basis: X_anat = Y_anat x Z_anat
    const xAnatW = new THREE.Vector3().crossVectors(fingersW, palmInW).normalize();
    const zAnatW = new THREE.Vector3().crossVectors(xAnatW, fingersW).normalize();
    const anatWorldQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(xAnatW, fingersW, zAnatW)
    );

    const handWorldRest = new THREE.Quaternion();
    hand.getWorldQuaternion(handWorldRest);

    // handWorldRest * handAnatQuat = anatWorldQuat
    sideRig.handAnatQuat.copy(handWorldRest).invert().multiply(anatWorldQuat);
    sideRig.handAnatInv.copy(sideRig.handAnatQuat).invert();

    const lowerWorldRest = new THREE.Quaternion();
    lower.getWorldQuaternion(lowerWorldRest);
    // anatWorldRest * anatToLowerRestQuat = lowerWorldRest
    sideRig.anatToLowerRestQuat.copy(anatWorldQuat).invert().multiply(lowerWorldRest);
  }

  _registerClipAction(key, clip, opts = {}) {
    if (!this.idleMixer || !clip) return null;
    const THREE = this.THREE;
    const action = this.idleMixer.clipAction(clip);
    action.reset();
    if (opts.loop === false) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = opts.clamp !== false;
    } else {
      action.setLoop(THREE.LoopRepeat);
      action.clampWhenFinished = false;
    }
    action.setEffectiveWeight(0);
    action.play();
    this.animClips.set(key, clip);
    this.animActions.set(key, action);
    return action;
  }

  async ensureAnimAction(key) {
    if (this.disposed || !this._fbxLoaderRef || !this.modelRoot || !this.idleMixer) return null;
    if (this.animActions.has(key)) return this.animActions.get(key);
    if (this.animLoadPromises.has(key)) return this.animLoadPromises.get(key);

    const spec = ANIMATION_CATALOG[key];
    const url = spec ? spec.url : resolveAnimationUrl(key);
    if (!url) return null;

    const sessionSeq = this._animSessionSeq;
    const promise = (async () => {
      try {
        const fbx = await loadFbxCached(this._fbxLoaderRef, url, spec?.label || key);
        if (this.disposed || sessionSeq !== this._animSessionSeq || !this.modelRoot || !this.idleMixer) {
          return null;
        }
        if (!fbx?.animations?.length) return null;
        const clip = this._bakeFbxClip(
          fbx,
          fbx.animations[0],
          `${this.isIris ? 'iris' : 'taleel'}_${key}`,
          spec || {}
        );
        if (!clip || this.disposed || sessionSeq !== this._animSessionSeq || !this.idleMixer) {
          return null;
        }
        return this._registerClipAction(key, clip, spec || {});
      } catch (_err) {
        return null;
      } finally {
        this.animLoadPromises.delete(key);
      }
    })();

    this.animLoadPromises.set(key, promise);
    return promise;
  }

  async _preloadKeyList(keys, sessionSeq) {
    const profile = getQualityProfile();
    const batchSize = profile.mobile ? 2 : 4;
    const pauseMs = profile.mobile ? 55 : 18;
    for (let i = 0; i < keys.length; i += batchSize) {
      if (this.disposed || sessionSeq !== this._animSessionSeq) return;
      const chunk = keys.slice(i, i + batchSize);
      await Promise.all(chunk.map((k) => this.ensureAnimAction(k)));
      if (this.disposed || sessionSeq !== this._animSessionSeq) return;
      await new Promise((resolve) => setTimeout(resolve, pauseMs));
    }
  }

  _startBackgroundAnimPreload() {
    if (this._bgPreloadStarted || this.disposed || !this._fbxLoaderRef) return;
    this._bgPreloadStarted = true;
    const sessionSeq = this._animSessionSeq;
    setTimeout(() => {
      if (this.disposed || sessionSeq !== this._animSessionSeq) return;
      void this._preloadKeyList(BACKGROUND_LOCOMOTION_KEYS, sessionSeq).then(() => {
        if (!this.disposed && sessionSeq === this._animSessionSeq) {
          this.preloadPistolPack();
        }
      });
    }, 320);
  }

  preloadPistolPack() {
    if (this._pistolPreloadStarted || this.disposed || !this._fbxLoaderRef) return;
    this._pistolPreloadStarted = true;
    const sessionSeq = this._animSessionSeq;
    void this._preloadKeyList(PISTOL_LOCOMOTION_KEYS, sessionSeq);
  }

  setDrunkMode(enabled) {
    this.drunkMode = Boolean(enabled);
    if (this.drunkMode) {
      void this.ensureAnimAction('drunk_idle');
      void this.ensureAnimAction('drunk_walk');
    }
    return this.drunkMode;
  }

  async playAction(animKey, opts = {}) {
    if (this.disposed || !animKey) return false;
    const spec = ANIMATION_CATALOG[animKey] || {};
    const loop = opts.loop !== undefined ? Boolean(opts.loop) : Boolean(spec.loop);
    const holdEnd = Boolean(opts.holdEnd);
    const timeScale = Number(opts.timeScale) > 0 ? Number(opts.timeScale) : 1.0;
    const cancelOnMove = opts.cancelOnMove !== undefined ? Boolean(opts.cancelOnMove) : (loop || holdEnd);
    const onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null;
    const onHalfway = typeof opts.onHalfway === 'function' ? opts.onHalfway : null;

    // Cancel overlapping action cleanly
    const token = (this._actionSeq = (this._actionSeq || 0) + 1);
    const action = await this.ensureAnimAction(animKey);
    if (!action || this.disposed || token !== this._actionSeq) return false;

    const THREE = this.THREE;
    const clip = this.animClips.get(animKey);
    const duration = Math.max(0.2, Number(opts.duration) || clip?.duration || 1.2);
    action.reset();
    if (loop) {
      action.setLoop(THREE.LoopRepeat);
      action.clampWhenFinished = false;
    } else {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    action.setEffectiveTimeScale(timeScale);
    action.play();

    this.activeActionOverlay = {
      key: animKey,
      action,
      loop,
      holdEnd,
      cancelOnMove,
      elapsed: 0,
      duration,
      timeScale,
      fadeIn: Math.max(0.06, Number(opts.fadeIn) || 0.14),
      fadeOut: Math.max(0.08, Number(opts.fadeOut) || 0.22),
      halfwayFired: false,
      onHalfway,
      onComplete
    };
    return true;
  }

  stopAction() {
    if (!this.activeActionOverlay && this.overlayBlend <= 0.002) return;
    const cb = this.activeActionOverlay?.onComplete;
    this.activeActionOverlay = null;
    if (typeof cb === 'function') {
      try { cb({ cancelled: true }); } catch (_err) {}
    }
  }

  _updateActionOverlayState(dt, isMoving = false) {
    const ov = this.activeActionOverlay;
    if (ov) {
      if (ov.cancelOnMove && isMoving && ov.elapsed > 0.22) {
        this.stopAction();
      } else {
        ov.elapsed += dt * (ov.timeScale || 1);
        if (!ov.halfwayFired && ov.elapsed >= ov.duration * 0.5) {
          ov.halfwayFired = true;
          if (typeof ov.onHalfway === 'function') {
            try { ov.onHalfway(ov.key); } catch (_err) {}
          }
        }
        if (!ov.loop && !ov.holdEnd && ov.elapsed >= ov.duration) {
          const cb = ov.onComplete;
          const finishedKey = ov.key;
          this.activeActionOverlay = null;
          if (typeof cb === 'function') {
            try { cb({ cancelled: false, key: finishedKey }); } catch (_err) {}
          }
        }
      }
    }

    let targetW = 0;
    const active = this.activeActionOverlay;
    if (active) {
      const fIn = Math.min(1, active.elapsed / active.fadeIn);
      if (active.loop || active.holdEnd) {
        targetW = fIn;
      } else {
        const rem = Math.max(0, active.duration - active.elapsed);
        const fOut = Math.min(1, rem / active.fadeOut);
        targetW = Math.min(fIn, fOut);
      }
    }
    this.overlayBlend += (targetW - this.overlayBlend) * dampAlpha(18, dt);
    if (this.overlayBlend < 0.003 && !this.activeActionOverlay) {
      this.overlayBlend = 0;
    }
  }

  // Retargets a Mixamo FBX clip via world-space delta quaternions & scaled hip translation
  // onto a baked Three.js AnimationClip directly keyed to character___rigged.glb bone names.
  _bakeFbxClip(fbxRoot, fbxClip, clipName = 'retargeted_clip', opts = {}) {
    const THREE = this.THREE;
    if (!this.modelRoot || !fbxRoot || !fbxClip) return null;
    const preserveHorizontalHips = Boolean(opts?.preserveHorizontalHips);
    const neutralizeYawDelta = Boolean(opts?.neutralizeYawDelta);
    const normalizeLadderY = Boolean(opts?.normalizeLadderY);
    const startFrac = Math.max(0, Math.min(0.88, Number(opts?.startFrac) || 0));
    const endFrac = Math.max(startFrac + 0.06, Math.min(1, Number(opts?.endFrac) || 1));

    this.modelRoot.position.set(0, 0, 0);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.scale.setScalar(1.0);
    this._resetAllBonesToRest();
    this.rigRoot.position.set(0, 0, 0);
    this.rigRoot.quaternion.identity();
    this.rigRoot.scale.setScalar(1.0);
    this.rigRoot.updateMatrixWorld(true);

    // Match modelRoot yaw=PI orientation on fbxRoot so world deltas are in exact shared world frame
    fbxRoot.position.set(0, 0, 0);
    fbxRoot.rotation.set(0, Math.PI, 0);
    fbxRoot.scale.setScalar(1.0);
    fbxRoot.updateMatrixWorld(true);

    const fbxBones = new Map();
    const fbxRestWorld = new Map();
    fbxRoot.traverse((obj) => {
      if (!obj.isBone) return;
      const key = this._normalizeBoneKey(obj.name);
      if (this.bones[key]) {
        fbxBones.set(key, obj);
        const q = new THREE.Quaternion();
        obj.getWorldQuaternion(q);
        fbxRestWorld.set(key, q);
      }
    });

    const matchedKeys = [];
    // Traverse in hierarchy order so parent transforms evaluate cleanly
    this.modelRoot.traverse((obj) => {
      if (obj.isBone && fbxBones.has(obj.name)) {
        matchedKeys.push(obj.name);
      }
    });
    if (!matchedKeys.length) return null;

    const sampleFps = 36;
    const rawDuration = Math.max(0.25, fbxClip.duration || 1.2);
    const startTime = rawDuration * startFrac;
    const endTime = rawDuration * endFrac;
    const duration = Math.max(0.22, endTime - startTime);
    const frameCount = Math.max(8, Math.ceil(duration * sampleFps) + 1);
    const times = new Float32Array(frameCount);
    const quatBuffers = new Map();
    matchedKeys.forEach((k) => {
      quatBuffers.set(k, new Float32Array(frameCount * 4));
    });

    const fbxHipBone = fbxBones.get('mixamorigHips') || null;
    const glbHipBone = this.bones.mixamorigHips || null;
    const restHipPos = this.restLocalPositions.get('mixamorigHips') || null;
    const fbxHipRestPos = new THREE.Vector3();
    const glbHipRestWorld = new THREE.Vector3();
    if (fbxHipBone) {
      fbxHipBone.getWorldPosition(fbxHipRestPos);
    }
    if (glbHipBone) {
      glbHipBone.getWorldPosition(glbHipRestWorld);
    }
    const useHipPosTrack = Boolean(fbxHipBone && glbHipBone && restHipPos && fbxHipRestPos.y > 1e-3);
    const hipPosBuffer = useHipPosTrack ? new Float32Array(frameCount * 3) : null;
    const hipScaleY = useHipPosTrack ? (this.hipsRestLocalY / fbxHipRestPos.y) : 1.0;
    const worldHipScale = useHipPosTrack && glbHipRestWorld.y > 1e-3 ? (glbHipRestWorld.y / fbxHipRestPos.y) : hipScaleY;
    const targetHipW = new THREE.Vector3();

    const fbxMixer = new THREE.AnimationMixer(fbxRoot);
    const fbxAction = fbxMixer.clipAction(fbxClip);
    fbxAction.play();

    const qFbx = new THREE.Quaternion();
    const pFbxHip = new THREE.Vector3();
    const deltaW = new THREE.Quaternion();
    const targetW = new THREE.Quaternion();
    const parentWorldInv = new THREE.Quaternion();
    const outLocal = new THREE.Quaternion();
    const yawEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    const qUndoYaw = new THREE.Quaternion();
    const worldYAxis = new THREE.Vector3(0, 1, 0);
    let hipStartYaw = 0;
    let hipStartYRaw = 0;
    let hipStartXRaw = 0;
    let hipStartZRaw = 0;
    let hasFrame0Yaw = false;

    try {
      for (let f = 0; f < frameCount; f += 1) {
        const localT = (f / (frameCount - 1)) * duration;
        const sampleT = startTime + localT;
        times[f] = localT;
        fbxMixer.setTime(sampleT);
        fbxRoot.updateMatrixWorld(true);

        let frameYawUndo = 0;
        if (neutralizeYawDelta && fbxHipBone) {
          fbxHipBone.getWorldQuaternion(qFbx);
          yawEuler.setFromQuaternion(qFbx, 'YXZ');
          if (!hasFrame0Yaw) {
            hipStartYaw = yawEuler.y;
            hasFrame0Yaw = true;
          } else {
            let dy = yawEuler.y - hipStartYaw;
            dy = Math.atan2(Math.sin(dy), Math.cos(dy));
            frameYawUndo = -dy;
          }
        }
        qUndoYaw.setFromAxisAngle(worldYAxis, frameYawUndo);

        if (hipPosBuffer && fbxHipBone) {
          fbxHipBone.getWorldPosition(pFbxHip);
          if (f === 0) {
            hipStartXRaw = pFbxHip.x;
            hipStartYRaw = pFbxHip.y;
            hipStartZRaw = pFbxHip.z;
          }
          const hOff = f * 3;
          if (preserveHorizontalHips && glbHipBone?.parent) {
            glbHipBone.parent.updateMatrixWorld(true);
            targetHipW.set(
              glbHipRestWorld.x + (pFbxHip.x - hipStartXRaw) * worldHipScale,
              pFbxHip.y * worldHipScale,
              glbHipRestWorld.z + (pFbxHip.z - hipStartZRaw) * worldHipScale
            );
            glbHipBone.parent.worldToLocal(targetHipW);
            hipPosBuffer[hOff] = targetHipW.x;
            hipPosBuffer[hOff + 1] = targetHipW.y;
            hipPosBuffer[hOff + 2] = targetHipW.z;
          } else if (normalizeLadderY) {
            hipPosBuffer[hOff] = restHipPos.x;
            hipPosBuffer[hOff + 1] = this.hipsRestLocalY + (pFbxHip.y - hipStartYRaw) * hipScaleY;
            hipPosBuffer[hOff + 2] = restHipPos.z;
          } else {
            hipPosBuffer[hOff] = restHipPos.x;
            hipPosBuffer[hOff + 1] = pFbxHip.y * hipScaleY;
            hipPosBuffer[hOff + 2] = restHipPos.z;
          }
        }

        for (let i = 0; i < matchedKeys.length; i += 1) {
          const k = matchedKeys[i];
          const fb = fbxBones.get(k);
          const gb = this.bones[k];
          const buf = quatBuffers.get(k);

          fb.getWorldQuaternion(qFbx);
          if (neutralizeYawDelta && frameYawUndo !== 0) {
            qFbx.premultiply(qUndoYaw);
          }
          deltaW.copy(fbxRestWorld.get(k)).invert().premultiply(qFbx);
          targetW.multiplyQuaternions(deltaW, this.restWorldQuats.get(k));

          gb.parent.updateMatrixWorld(true);
          gb.parent.getWorldQuaternion(parentWorldInv).invert();
          outLocal.multiplyQuaternions(parentWorldInv, targetW);
          gb.quaternion.copy(outLocal);
          gb.updateMatrixWorld(true);

          const off = f * 4;
          buf[off] = outLocal.x;
          buf[off + 1] = outLocal.y;
          buf[off + 2] = outLocal.z;
          buf[off + 3] = outLocal.w;
        }
      }
    } finally {
      try { fbxMixer.stopAllAction(); } catch (_err) {}
    }

    // Restore rest pose on character after baking
    this._resetAllBonesToRest();

    const tracks = matchedKeys.map(
      (k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, quatBuffers.get(k))
    );
    if (hipPosBuffer) {
      tracks.push(new THREE.VectorKeyframeTrack('mixamorigHips.position', times, hipPosBuffer));
    }
    return new THREE.AnimationClip(clipName, duration, tracks);
  }

  _applyClipWeightMap(weightsMap, timeScalesMap = null, immediate = false) {
    const kissW = Math.max(0, Math.min(1, this.kissBlend || 0));
    const ovKey = this.activeActionOverlay?.key || null;
    const ovW = Math.max(0, Math.min(1, this.overlayBlend || 0)) * (1 - kissW);
    const locoScale = Math.max(0, (1 - kissW) * (1 - ovW));

    const shortKissKey = this.isIris ? 'iris_short_kiss' : 'tal_short_kiss';
    const longKissKey = this.isIris ? 'iris_kiss' : 'tal_kiss';

    const alpha = immediate ? 1 : dampAlpha(12.5, this._animDt || (1 / 60));
    let smoothSum = 0;

    this.animActions.forEach((action, key) => {
      if (!action || key === shortKissKey || key === longKissKey) return;
      const targetW = weightsMap?.get(key) || 0;
      const prevW = this._smoothedAnimWeights.get(key) || 0;
      let nextW = immediate ? targetW : (prevW + (targetW - prevW) * alpha);
      if (nextW < 0.002 && targetW <= 0.002) nextW = 0;
      this._smoothedAnimWeights.set(key, nextW);
      smoothSum += nextW;
    });

    const norm = smoothSum > 0.001 ? (1 / smoothSum) : 1;

    this.animActions.forEach((action, key) => {
      if (!action) return;
      if (key === shortKissKey) {
        action.setEffectiveWeight(this.kissKind === 'short' ? kissW : 0);
        action.setEffectiveTimeScale(1.0);
        return;
      }
      if (key === longKissKey) {
        action.setEffectiveWeight(this.kissKind === 'long' ? kissW : 0);
        action.setEffectiveTimeScale(1.0);
        return;
      }
      const smoothedW = (this._smoothedAnimWeights.get(key) || 0) * norm;
      if (ovKey && key === ovKey && ovW > 0.001) {
        const baseW = smoothedW * locoScale;
        action.setEffectiveWeight(Math.min(1, baseW + ovW));
        action.setEffectiveTimeScale(this.activeActionOverlay?.timeScale || 1.0);
        return;
      }
      const w = smoothedW * locoScale;
      action.setEffectiveWeight(w);
      if (w > 0.001 && timeScalesMap && timeScalesMap.has(key)) {
        action.setEffectiveTimeScale(timeScalesMap.get(key));
      } else {
        action.setEffectiveTimeScale(1.0);
      }
    });
  }

  _setClipWeights(idleW, walkW, runW, walkScale = 1, runScale = 1) {
    const wMap = this._animWeights;
    const tsMap = this._animTimeScales;
    wMap.clear();
    tsMap.clear();
    wMap.set('idle', idleW);
    wMap.set('walk', walkW);
    wMap.set('run', runW);
    tsMap.set('walk', walkScale);
    tsMap.set('run', runScale);
    this._applyClipWeightMap(wMap, tsMap, true);
  }

  _resetAllBonesToRest() {
    this.restLocalQuats.forEach((q, name) => {
      const b = this.bones[name];
      if (b) b.quaternion.copy(q);
    });
    this.restLocalPositions.forEach((p, name) => {
      const b = this.bones[name];
      if (b) b.position.copy(p);
    });
    this.rigRoot.updateMatrixWorld(true);
  }

  _setHeadHidden(hidden) {
    this._isHeadHidden = Boolean(hidden);
    const scaleVal = hidden ? 0.0001 : 1.0;
    if (this.bones.mixamorigHead) {
      this.bones.mixamorigHead.scale.setScalar(scaleVal);
    }
    if (this.bones.mixamorigNeck) {
      this.bones.mixamorigNeck.scale.setScalar(scaleVal);
    }
    if (this.bones.mixamorigNeck1) {
      this.bones.mixamorigNeck1.scale.setScalar(scaleVal);
    }
    if (this.bones.mixamorigNeck2) {
      this.bones.mixamorigNeck2.scale.setScalar(scaleVal);
    }
    if (Array.isArray(this.skinnedMeshes)) {
      this.skinnedMeshes.forEach((m) => {
        const nm = String(m?.name || '').toLowerCase();
        if (
          nm.includes('avatarhead') ||
          nm.includes('haircut') ||
          nm.includes('hair') ||
          nm.includes('glasses') ||
          nm.includes('earring') ||
          nm.includes('eyeball') ||
          nm.includes('cornea') ||
          nm.includes('eyelash') ||
          nm.includes('teeth')
        ) {
          if (!hidden && this._studioHideHair && isHairMeshNode(m)) {
            m.visible = false;
          } else {
            m.visible = !hidden;
          }
        }
      });
    }
    if (this._outfitHeadGroup) {
      this._outfitHeadGroup.visible = !hidden;
    }
    if (Array.isArray(this._studioHeadGroups)) {
      this._studioHeadGroups.forEach((grp) => {
        if (grp) grp.visible = !hidden;
      });
    }
  }

  async applyOutfit(outfitSpec, avatarModelSpec = null, targetOutfitState = null) {
    if (this.disposed) return false;
    if (outfitSpec) {
      this.activeOutfitSpec = outfitSpec;
    }
    if (avatarModelSpec) {
      this.activeAvatarModelSpec = avatarModelSpec;
    }
    if (targetOutfitState) {
      this.activeTargetOutfitState = targetOutfitState;
    }

    if (this.loading || this._outfitSwapInFlight) {
      this._queuedOutfitApply = {
        outfitSpec: this.activeOutfitSpec,
        avatarModelSpec: this.activeAvatarModelSpec,
        targetOutfitState: this.activeTargetOutfitState
      };
      if (this._activeSwapPromise) {
        return this._activeSwapPromise;
      }
      return false;
    }

    this._outfitSwapInFlight = true;
    const runSwapLoop = async () => {
      try {
        while (!this.disposed) {
          this._queuedOutfitApply = null;
          const specToApply = this.activeOutfitSpec || getOutfitSpec('original_fit');
          let targetUrl = resolveAvatarModelUrl(this.activeAvatarModelSpec, Boolean(this.isIris));
          if (!this.activeAvatarModelSpec && specToApply?.modelPreset === 'alt_rig') {
            targetUrl = this.altModelUrl || (this.isIris ? DEFAULT_CHARACTER_URL : DEFAULT_IRIS_URL);
          }

          if (this._gltfLoaderRef && this._sceneRef && targetUrl && this.activeModelUrl !== targetUrl) {
            const sceneRef = this._sceneRef;
            const gltfLoader = this._gltfLoaderRef;
            const fbxLoader = this._fbxLoaderRef;
            const fbxUrls = { ...this._fbxUrls };
            const savedVisible = Boolean(this.rigRoot?.visible);

            this.ready = false;
            this.currentMode = null;
            this.hasInitializedTargets = false;
            this.walkBlend = 0;
            this.runBlend = 0;
            this.weaponBlend = 0;
            this.aimBlend = 0;
            this.reloadPoseBlend = 0;
            this.smoothedReachRight = 0;
            if (this.idleMixer) {
              try { this.idleMixer.stopAllAction(); } catch (_err) {}
              this.idleMixer = null;
            }
            this._animSessionSeq += 1;
            this._bgPreloadStarted = false;
            this._pistolPreloadStarted = false;
            this.animActions.clear();
            this.animClips.clear();
            this.animLoadPromises.clear();
            this._smoothedAnimWeights.clear();
            this.activeActionOverlay = null;
            this.overlayBlend = 0;
            this.idleAction = null;
            this.idleClip = null;
            this.walkAction = null;
            this.walkClip = null;
            this.runAction = null;
            this.runClip = null;
            this.shortKissAction = null;
            this.shortKissClip = null;
            this.kissAction = null;
            this.kissClip = null;
            this.idleClipLoaded = false;
            this.walkClipLoaded = false;
            this.runClipLoaded = false;
            this.shortKissClipLoaded = false;
            this.kissClipLoaded = false;
            this.kissActive = false;
            this.kissBlend = 0;
            if (this._outfitTorsoGroup?.parent) this._outfitTorsoGroup.parent.remove(this._outfitTorsoGroup);
            if (this._outfitHeadGroup?.parent) this._outfitHeadGroup.parent.remove(this._outfitHeadGroup);
            this._outfitTorsoGroup = null;
            this._outfitHeadGroup = null;
            this._studioItemGroups?.forEach((g) => g?.parent?.remove(g));
            this._studioDisposables?.forEach((d) => { try { d?.dispose?.(); } catch (_err) {} });
            this._studioItemGroups = [];
            this._studioHeadGroups = [];
            this._studioDisposables = [];
            this._studioSkinSampler = null;
            this._studioSamplerModelRoot = null;
            if (this.modelRoot) {
              this.modelRoot.traverse((obj) => {
                if (!obj.isMesh || !obj.material) return;
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => m?.dispose?.());
              });
              if (this.modelRoot.parent) this.modelRoot.parent.remove(this.modelRoot);
            }
            this.modelRoot = null;
            this.skinnedMeshes = [];
            this.morphTargets = [];
            this.hasFacialMorphs = false;
            this._morphValues.clear();
            this._morphZeroed = true;
            this.bones = {};
            this.restLocalQuats.clear();
            this.restLocalPositions.clear();
            this.restWorldQuats.clear();
            this.sides = { left: null, right: null };

            await this.load(gltfLoader, sceneRef, targetUrl, fbxLoader, fbxUrls.idle, fbxUrls.walk, fbxUrls.run, {
              skeletonUtils: this._skeletonUtilsRef,
              shortKissUrl: fbxUrls.shortKiss,
              kissUrl: fbxUrls.kiss
            });
            if (this.rigRoot) this.rigRoot.visible = savedVisible;
          }

          if (this._queuedOutfitApply && !this.disposed) {
            if (this._queuedOutfitApply.outfitSpec) this.activeOutfitSpec = this._queuedOutfitApply.outfitSpec;
            if (this._queuedOutfitApply.avatarModelSpec) this.activeAvatarModelSpec = this._queuedOutfitApply.avatarModelSpec;
            if (this._queuedOutfitApply.targetOutfitState) this.activeTargetOutfitState = this._queuedOutfitApply.targetOutfitState;
            continue;
          }

          if (this.ready && specToApply) {
            applyOutfitToCharacterRig(this, specToApply);
            const savedAll = this.activeTargetOutfitState || loadSavedOutfitState()?.[this.isIris ? 'iris' : 'taleel'];
            const studioCatalog = await fetchStudioDriveItems({ force: true }).catch(() => []);
            if (!this.disposed && this.ready) {
              await applyStudioItemsToCharacterRig(this, studioCatalog, savedAll);
            }
            return true;
          }
          return false;
        }
        return false;
      } finally {
        this._outfitSwapInFlight = false;
        this._activeSwapPromise = null;
      }
    };
    this._activeSwapPromise = runSwapLoop();
    return this._activeSwapPromise;
  }

  // Applies a world-space Euler offset onto a bone's current orientation (preserving world axis convention:
  // character facing -Z -> +X right, +Y up, -Z fwd).
  _applyWorldBoneOffset(boneName, rx, ry, rz, blend = 1.0) {
    const b = this.bones[boneName];
    if (!b || !b.parent) return;
    b.updateWorldMatrix(true, false);
    b.getWorldQuaternion(this._q1);
    this._euler.set(rx, ry, rz, 'YXZ');
    this._q2.setFromEuler(this._euler);
    this._q3.multiplyQuaternions(this._q2, this._q1);
    b.parent.getWorldQuaternion(this._q4).invert();
    this._q4.multiply(this._q3);
    if (blend >= 0.999) {
      b.quaternion.copy(this._q4);
    } else {
      b.quaternion.slerp(this._q4, blend);
    }
    b.updateWorldMatrix(false, false);
  }

  _disposeFoodProp() {
    if (!this.foodPropGroup) return;
    if (this.foodPropGroup.parent) {
      this.foodPropGroup.parent.remove(this.foodPropGroup);
    }
    this.foodPropGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    this.foodPropGroup = null;
  }

  _buildFoodPropMesh(foodItem) {
    const THREE = this.THREE;
    const grp = new THREE.Group();
    grp.name = 'HeldFoodProp';
    const idAndName = `${foodItem?.id || ''} ${foodItem?.name || ''}`.toLowerCase();
    const isDrink = /water|slush|energy|latte|tea|soda|drink|coffee/.test(idAndName);
    const isBowl = /ramen|udon|bowl|soup|pad_thai|chow_mein/.test(idAndName);

    if (isDrink) {
      const isBottle = /water|tea|soda/.test(idAndName);
      const bodyColor = /slush/.test(idAndName)
        ? 0xff5ac8
        : /energy/.test(idAndName)
          ? 0x1ee8b5
          : /latte|coffee/.test(idAndName)
            ? 0xefe6d8
            : /tea/.test(idAndName)
              ? 0x7acc62
              : /soda/.test(idAndName)
                ? 0xffbe3b
                : 0x52dcff;
      const cupMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.28,
        metalness: isBottle ? 0.12 : 0.06,
        transparent: true,
        opacity: 0.92
      });
      const capMat = new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 0.35, metalness: 0.08 });
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(isBottle ? 0.032 : 0.038, 0.028, isBottle ? 0.165 : 0.135, 16),
        cupMat
      );
      cup.position.y = isBottle ? 0.06 : 0.05;
      grp.add(cup);

      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(isBottle ? 0.014 : 0.04, isBottle ? 0.016 : 0.04, isBottle ? 0.022 : 0.012, 14),
        capMat
      );
      lid.position.y = isBottle ? 0.152 : 0.122;
      grp.add(lid);

      if (!isBottle) {
        const straw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0035, 0.0035, 0.065, 8),
          new THREE.MeshStandardMaterial({ color: 0xff4ad8, roughness: 0.3 })
        );
        straw.position.set(0.01, 0.148, 0);
        straw.rotation.z = -0.18;
        grp.add(straw);
      }
    } else if (isBowl) {
      const bowlMat = new THREE.MeshStandardMaterial({ color: 0x1c1e2b, roughness: 0.38, metalness: 0.15 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.42 });
      const brothMat = new THREE.MeshStandardMaterial({ color: 0xd97f30, roughness: 0.22 });
      const noodleMat = new THREE.MeshStandardMaterial({ color: 0xf7d88a, roughness: 0.65 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0xe3be88, roughness: 0.7 });

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.044, 0.068, 18), bowlMat);
      bowl.position.y = 0.018;
      grp.add(bowl);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.004, 8, 20), rimMat);
      band.rotation.x = Math.PI * 0.5;
      band.position.y = 0.05;
      grp.add(band);

      const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.006, 16), brothMat);
      broth.position.y = 0.044;
      grp.add(broth);

      const noodles = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.012, 8, 14), noodleMat);
      noodles.rotation.x = Math.PI * 0.5;
      noodles.position.set(-0.006, 0.05, 0.005);
      grp.add(noodles);

      const stickA = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0014, 0.155, 6), woodMat);
      stickA.position.set(0.024, 0.058, -0.01);
      stickA.rotation.set(0.35, 0.12, -1.08);
      grp.add(stickA);
    } else {
      // Takeout snack box / hot food carton
      const boxColor = /donut/.test(idAndName) ? 0xff77c8 : (/chips|taquitos|jerky/.test(idAndName) ? 0xf59f38 : 0xf4efe6);
      const boxMat = new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.58, metalness: 0.04 });
      const labelMat = new THREE.MeshStandardMaterial({ color: 0x161c2e, roughness: 0.45 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.056, 0.092), boxMat);
      box.position.y = 0.02;
      grp.add(box);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.018, 0.042), labelMat);
      strip.position.y = 0.026;
      grp.add(strip);
    }

    return grp;
  }

  setHeldFood(foodItem) {
    if (!foodItem) {
      this.clearHeldFood();
      return;
    }
    if (this.heldFoodItem && this.heldFoodItem.id === foodItem.id && this.foodPropGroup) {
      this.heldFoodItem = foodItem;
      return;
    }
    this._disposeFoodProp();
    this.heldFoodItem = { ...foodItem };
    this.eatActive = false;
    this.eatTimer = 0;
    this._onEatComplete = null;
    this.foodPropGroup = this._buildFoodPropMesh(this.heldFoodItem);
    this.foodPropGroup.visible = false;
    if (this.rigRoot?.parent) {
      this.rigRoot.parent.add(this.foodPropGroup);
    }
  }

  clearHeldFood() {
    this.heldFoodItem = null;
    this.eatActive = false;
    this.eatTimer = 0;
    this.eatBlend = 0;
    this.holdFoodBlend = 0;
    this._onEatComplete = null;
    this._disposeFoodProp();
  }

  triggerEat(foodItem = null, onEatComplete = null) {
    const targetFood = foodItem || this.heldFoodItem;
    if (!targetFood) return false;
    if (!this.heldFoodItem || this.heldFoodItem.id !== targetFood.id || !this.foodPropGroup) {
      this.setHeldFood(targetFood);
    }
    const idAndName = `${targetFood?.id || ''} ${targetFood?.name || ''}`.toLowerCase();
    const isDrink = /water|slush|energy|latte|tea|soda|drink|coffee/.test(idAndName);
    this.eatActive = true;
    this.eatTimer = 0;
    this.eatDuration = 2.15;
    this._onEatComplete = typeof onEatComplete === 'function' ? onEatComplete : null;
    if (isDrink && this.currentMode !== 'car_interior' && this.currentMode !== 'car_exterior' && this.currentMode !== 'car_passenger') {
      void this.playAction('drinking', { loop: false, duration: 2.3, cancelOnMove: false });
    }
    return true;
  }

  triggerTalk(durationSec = 2.4, intensity = 1.0) {
    const dur = Math.max(0.25, Number(durationSec) || 2.4);
    this.talkTimer = Math.max(this.talkTimer, dur);
    this.talkIntensity = Math.max(0.2, Math.min(1.25, Number(intensity) || 1.0));
    return true;
  }

  setTalking(active, intensity = 1.0) {
    this.talkContinuous = Boolean(active);
    if (active) {
      this.talkIntensity = Math.max(0.2, Math.min(1.25, Number(intensity) || 1.0));
    }
  }

  triggerExpression(kind = 'smile', durationSec = 2.4) {
    const normalized = String(kind || 'neutral').toLowerCase();
    const dur = Number(durationSec);
    if (normalized === 'neutral' || (Number.isFinite(dur) && dur <= 0)) {
      this.cinematicExpression = 'neutral';
      this.cinematicExpressionTimer = 0;
      this.smileTimer = 0;
      return;
    }
    const safeDur = Math.max(0.4, Number.isFinite(dur) ? dur : 2.6);
    if (normalized === 'smile' || normalized === 'happy') {
      this.smileTimer = Math.max(this.smileTimer, safeDur);
    }
    this.cinematicExpression = normalized;
    this.cinematicExpressionTimer = safeDur;
  }

  triggerGesture(kind = 'nod', durationSec = 1.4) {
    const normalized = String(kind || 'nod').toLowerCase();
    const dur = Math.max(0.35, Number(durationSec) || 1.4);
    this.cinematicGesture = { kind: normalized, timer: 0, duration: dur };
  }

  setCinematicPosture(posture = 'standing') {
    const allowed = ['standing', 'sit', 'lean'];
    this.cinematicPosture = allowed.includes(posture) ? posture : 'standing';
  }

  setCinematicLookOffset(yaw = 0, pitch = 0) {
    this.cinematicLookYaw = Math.max(-0.85, Math.min(0.85, Number(yaw) || 0));
    this.cinematicLookPitch = Math.max(-0.4, Math.min(0.4, Number(pitch) || 0));
  }

  clearCinematicOverrides() {
    this.cinematicExpression = 'neutral';
    this.cinematicExpressionTimer = 0;
    this.cinematicGesture = null;
    this.cinematicPosture = 'standing';
    this.cinematicLookYaw = 0;
    this.cinematicLookPitch = 0;
    this.setTalking(false);
  }

  _applyCinematicPoseOverlay(dt) {
    // 1. Subtle head gaze toward dialogue partner
    if (Math.abs(this.cinematicLookYaw) > 0.008 || Math.abs(this.cinematicLookPitch) > 0.008) {
      this._applyWorldBoneOffset('mixamorigNeck', this.cinematicLookPitch * 0.45, this.cinematicLookYaw * 0.45, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigHead', this.cinematicLookPitch * 0.55, this.cinematicLookYaw * 0.55, 0, 1.0);
    }

    // 2. Seated or leaning posture offsets (used when sitting on benches/curbs or leaning against car/wall)
    if (this.cinematicPosture === 'sit' && this.currentMode !== 'car_passenger' && this.currentMode !== 'car_interior' && this.currentMode !== 'car_exterior') {
      this._applyWorldBoneOffset('mixamorigSpine', -0.08, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftUpLeg', 1.46, 0.03, -0.03, 1.0);
      this._applyWorldBoneOffset('mixamorigRightUpLeg', 1.46, -0.03, 0.03, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftLeg', -1.42, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigRightLeg', -1.42, 0, 0, 1.0);
    } else if (this.cinematicPosture === 'lean') {
      this._applyWorldBoneOffset('mixamorigSpine', -0.11, 0.04, -0.06, 1.0);
      this._applyWorldBoneOffset('mixamorigSpine1', -0.05, 0, -0.04, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftArm', 0.14, 0, 0.12, 1.0);
      this._applyWorldBoneOffset('mixamorigRightArm', 0.16, 0, -0.12, 1.0);
    }

    // 3. Timed procedural gestures (nod, shake_head, explain, shrug, point, wave, lean_in)
    if (!this.cinematicGesture) return;
    const g = this.cinematicGesture;
    g.timer += dt;
    if (g.timer >= g.duration) {
      this.cinematicGesture = null;
      return;
    }
    const p = g.timer / g.duration;
    const fadeIn = Math.min(1, p / 0.18);
    const fadeOut = Math.min(1, (1 - p) / 0.22);
    const env = fadeIn * fadeOut;

    if (g.kind === 'nod') {
      const pitch = Math.sin(p * Math.PI * 3.0) * 0.22 * env;
      this._applyWorldBoneOffset('mixamorigNeck', pitch * 0.4, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigHead', pitch * 0.65, 0, 0, 1.0);
    } else if (g.kind === 'shake_head') {
      const yaw = Math.sin(p * Math.PI * 4.0) * 0.28 * env;
      this._applyWorldBoneOffset('mixamorigNeck', 0, yaw * 0.35, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigHead', 0, yaw * 0.65, 0, 1.0);
    } else if (g.kind === 'explain' || g.kind === 'talk_gesture') {
      const wave = Math.sin(p * Math.PI * 2.5) * env;
      this._applyWorldBoneOffset('mixamorigSpine1', 0.04 * env, 0.05 * wave, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigRightArm', 0.34 * env, 0.12 * env, -0.22 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigRightForeArm', 0.68 * env + 0.18 * wave, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftForeArm', 0.42 * env - 0.14 * wave, 0, 0, 1.0);
    } else if (g.kind === 'shrug') {
      this._applyWorldBoneOffset('mixamorigLeftShoulder', 0, 0, -0.14 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigRightShoulder', 0, 0, 0.14 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftArm', 0.22 * env, -0.18 * env, 0.28 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigRightArm', 0.22 * env, 0.18 * env, -0.28 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftForeArm', 0.72 * env, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigRightForeArm', 0.72 * env, 0, 0, 1.0);
    } else if (g.kind === 'point') {
      this._applyWorldBoneOffset('mixamorigRightArm', 0.92 * env, -0.06 * env, -0.15 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigRightForeArm', 0.22 * env, 0, 0, 1.0);
    } else if (g.kind === 'wave') {
      const w = Math.sin(p * Math.PI * 5.0) * 0.26 * env;
      this._applyWorldBoneOffset('mixamorigRightArm', 0.35 * env, 0, -1.05 * env, 1.0);
      this._applyWorldBoneOffset('mixamorigRightForeArm', 1.15 * env, 0, w, 1.0);
    } else if (g.kind === 'lean_in') {
      this._applyWorldBoneOffset('mixamorigSpine', 0.18 * env, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigSpine1', 0.12 * env, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigNeck', -0.08 * env, 0, 0, 1.0);
    }
  }

  triggerKiss(kind = 'short', onComplete = null) {
    const isLong = kind === 'long';
    const action = isLong ? (this.kissAction || this.shortKissAction) : (this.shortKissAction || this.kissAction);
    const clip = isLong ? (this.kissClip || this.shortKissClip) : (this.shortKissClip || this.kissClip);
    if (!this.ready || !this.idleMixer || !action || !clip) return false;

    const THREE = this.THREE;
    this.eatActive = false;
    this.kissKind = isLong && this.kissAction ? 'long' : 'short';
    this.kissDuration = Math.max(0.6, clip.duration || (this.kissKind === 'long' ? 7.067 : 3.733));
    this.kissTimer = 0;
    this.kissActive = true;
    this._onKissComplete = typeof onComplete === 'function' ? onComplete : null;
    this.smileTimer = Math.max(this.smileTimer, this.kissDuration + 1.4);

    if (this.shortKissAction && this.shortKissAction !== action) {
      this.shortKissAction.setEffectiveWeight(0);
    }
    if (this.kissAction && this.kissAction !== action) {
      this.kissAction.setEffectiveWeight(0);
    }
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.setEffectiveTimeScale(1.0);
    action.play();
    return true;
  }

  cancelKiss() {
    if (!this.kissActive && this.kissBlend <= 0.002) return;
    this.kissActive = false;
    this._onKissComplete = null;
  }

  _updateKissState(dt) {
    if (this.kissActive) {
      this.kissTimer += dt;
      if (this.kissTimer >= this.kissDuration) {
        const cb = this._onKissComplete;
        this.kissActive = false;
        this._onKissComplete = null;
        if (typeof cb === 'function') {
          cb(this.kissKind);
        }
      }
    }
    let kissTarget = 0;
    if (this.kissActive) {
      const fadeIn = Math.min(1, this.kissTimer / 0.22);
      const fadeOut = Math.min(1, Math.max(0, (this.kissDuration - this.kissTimer) / 0.32));
      kissTarget = Math.min(fadeIn, fadeOut);
    }
    this.kissBlend += (kissTarget - this.kissBlend) * dampAlpha(16, dt);
    if (this.kissBlend < 0.002 && !this.kissActive) {
      this.kissBlend = 0;
    }
  }

  triggerBlink(doubleBlink = false) {
    this.blinkPhase = 0.0001;
    if (doubleBlink) {
      this.blinkDoubleQueued = true;
      this.blinkDoubleDelay = 0.14;
    }
  }

  _applyFacialMorphValues(valuesMap) {
    for (let i = 0; i < this.morphTargets.length; i += 1) {
      const entry = this.morphTargets[i];
      const dict = entry.dict;
      const inf = entry.influences;
      if (!dict || !inf) continue;
      for (let m = 0; m < DRIVEN_FACIAL_MORPHS.length; m += 1) {
        const key = DRIVEN_FACIAL_MORPHS[m];
        const idx = dict[key];
        if (idx !== undefined) {
          const val = valuesMap ? (valuesMap.get(key) || 0) : 0;
          if (Math.abs((inf[idx] || 0) - val) > 0.002 || (val === 0 && inf[idx] !== 0)) {
            inf[idx] = val;
          }
        }
      }
    }
  }

  _updateFacialBlendShapes(dt, isHeadVisible = true) {
    if (!this.hasFacialMorphs) return;
    if (!isHeadVisible) {
      if (!this._morphZeroed) {
        this._applyFacialMorphValues(null);
        this._morphZeroed = true;
      }
      this._morphAccumDt = 0.05;
      return;
    }

    this._morphAccumDt += Math.min(0.08, Math.max(0.001, dt || 0.016));
    if (this._morphAccumDt < 0.042 && !this._morphZeroed) return;
    const stepDt = Math.min(0.12, this._morphAccumDt);
    this._morphAccumDt = 0;
    this._morphZeroed = false;

    // 1. Natural involuntary blinking + occasional double-blink
    if (this.blinkPhase > 0) {
      this.blinkPhase += stepDt;
      const blinkDur = 0.185;
      if (this.blinkPhase >= blinkDur) {
        this.blinkPhase = 0;
        if (this.blinkDoubleQueued) {
          this.blinkDoubleQueued = false;
          this.blinkDoubleDelay = 0.13 + Math.random() * 0.08;
        } else {
          this.blinkTimer = 2.2 + Math.random() * 3.1;
        }
      }
    } else if (this.blinkDoubleDelay > 0) {
      this.blinkDoubleDelay -= stepDt;
      if (this.blinkDoubleDelay <= 0) {
        this.blinkDoubleDelay = 0;
        this.blinkPhase = 0.0001;
      }
    } else {
      this.blinkTimer -= stepDt;
      if (this.blinkTimer <= 0) {
        this.blinkPhase = 0.0001;
        this.blinkDoubleQueued = Math.random() < 0.19;
      }
    }

    let blinkAmt = 0;
    if (this.blinkPhase > 0) {
      const p = this.blinkPhase;
      if (p < 0.062) {
        blinkAmt = p / 0.062;
      } else if (p < 0.092) {
        blinkAmt = 1;
      } else {
        blinkAmt = Math.max(0, 1 - (p - 0.092) / 0.093);
      }
      // Smoothstep easing for natural eyelid speed
      blinkAmt = blinkAmt * blinkAmt * (3 - 2 * blinkAmt);
    }

    // 2. Talking lip-sync + chewing + warm smile expressions
    if (this.talkTimer > 0) {
      this.talkTimer = Math.max(0, this.talkTimer - stepDt);
    }
    if (this.smileTimer > 0) {
      this.smileTimer = Math.max(0, this.smileTimer - stepDt);
    }

    const talkingActive = Boolean(this.talkContinuous || this.talkTimer > 0);
    this.talkBlend += ((talkingActive ? 1 : 0) - this.talkBlend) * dampAlpha(talkingActive ? 16 : 12, stepDt);
    if (this.talkBlend < 0.003 && !talkingActive) this.talkBlend = 0;

    const smilingActive = Boolean(this.smileTimer > 0 || this.eatBlend > 0.2);
    this.smileBlend += ((smilingActive ? 1 : 0) - this.smileBlend) * dampAlpha(7.5, stepDt);
    if (this.smileBlend < 0.003 && !smilingActive) this.smileBlend = 0;

    let jawOpen = 0;
    let mouthClose = 0;
    let mouthFunnel = 0;
    let mouthPucker = 0;
    let mouthLowerDown = 0;
    let mouthUpperUp = 0;
    let mouthStretch = 0;
    let browInner = 0;
    let browOuter = 0;

    if (this.talkBlend > 0.004) {
      this.talkPhase = (this.talkPhase + stepDt) % 600;
      const t = this.talkPhase;
      const amp = this.talkBlend * this.talkIntensity;
      const s1 = 0.5 + 0.5 * Math.sin(t * 14.2);
      const s2 = 0.5 + 0.5 * Math.sin(t * 22.7 + 1.15);
      const phrase = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5.6 + 0.4));
      const syllable = Math.max(0, (s1 * 0.65 + s2 * 0.35) * phrase);
      const vowelCycle = Math.sin(t * 8.4 + 0.7);
      const vowelO = Math.max(0, vowelCycle);
      const vowelWide = Math.max(0, -vowelCycle);
      const consonantClose = Math.max(0, 1 - syllable * 2.2);

      jawOpen = Math.min(0.68, amp * (0.07 + syllable * 0.44));
      mouthFunnel = Math.min(0.45, amp * vowelO * (0.22 + syllable * 0.24));
      mouthPucker = Math.min(0.38, amp * Math.max(0, vowelO - 0.32) * 0.48);
      mouthClose = Math.min(0.28, amp * consonantClose * 0.24);
      mouthLowerDown = Math.min(0.36, amp * syllable * 0.28);
      mouthUpperUp = Math.min(0.26, amp * vowelWide * 0.22);
      mouthStretch = Math.min(0.32, amp * vowelWide * 0.26);
      const browPulse = 0.5 + 0.5 * Math.sin(t * 3.8);
      browInner = amp * (0.05 + browPulse * 0.16);
      browOuter = amp * (0.04 + browPulse * 0.12);
    }

    if (this.eatActive && this.eatBlend > 0.1) {
      const chew = Math.max(0, Math.sin(this.eatTimer * 10.2));
      jawOpen = Math.max(jawOpen, this.eatBlend * (0.08 + chew * 0.26));
      mouthPucker = Math.max(mouthPucker, this.eatBlend * (1 - chew) * 0.18);
    }

    let kissEyesClosed = 0;
    let kissSquint = 0;
    if (this.kissBlend > 0.02 && this.kissDuration > 0.1) {
      const p = Math.max(0, Math.min(1, this.kissTimer / this.kissDuration));
      const inBell = Math.max(0, Math.min(1, (p - 0.12) / 0.18));
      const outBell = 1 - Math.max(0, Math.min(1, (p - 0.70) / 0.18));
      const bell = inBell * inBell * (3 - 2 * inBell) * (outBell * outBell * (3 - 2 * outBell)) * this.kissBlend;
      kissEyesClosed = bell * 0.96;
      kissSquint = bell * 0.24;
      mouthPucker = Math.max(mouthPucker, bell * 0.50);
    }

    if (this.cinematicExpressionTimer > 0) {
      this.cinematicExpressionTimer = Math.max(0, this.cinematicExpressionTimer - stepDt);
      if (this.cinematicExpressionTimer === 0) {
        this.cinematicExpression = 'neutral';
      }
    }
    const exprActive = this.cinematicExpression !== 'neutral' && this.cinematicExpressionTimer > 0;
    this.cinematicExpressionBlend += ((exprActive ? 1 : 0) - (this.cinematicExpressionBlend || 0)) * dampAlpha(8.0, stepDt);

    let extraBrowInner = 0;
    let extraBrowOuter = 0;
    let browDown = 0;
    let mouthFrown = 0;
    let eyeWide = 0;
    let exprSmileScale = 1.0;
    const eb = this.cinematicExpressionBlend || 0;
    if (eb > 0.01) {
      if (this.cinematicExpression === 'concerned') {
        extraBrowInner = 0.55 * eb;
        mouthFrown = 0.34 * eb;
        exprSmileScale = Math.max(0, 1 - eb);
      } else if (this.cinematicExpression === 'serious') {
        browDown = 0.38 * eb;
        mouthFrown = 0.16 * eb;
        exprSmileScale = Math.max(0, 1 - eb * 0.9);
      } else if (this.cinematicExpression === 'angry') {
        browDown = 0.72 * eb;
        mouthFrown = 0.42 * eb;
        exprSmileScale = 0;
      } else if (this.cinematicExpression === 'surprised') {
        extraBrowInner = 0.65 * eb;
        extraBrowOuter = 0.58 * eb;
        eyeWide = 0.52 * eb;
        jawOpen = Math.max(jawOpen, 0.24 * eb);
      }
    }

    const finalBlink = Math.max(blinkAmt, kissEyesClosed);
    const smileAmt = (0.06 + this.smileBlend * 0.38 + this.talkBlend * 0.07) * exprSmileScale;
    const squintAmt = Math.max(finalBlink * 0.16 + this.smileBlend * 0.18 + browDown * 0.22, kissSquint);

    const m = this._morphValues;
    m.set('eyeBlinkLeft', finalBlink);
    m.set('eyeBlinkRight', finalBlink);
    m.set('eyeSquintLeft', squintAmt);
    m.set('eyeSquintRight', squintAmt);
    m.set('eyeWideLeft', eyeWide);
    m.set('eyeWideRight', eyeWide);
    m.set('jawOpen', jawOpen);
    m.set('mouthClose', mouthClose);
    m.set('mouthFunnel', mouthFunnel);
    m.set('mouthPucker', mouthPucker);
    m.set('mouthLowerDownLeft', mouthLowerDown);
    m.set('mouthLowerDownRight', mouthLowerDown);
    m.set('mouthUpperUpLeft', mouthUpperUp);
    m.set('mouthUpperUpRight', mouthUpperUp);
    m.set('mouthStretchLeft', mouthStretch);
    m.set('mouthStretchRight', mouthStretch);
    m.set('mouthSmileLeft', smileAmt);
    m.set('mouthSmileRight', smileAmt);
    m.set('mouthFrownLeft', mouthFrown);
    m.set('mouthFrownRight', mouthFrown);
    m.set('cheekSquintLeft', this.smileBlend * 0.16 * exprSmileScale);
    m.set('cheekSquintRight', this.smileBlend * 0.16 * exprSmileScale);
    m.set('browInnerUp', Math.max(browInner, extraBrowInner));
    m.set('browOuterUpLeft', Math.max(browOuter, extraBrowOuter));
    m.set('browOuterUpRight', Math.max(browOuter, extraBrowOuter));
    m.set('browDownLeft', browDown);
    m.set('browDownRight', browDown);

    this._applyFacialMorphValues(m);
  }

  setPhoneGroup(phoneGroup) {
    this.phoneGroup = phoneGroup || null;
  }

  setWeaponsSystem(weaponsSystem) {
    this.weaponsSystem = weaponsSystem || null;
    if (this.weaponsSystem && this.ready && !this._pistolPreloadStarted) {
      this.preloadPistolPack();
    }
  }

  _hideAllHeldWeapons() {
    if (!this.weaponsSystem?.heldInstances) return;
    Object.values(this.weaponsSystem.heldInstances).forEach((inst) => {
      if (inst?.root) inst.root.visible = false;
    });
  }

  hide() {
    if (this.rigRoot) {
      this.rigRoot.visible = false;
    }
    if (this.phoneGroup) {
      this.phoneGroup.visible = false;
    }
    if (this.foodPropGroup) {
      this.foodPropGroup.visible = false;
    }
    this._hideAllHeldWeapons();
    this.currentMode = 'none';
    this.hasInitializedTargets = false;
  }

  _updateEatState(dt) {
    const hasFood = Boolean(this.heldFoodItem);
    this.holdFoodBlend += ((hasFood ? 1 : 0) - this.holdFoodBlend) * dampAlpha(12, dt);
    if (this.holdFoodBlend < 0.002 && !hasFood) this.holdFoodBlend = 0;

    if (this.eatActive) {
      this.eatTimer += dt;
      if (this.eatTimer >= this.eatDuration) {
        const finishedFood = this.heldFoodItem;
        const cb = this._onEatComplete;
        this.clearHeldFood();
        if (typeof cb === 'function') {
          cb(finishedFood);
        }
        return;
      }
    }

    const eatTarget = this.eatActive ? 1 : 0;
    this.eatBlend += (eatTarget - this.eatBlend) * dampAlpha(11, dt);
    if (this.eatBlend < 0.002 && !this.eatActive) this.eatBlend = 0;
  }

  update(dt, state) {
    if (!this.ready || this.disposed || !state) return;

    this._updateEatState(dt);
    this._updateKissState(dt);
    this._updateActionOverlayState(dt, (state.footSpeed || 0) > 0.65);

    const {
      isOnFoot,
      footThirdPerson = false,
      isInteriorCam,
      isInCustomsGarage,
      isInsideBuilding,
      isPhoneOpen = false,
      idleOrbitBlend = 0,
      camera,
      boutiquePreviewTarget = null,
      boutiqueStandPos = null,
      boutiqueStandYaw = 0,
      equippedWeaponId = null,
      isAiming = false,
      weaponRecoilKick = 0,
      isReloading = false
    } = state;

    if (isInCustomsGarage || isInsideBuilding) {
      this.hide();
      return;
    }

    // Locked Boutique Stand Preview for Taleel vs Iris
    if (boutiquePreviewTarget === 'iris') {
      this.hide();
      return;
    }

    const phoneActive = Boolean(isPhoneOpen) && !boutiquePreviewTarget;
    const phoneTarget = phoneActive ? 1 : 0;
    this.phoneBlend += (phoneTarget - this.phoneBlend) * dampAlpha(12, dt);
    if (this.phoneBlend < 0.002 && !phoneActive) this.phoneBlend = 0;
    if (this.phoneBlend > 0.998 && phoneActive) this.phoneBlend = 1;

    const showWeapon = Boolean(
      isOnFoot &&
      equippedWeaponId &&
      !boutiquePreviewTarget &&
      !phoneActive &&
      this.phoneBlend < 0.25 &&
      !this.heldFoodItem
    );
    if (showWeapon && equippedWeaponId !== this._prevEquippedWeaponId) {
      this.preloadPistolPack();
    }
    this._prevEquippedWeaponId = showWeapon ? equippedWeaponId : null;
    this._activeWeaponId = showWeapon ? equippedWeaponId : null;
    this.weaponBlend += ((showWeapon ? 1 : 0) - this.weaponBlend) * dampAlpha(16, dt);
    this.aimBlend += (((showWeapon && isAiming) ? 1 : 0) - this.aimBlend) * dampAlpha(22, dt);
    this.reloadPoseBlend += (((showWeapon && isReloading) ? 1 : 0) - this.reloadPoseBlend) * dampAlpha(14, dt);
    this.weaponRecoilKick = weaponRecoilKick || 0;

    this.breathTime = (this.breathTime + dt) % 1000;
    this.rigRoot.visible = true;

    if (boutiquePreviewTarget === 'taleel' && boutiqueStandPos) {
      this.currentMode = 'foot_tp';
      this._setHeadHidden(false);
      this.walkBlend = 0;
      this.runBlend = 0;
      this.kissBlend = 0;
      this.rigRoot.visible = true;
      this.rigRoot.scale.setScalar(1.0);
      this.modelRoot.scale.setScalar(1.0);
      this.modelRoot.rotation.set(0, Math.PI, 0);
      this.modelRoot.position.set(0, 0, 0);
      this.rigRoot.position.set(boutiqueStandPos.x, boutiqueStandPos.y, boutiqueStandPos.z);
      this._euler.set(0, boutiqueStandYaw, 0, 'YXZ');
      this.rigRoot.quaternion.setFromEuler(this._euler);
      if (this.idleMixer && this.idleClipLoaded) {
        this._setClipWeights(1, 0, 0, 1, 1);
        this.idleMixer.update(dt);
        this.modelRoot.position.set(0, 0, 0);
      } else {
        this._resetAllBonesToRest();
      }
      this.rigRoot.updateMatrixWorld(true);
      this._hideAllHeldWeapons();
      if (this.phoneGroup) this.phoneGroup.visible = false;
      if (this.foodPropGroup) this.foodPropGroup.visible = false;
      this._updateFacialBlendShapes(dt, true);
      return;
    }

    if (isOnFoot) {
      if (footThirdPerson) {
        if (this.currentMode !== 'foot_tp') {
          this.currentMode = 'foot_tp';
          this.hasInitializedTargets = false;
        }
        this._updateThirdPersonFoot(dt, state);
      } else if (camera) {
        if (this.currentMode !== 'foot_fp') {
          this.currentMode = 'foot_fp';
          this.hasInitializedTargets = false;
          this.prevYaw = state.playerYaw || 0;
          this.prevPitch = state.playerPitch || 0;
          this.swayYaw = 0;
          this.swayPitch = 0;
        }
        this._updateFirstPersonFoot(dt, state);
      } else {
        this.hide();
        return;
      }
    } else if (state.carBodyGroup) {
      const useInteriorMode = Boolean(
        (isInteriorCam && idleOrbitBlend < 0.14) ||
        isPhoneOpen ||
        this.phoneBlend > 0.22
      );

      if (useInteriorMode && state.steerWheelObj) {
        if (this.currentMode !== 'car_interior' || this._lastWheelObj !== state.steerWheelObj) {
          this.currentMode = 'car_interior';
          this._lastWheelObj = state.steerWheelObj;
          this.hasInitializedTargets = false;
        }
        this._updateCarDriver(dt, state, true);
      } else {
        if (this.currentMode !== 'car_exterior' || this._lastWheelObj !== state.steerWheelObj) {
          this.currentMode = 'car_exterior';
          this._lastWheelObj = state.steerWheelObj || null;
          this.hasInitializedTargets = false;
        }
        this._updateCarDriver(dt, state, false);
      }
    } else {
      this.hide();
      return;
    }

    this._syncPhoneAttachment();
    this._syncFoodAttachment();
    this._syncWeaponAttachment();
    this._updateFacialBlendShapes(dt, !this._isHeadHidden);
  }

  _syncWeaponAttachment() {
    this._hideAllHeldWeapons();
    if (!this.weaponsSystem || !this._activeWeaponId || !this.rigRoot?.visible || !this.sides.right?.hand) {
      return;
    }
    const inst = this.weaponsSystem.getOrCreateHeldInstance(this._activeWeaponId);
    if (!inst?.root) return;

    if (this.rigRoot.parent && inst.root.parent !== this.rigRoot.parent) {
      this.rigRoot.parent.add(inst.root);
    }

    const rightSide = this.sides.right;
    rightSide.hand.updateMatrixWorld(true);
    rightSide.hand.getWorldPosition(this._v1);
    rightSide.hand.getWorldQuaternion(this._q1);
    this._q2.multiplyQuaternions(this._q1, rightSide.handAnatQuat);

    this._v2.copy(this._weaponAttachOffsetPos).applyQuaternion(this._q2).add(this._v1);
    this._q3.multiplyQuaternions(this._q2, this._weaponAttachOffsetQuat);

    inst.root.position.copy(this._v2);
    inst.root.quaternion.copy(this._q3);
    inst.root.scale.setScalar(1.0);
    inst.root.visible = true;
    inst.root.updateMatrixWorld(true);
  }

  _syncPhoneAttachment() {
    if (!this.phoneGroup) return;
    const visible = Boolean(this.rigRoot?.visible && this.sides.right?.hand && this.phoneBlend > 0.02);
    this.phoneGroup.visible = visible;
    if (!visible) return;

    const rightSide = this.sides.right;
    rightSide.hand.updateMatrixWorld(true);
    rightSide.hand.getWorldPosition(this._v1);
    rightSide.hand.getWorldQuaternion(this._q1);
    this._q2.multiplyQuaternions(this._q1, rightSide.handAnatQuat);

    this._v2.copy(this._phoneAttachOffsetPos).applyQuaternion(this._q2).add(this._v1);
    this._q3.multiplyQuaternions(this._q2, this._phoneAttachOffsetQuat);

    const scaleAmt = Math.max(0.05, Math.min(1, this.phoneBlend * 1.15));
    this.phoneGroup.position.copy(this._v2);
    this.phoneGroup.quaternion.copy(this._q3);
    this.phoneGroup.scale.setScalar(scaleAmt);
    this.phoneGroup.updateMatrixWorld(true);
  }

  _syncFoodAttachment() {
    if (!this.foodPropGroup) return;
    if (this.rigRoot?.parent && this.foodPropGroup.parent !== this.rigRoot.parent) {
      this.rigRoot.parent.add(this.foodPropGroup);
    }
    const visible = Boolean(
      this.rigRoot?.visible &&
      this.sides.right?.hand &&
      this.heldFoodItem &&
      this.phoneBlend < 0.35
    );
    this.foodPropGroup.visible = visible;
    if (!visible) return;

    const rightSide = this.sides.right;
    rightSide.hand.updateMatrixWorld(true);
    rightSide.hand.getWorldPosition(this._v1);
    rightSide.hand.getWorldQuaternion(this._q1);
    this._q2.multiplyQuaternions(this._q1, rightSide.handAnatQuat);

    this._v2.copy(this._foodAttachOffsetPos).applyQuaternion(this._q2).add(this._v1);
    this._q3.multiplyQuaternions(this._q2, this._foodAttachOffsetQuat);

    this.foodPropGroup.position.copy(this._v2);
    this.foodPropGroup.quaternion.copy(this._q3);
    this.foodPropGroup.scale.setScalar(1.0);
    this.foodPropGroup.updateMatrixWorld(true);
  }

  _computeAndApplyThirdPersonLocomotion(dt, params) {
    const {
      speed = 0,
      localFwd = 0,
      localStrafe = 0,
      yaw = 0,
      isSprinting = false,
      isCrouching = false,
      crouchBlend = 0,
      hasWeapon = false,
      isJumping = false
    } = params;

    this._animDt = dt;
    if (this._hasPrevCharYaw) {
      let dYaw = yaw - this._prevCharYaw;
      dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
      const instantRate = dYaw / Math.max(0.004, dt);
      this._charTurnRate += (instantRate - this._charTurnRate) * dampAlpha(12, dt);
    } else {
      this._hasPrevCharYaw = true;
      this._charTurnRate = 0;
    }
    this._prevCharYaw = yaw;

    // Trigger crisp transition clips on crouch / jump edges
    if (isCrouching && !this._prevCrouching) {
      if (hasWeapon) {
        if (this.animActions.has('pistol_stand_to_kneel')) {
          void this.playAction('pistol_stand_to_kneel', { loop: false, duration: 0.36, timeScale: 2.0, cancelOnMove: true });
        }
      } else if (speed < 1.2 && this.animActions.has('stand_to_crouch')) {
        void this.playAction('stand_to_crouch', { loop: false, duration: 0.36, timeScale: 1.65, cancelOnMove: false });
      }
    } else if (!isCrouching && this._prevCrouching) {
      if (hasWeapon && this.animActions.has('pistol_kneel_to_stand')) {
        void this.playAction('pistol_kneel_to_stand', { loop: false, duration: 0.36, timeScale: 2.0, cancelOnMove: true });
      } else if (isSprinting && speed > 2.2 && this.animActions.has('crouch_to_sprint')) {
        void this.playAction('crouch_to_sprint', { loop: false, duration: 0.38, timeScale: 1.35, cancelOnMove: false });
      }
    }
    this._prevCrouching = isCrouching;

    if (isJumping && !this._prevJumpClip) {
      const jumpKey = hasWeapon ? (speed > 2.6 ? 'pistol_jump_run' : 'pistol_jump') : 'jump';
      void this.playAction(jumpKey, {
        loop: false,
        duration: jumpKey === 'pistol_jump_run' ? 0.72 : (jumpKey === 'pistol_jump' ? 0.88 : 0.92),
        timeScale: jumpKey === 'pistol_jump_run' ? 1.08 : (jumpKey === 'pistol_jump' ? 1.42 : 1.75),
        cancelOnMove: false
      });
    }
    this._prevJumpClip = Boolean(isJumping);

    const dirAlpha = dampAlpha(hasWeapon ? 11 : 13, dt);
    this._smoothLocalFwd += (localFwd - this._smoothLocalFwd) * dirAlpha;
    this._smoothLocalStrafe += (localStrafe - this._smoothLocalStrafe) * dirAlpha;
    if (Math.abs(this._smoothLocalFwd) < 0.03 && Math.abs(localFwd) < 0.03) this._smoothLocalFwd = 0;
    if (Math.abs(this._smoothLocalStrafe) < 0.03 && Math.abs(localStrafe) < 0.03) this._smoothLocalStrafe = 0;

    const sFwd = this._smoothLocalFwd;
    const sStrafe = this._smoothLocalStrafe;

    const walkTarget = Math.max(0, Math.min(1, (speed - 0.14) / 0.95));
    this.walkBlend += (walkTarget - this.walkBlend) * dampAlpha(12, dt);
    if (this.walkBlend < 0.004 && walkTarget === 0) this.walkBlend = 0;

    const wantRun = (Boolean(isSprinting) && speed > 4.6) || speed > 5.6;
    const runTarget = wantRun ? Math.max(0, Math.min(1, (speed - 4.5) / 2.1)) : 0;
    this.runBlend += (runTarget - this.runBlend) * dampAlpha(10, dt);
    if (this.runBlend < 0.004 && runTarget === 0) this.runBlend = 0;

    const wMap = this._animWeights;
    const tsMap = this._animTimeScales;
    wMap.clear();
    tsMap.clear();

    const addWeight = (key, w, scale = 1.0) => {
      if (w <= 0.001) return;
      // Graceful fallback if lazy clip isn't baked yet
      let targetKey = key;
      if (!this.animActions.has(targetKey)) {
        if (targetKey.startsWith('pistol_run_')) targetKey = this.animActions.has('pistol_run') ? 'pistol_run' : 'run';
        else if (targetKey.startsWith('pistol_walk_') || targetKey.startsWith('pistol_strafe_')) {
          targetKey = this.animActions.has('pistol_walk') ? 'pistol_walk' : 'walk';
        } else if (targetKey === 'pistol_kneel_idle') {
          targetKey = this.animActions.has('pistol_idle') ? 'pistol_idle' : (this.animActions.has('crouch_idle') ? 'crouch_idle' : 'idle');
        } else if (targetKey === 'pistol_idle') targetKey = 'idle';
        else if (targetKey === 'crouch_sneak_l' || targetKey === 'crouch_sneak_r') {
          targetKey = this.animActions.has('crouch_walk') ? 'crouch_walk' : 'walk';
        } else if (targetKey === 'crouch_walk') targetKey = 'walk';
        else if (targetKey === 'crouch_idle') targetKey = 'idle';
        else if (targetKey.startsWith('strafe_run_')) targetKey = 'run';
        else if (targetKey.startsWith('strafe_walk_')) targetKey = 'walk';
        else if (targetKey.startsWith('turn')) targetKey = 'idle';
        else if (targetKey === 'drunk_idle') targetKey = 'idle';
        else if (targetKey === 'drunk_walk') targetKey = 'walk';
      }
      if (!this.animActions.has(targetKey)) return;
      wMap.set(targetKey, (wMap.get(targetKey) || 0) + w);
      tsMap.set(targetKey, scale);
    };

    const wMove = this.walkBlend;
    const wRun = wMove * this.runBlend;
    const wWalk = Math.max(0, wMove - wRun);
    const wIdle = Math.max(0, 1 - wMove);

    const turnRate = this._charTurnRate;
    const absTurn = Math.abs(turnRate);
    const isTurningLeft = turnRate > 0.45;

    const absFwd = Math.abs(sFwd);
    const absStrafe = Math.abs(sStrafe);
    const totalDir = Math.max(0.001, absFwd + absStrafe);
    const fwdShare = absFwd / totalDir;
    const strafeShare = absStrafe / totalDir;

    if (hasWeapon) {
      const standingW = Math.max(0, 1 - crouchBlend);
      const crouchW = Math.max(0, crouchBlend);

      // Synchronized pistol stride cadence helper (keeps walk 0.80s / back 1.03s / strafe 0.57s footsteps in lockstep)
      const cadenceScale = (clipKey, targetPeriod) => {
        const clip = this.animClips.get(clipKey);
        if (!clip || clip.duration <= 0.05) return 1.0;
        return clip.duration / targetPeriod;
      };

      // 1. Crouched pistol idle & sneaky crouch-walking (never pops upright when pressing WASD while crouched)
      if (crouchW > 0.001) {
        addWeight('pistol_kneel_idle', crouchW * wIdle, 1.0);
        if (wMove > 0.001) {
          const cWalkScale = Math.max(0.68, Math.min(1.38, speed / 2.5));
          if (absStrafe > absFwd * 1.15) {
            addWeight(sStrafe < 0 ? 'crouch_sneak_l' : 'crouch_sneak_r', crouchW * wMove, cWalkScale);
          } else {
            addWeight('crouch_walk', crouchW * wMove, cWalkScale * (sFwd < -0.15 ? 0.92 : 1.0));
          }
        }
      }

      // 2. Standing pistol stance + smooth 2D directional blending (no erratic arc-clip snapping)
      if (standingW > 0.001) {
        addWeight('pistol_idle', standingW * wIdle, 1.0);

        const walkCadence = Math.max(0.65, Math.min(1.42, speed / 4.1));
        const runCadence = Math.max(0.76, Math.min(1.36, speed / 7.2));
        const walkRefPeriod = 0.78 / walkCadence;
        const runRefPeriod = 0.51 / runCadence;

        // Soft zero-crossing blend between forward & backward so reversing never snaps
        const backMix = Math.max(0, Math.min(1, (-sFwd + 0.14) / 0.28));
        const fwdMix = 1 - backMix;

        if (wWalk > 0.001) {
          if (fwdShare > 0.005) {
            if (fwdMix > 0.005) {
              addWeight('pistol_walk', standingW * wWalk * fwdShare * fwdMix, cadenceScale('pistol_walk', walkRefPeriod));
            }
            if (backMix > 0.005) {
              addWeight('pistol_walk_back', standingW * wWalk * fwdShare * backMix, cadenceScale('pistol_walk_back', walkRefPeriod));
            }
          }
          if (strafeShare > 0.005) {
            const stKey = sStrafe < 0 ? 'pistol_strafe_l' : 'pistol_strafe_r';
            addWeight(stKey, standingW * wWalk * strafeShare, cadenceScale(stKey, walkRefPeriod));
          }
        }

        if (wRun > 0.001) {
          if (fwdShare > 0.005) {
            if (fwdMix > 0.005) {
              addWeight('pistol_run', standingW * wRun * fwdShare * fwdMix, cadenceScale('pistol_run', runRefPeriod));
            }
            if (backMix > 0.005) {
              addWeight('pistol_run_back', standingW * wRun * fwdShare * backMix, cadenceScale('pistol_run_back', runRefPeriod));
            }
          }
          if (strafeShare > 0.005) {
            const stKey = sStrafe < 0 ? 'pistol_strafe_l' : 'pistol_strafe_r';
            addWeight(stKey, standingW * wRun * strafeShare, cadenceScale(stKey, runRefPeriod * 1.12));
          }
        }
      }
    } else if (this.drunkMode) {
      const drunkScale = Math.max(0.65, Math.min(1.4, speed / 3.4));
      addWeight('drunk_idle', wIdle, 1.0);
      addWeight('drunk_walk', wMove, drunkScale);
    } else {
      // Unarmed Standing & Real FBX Crouch Blending
      const standingW = Math.max(0, 1 - crouchBlend);
      const crouchW = Math.max(0, crouchBlend);

      if (crouchW > 0.001) {
        const crouchWalkScale = Math.max(0.65, Math.min(1.35, speed / 2.5));
        addWeight('crouch_idle', crouchW * wIdle, 1.0);
        if (wMove > 0.001) {
          if (absStrafe > absFwd * 1.25) {
            addWeight(sStrafe < 0 ? 'crouch_sneak_l' : 'crouch_sneak_r', crouchW * wMove, crouchWalkScale);
          } else {
            addWeight('crouch_walk', crouchW * wMove, crouchWalkScale);
          }
        }
      }

      if (standingW > 0.001) {
        if (wIdle > 0.001) {
          if (absTurn > 1.15) {
            const turnAmt = Math.min(0.85, (absTurn - 1.15) / 2.0);
            const turnKey = absTurn > 3.2
              ? (isTurningLeft ? 'turn_l' : 'turn_r')
              : (isTurningLeft ? 'turn90_l' : 'turn90_r');
            addWeight(turnKey, standingW * wIdle * turnAmt, 1.0);
            addWeight('idle', standingW * wIdle * (1 - turnAmt), 1.0);
          } else {
            addWeight('idle', standingW * wIdle, 1.0);
          }
        }

        const walkScale = Math.max(0.65, Math.min(1.45, speed / 4.4));
        const runScale = Math.max(0.75, Math.min(1.35, speed / 8.0));

        // Smooth directional blend between forward and strafe walking/running
        const strafeBlend = Math.max(0, Math.min(1, (absStrafe - absFwd * 0.55) / Math.max(0.25, absFwd * 0.55 + 0.25)));
        const fwdBlend = 1 - strafeBlend;
        if (wWalk > 0.001) {
          if (fwdBlend > 0.005) addWeight('walk', standingW * wWalk * fwdBlend, walkScale);
          if (strafeBlend > 0.005) {
            addWeight(sStrafe < 0 ? 'strafe_walk_l' : 'strafe_walk_r', standingW * wWalk * strafeBlend, walkScale);
          }
        }
        if (wRun > 0.001) {
          if (fwdBlend > 0.005) addWeight('run', standingW * wRun * fwdBlend, runScale);
          if (strafeBlend > 0.005) {
            addWeight(sStrafe < 0 ? 'strafe_run_l' : 'strafe_run_r', standingW * wRun * strafeBlend, runScale);
          }
        }
      }
    }

    // Normalize weights so active blend always sums cleanly to 1.0
    let totalW = 0;
    wMap.forEach((v) => { totalW += v; });
    if (totalW > 0.001 && Math.abs(totalW - 1) > 0.002) {
      const inv = 1 / totalW;
      wMap.forEach((v, k) => wMap.set(k, v * inv));
    } else if (totalW <= 0.001 && this.animActions.has('idle')) {
      wMap.set('idle', 1);
    }

    // Synchronize normalized stride phase across active moving locomotion clips
    let refPhase = -1;
    let refBestW = 0.06;
    wMap.forEach((w, k) => {
      if (k === 'idle' || k === 'pistol_idle' || k === 'crouch_idle' || k === 'pistol_kneel_idle' || k === 'drunk_idle') {
        return;
      }
      const act = this.animActions.get(k);
      const clp = this.animClips.get(k);
      const prevW = act ? act.getEffectiveWeight() : 0;
      if (act && clp && clp.duration > 0.05 && prevW > refBestW) {
        refBestW = prevW;
        refPhase = ((act.time % clp.duration) + clp.duration) % clp.duration / clp.duration;
      }
    });
    if (refPhase >= 0) {
      wMap.forEach((w, k) => {
        if (k === 'idle' || k === 'pistol_idle' || k === 'crouch_idle' || k === 'pistol_kneel_idle' || k === 'drunk_idle') {
          return;
        }
        const act = this.animActions.get(k);
        const clp = this.animClips.get(k);
        if (act && clp && clp.duration > 0.05 && w > 0.05 && act.getEffectiveWeight() <= 0.04) {
          act.time = refPhase * clp.duration;
        }
      });
    }

    this._applyClipWeightMap(wMap, tsMap);
    this.idleMixer.update(dt);
    this.modelRoot.position.set(0, 0, 0);

    // Fallback subtle crouch compress only if crouch FBX clip hasn't loaded yet
    if (crouchBlend > 0.02 && !hasWeapon && !this.animActions.has('crouch_idle')) {
      this.modelRoot.position.y -= 0.34 * crouchBlend;
      this.rigRoot.updateWorldMatrix(true, false);
      this.modelRoot.updateWorldMatrix(false, false);
      this._applyWorldBoneOffset('mixamorigSpine', 0.26 * crouchBlend, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftUpLeg', 0.68 * crouchBlend, 0.05 * crouchBlend, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigRightUpLeg', 0.68 * crouchBlend, -0.05 * crouchBlend, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigLeftLeg', -1.08 * crouchBlend, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigRightLeg', -1.08 * crouchBlend, 0, 0, 1.0);
    }
  }

  // --------------------------------------------------------------------------
  // MODE 1: 3RD-PERSON ON FOOT (Full Taleel Body + 65 Mixamo Animations)
  // --------------------------------------------------------------------------
  _updateThirdPersonFoot(dt, state) {
    const {
      playerX = 0,
      playerY = 0,
      playerZ = 0,
      playerYaw = 0,
      footSpeed = 0,
      footVelX = 0,
      footVelZ = 0,
      isSprinting = false,
      isCrouching = false,
      crouchBlend = 0,
      isJumping = false,
      isRefueling = false
    } = state;

    this._setHeadHidden(false);
    this.rigRoot.scale.setScalar(1.0);
    this.modelRoot.scale.setScalar(1.0);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(0, 0, 0);

    // Anchor rigRoot directly on ground beneath Taleel
    this.rigRoot.position.set(playerX, playerY, playerZ);
    this._euler.set(0, playerYaw, 0, 'YXZ');
    this.rigRoot.quaternion.setFromEuler(this._euler);

    // Convert world velocity to character-local forward & strafe components
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    const localFwd = footVelX * fwdX + footVelZ * fwdZ;
    const localStrafe = footVelX * rightX + footVelZ * rightZ;

    this.crouchBlend = Math.max(0, Math.min(1, crouchBlend));
    const hasWeapon = Boolean(this._activeWeaponId && this.weaponBlend > 0.2 && this.phoneBlend < 0.2);

    if (this.idleMixer && (this.idleClipLoaded || this.walkClipLoaded || this.runClipLoaded)) {
      this._computeAndApplyThirdPersonLocomotion(dt, {
        speed: footSpeed,
        localFwd,
        localStrafe,
        yaw: playerYaw,
        isSprinting,
        isCrouching: Boolean(isCrouching || crouchBlend > 0.5),
        crouchBlend: this.crouchBlend,
        hasWeapon,
        isJumping
      });
    } else {
      this._resetAllBonesToRest();
    }

    // Reach / Phone / Aiming IK layered cleanly above FBX locomotion
    const refuelTarget = isRefueling && this.phoneBlend < 0.2 && this.kissBlend < 0.05 ? 1 : 0;
    this.smoothedReachRight += (refuelTarget - this.smoothedReachRight) * dampAlpha(10, dt);

    const gunPoseW = this.phoneBlend < 0.2 && this.kissBlend < 0.05 && this.overlayBlend < 0.35 && this._activeWeaponId ? this.weaponBlend : 0;
    const crouchMoveGunIk = this.crouchBlend * Math.min(1, footSpeed / 0.9);
    const pistolIkWeight = gunPoseW * Math.max(this.aimBlend, this.reloadPoseBlend, this.weaponRecoilKick * 0.85, crouchMoveGunIk * 0.92);
    const needFallbackPistolIk = gunPoseW > 0.05 && !this.animActions.has('pistol_idle');
    const foodPoseWeight = this.phoneBlend < 0.2 && this.kissBlend < 0.05 && !gunPoseW && this.overlayBlend < 0.35
      ? Math.max(this.holdFoodBlend * 0.85, this.eatBlend)
      : 0;
    const phonePoseActive = this.phoneBlend > 0.02 && this.kissBlend < 0.05;

    if ((pistolIkWeight > 0.04 || needFallbackPistolIk) && gunPoseW > 0.05) {
      // Layer smooth two-handed pistol aiming & recoil IK tracked to live animated shoulders
      const ikStrength = needFallbackPistolIk ? Math.max(0.85, pistolIkWeight) : pistolIkWeight;
      const pitchClamp = Math.max(-0.68, Math.min(0.68, state.playerPitch || 0));
      const aimW = Math.max(0.18, this.aimBlend);
      if (this.aimBlend > 0.06) {
        this._applyWorldBoneOffset('mixamorigSpine1', -pitchClamp * 0.38 * this.aimBlend, 0, 0, 1.0);
        this._applyWorldBoneOffset('mixamorigNeck', -pitchClamp * 0.30 * this.aimBlend, 0, 0, 1.0);
      }
      this.sides.right.upper.updateWorldMatrix(true, false);
      this.sides.right.upper.getWorldPosition(this._shoulderPos);

      const aimFwdX = -Math.sin(playerYaw) * Math.cos(pitchClamp);
      const aimFwdY = Math.sin(pitchClamp);
      const aimFwdZ = -Math.cos(playerYaw) * Math.cos(pitchClamp);

      const kickBack = this.weaponRecoilKick * 0.055;
      const relDrop = this.reloadPoseBlend * 0.14;
      // Anchor hand target off live animated right shoulder height so stride/crouch stay cohesive
      const liveShoulderY = this._shoulderPos.y;
      const readyDrop = (1 - this.aimBlend) * 0.14 + relDrop;
      const fwdLen = (0.36 + this.aimBlend * 0.19) - kickBack - this.reloadPoseBlend * 0.08;
      const sideX = 0.08 - this.aimBlend * 0.05;

      this._gunWristGoal
        .set(this._shoulderPos.x, liveShoulderY - readyDrop, this._shoulderPos.z)
        .addScaledVector(this._v6.set(rightX, 0, rightZ), -sideX)
        .addScaledVector(this._v5.set(aimFwdX, aimFwdY * aimW, aimFwdZ), fwdLen);

      this._polePos
        .copy(this._shoulderPos)
        .addScaledVector(this._v6, 0.24)
        .add(this._v4.set(0, -0.34, 0));

      this._anchorEuler.set(
        pitchClamp * aimW + this.weaponRecoilKick * 0.22 - this.reloadPoseBlend * 0.55,
        playerYaw,
        this.reloadPoseBlend * 0.42,
        'YXZ'
      );
      this._anchorQuat.setFromEuler(this._anchorEuler);
      this._buildGunHandQuatLocal(1, this._gunQuatGoal);
      this._qRightGoal.multiplyQuaternions(this._anchorQuat, this._gunQuatGoal);
      this._solveArmIK(this.sides.right, this._gunWristGoal, this._qRightGoal, this._polePos, 0.90 * ikStrength);

      const supportBlend = Math.max(this.aimBlend, crouchMoveGunIk * 0.78);
      if (supportBlend > 0.16) {
        this.sides.left.upper.updateWorldMatrix(true, false);
        this.sides.left.upper.getWorldPosition(this._shoulderPos);
        this._gunLeftWristGoal
          .copy(this._gunWristGoal)
          .addScaledVector(this._v6, -0.042)
          .addScaledVector(this._v5, 0.015)
          .add(this._v4.set(0, -0.02, 0));
        this._polePos
          .copy(this._shoulderPos)
          .addScaledVector(this._v6, -0.24)
          .add(this._v4.set(0, -0.34, 0));
        this._buildGunHandQuatLocal(-1, this._gunLeftQuatGoal);
        this._qLeftGoal.multiplyQuaternions(this._anchorQuat, this._gunLeftQuatGoal);
        this._solveArmIK(this.sides.left, this._gunLeftWristGoal, this._qLeftGoal, this._polePos, 0.84 * supportBlend * ikStrength);
      }
    } else if (phonePoseActive || this.smoothedReachRight > 0.02 || foodPoseWeight > 0.02) {
      this.sides.right.upper.updateWorldMatrix(true, false);
      this.sides.right.upper.getWorldPosition(this._shoulderPos);

      const eatDip = this.eatActive ? (0.5 + 0.5 * Math.sin(this.eatTimer * 6.8)) : 0;
      const heightOffset = (this.eatBlend > 0.05
        ? (1.38 + this.eatBlend * (0.14 + eatDip * 0.05))
        : (foodPoseWeight > 0.05 && this.phoneBlend < 0.1 ? 1.18 : 1.38)) - this.crouchBlend * 0.42;
      const fwdDist = this.eatBlend > 0.05 ? (0.28 - this.eatBlend * 0.07) : 0.36;
      const sideDist = this.eatBlend > 0.05 ? (0.16 - this.eatBlend * 0.09) : 0.18;

      this._v2.set(playerX, playerY + heightOffset, playerZ);
      const wGoal = this._v2
        .addScaledVector(this._v6.set(rightX, 0, rightZ), sideDist)
        .addScaledVector(this._v5.set(fwdX, 0, fwdZ), fwdDist);
      this._polePos.copy(this._shoulderPos)
        .addScaledVector(this._v6, 0.22)
        .addScaledVector(this._v5, -0.18)
        .add(this._v4.set(0, -0.32, 0));

      this._anchorEuler.set(0, playerYaw, 0, 'YXZ');
      this._anchorQuat.setFromEuler(this._anchorEuler);
      this._buildPhoneHandQuatLocal(this._phoneQuatGoal);
      this._qRightGoal.multiplyQuaternions(this._anchorQuat, this._phoneQuatGoal);
      this._solveArmIK(this.sides.right, wGoal, this._qRightGoal, this._polePos, 0.84);
    }

    this._applyCinematicPoseOverlay(dt);
    this.rigRoot.updateMatrixWorld(true);
  }

  // --------------------------------------------------------------------------
  // MODE 2: 1ST-PERSON ON FOOT (Head Hidden + Shoulder-Anchored IK Arms + Phone)
  // --------------------------------------------------------------------------
  _updateFirstPersonFoot(dt, state) {
    const {
      camera,
      playerX = 0,
      playerY = 0,
      playerZ = 0,
      playerYaw = 0,
      playerPitch = 0,
      footSpeed = 0,
      footBobPhase = 0,
      isRefueling = false
    } = state;

    if (this.idleMixer && this.idleClipLoaded) {
      this._setClipWeights(1, 0, 0, 1, 1);
      this.idleMixer.update(dt);
      const restHip = this.restLocalPositions.get('mixamorigHips');
      if (this.bones.mixamorigHips && restHip) {
        this.bones.mixamorigHips.position.copy(restHip);
      }
    } else {
      this._resetAllBonesToRest();
    }

    this._setHeadHidden(true);
    this.modelRoot.scale.setScalar(1.0);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(0, -this.shoulderMidLocalY, -this.shoulderMidLocalZ);

    if (this.phoneBlend > 0.002) {
      this._anchorPos.set(playerX, playerY + 1.66, playerZ);
      this._anchorEuler.set(playerPitch, playerYaw, 0, 'YXZ');
      this._anchorQuat.setFromEuler(this._anchorEuler);
      this._anchorMat.compose(this._anchorPos, this._anchorQuat, this._v6.set(1, 1, 1));
    } else {
      camera.updateMatrixWorld(true);
      this._anchorMat.copy(camera.matrixWorld);
      this._anchorPos.setFromMatrixPosition(this._anchorMat);
      camera.getWorldQuaternion(this._anchorQuat);
    }

    this._camPos.copy(this._anchorPos);
    this._camRight.setFromMatrixColumn(this._anchorMat, 0).normalize();
    this._camUp.setFromMatrixColumn(this._anchorMat, 1).normalize();
    this._camFwd.setFromMatrixColumn(this._anchorMat, 2).multiplyScalar(-1).normalize();

    let dYaw = playerYaw - this.prevYaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    const dPitch = playerPitch - this.prevPitch;
    this.prevYaw = playerYaw;
    this.prevPitch = playerPitch;

    const swayScale = 1 - this.phoneBlend * 0.85;
    const targetSwayYaw = Math.max(-0.045, Math.min(0.045, -dYaw * 0.25)) * swayScale;
    const targetSwayPitch = Math.max(-0.035, Math.min(0.035, -dPitch * 0.22)) * swayScale;
    const swayAlpha = dampAlpha(18, dt);
    this.swayYaw += (targetSwayYaw - this.swayYaw) * swayAlpha;
    this.swayPitch += (targetSwayPitch - this.swayPitch) * swayAlpha;

    const strideNorm = Math.min(1.25, footSpeed / 5.4) * (1 - this.phoneBlend * 0.9);
    const breathY = Math.sin(this.breathTime * 2.0) * 0.0032;
    const breathZ = Math.cos(this.breathTime * 2.0) * 0.0024;

    // Position Taleel's shoulder plane cleanly behind & below camera eye so arms look natural without torso clipping camera
    this.rigRoot.position.copy(this._camPos)
      .addScaledVector(this._camUp, -0.235 + breathY + this.swayPitch * 0.14)
      .addScaledVector(this._camFwd, -0.145 + breathZ)
      .addScaledVector(this._camRight, this.swayYaw * 0.18);

    this.rigRoot.quaternion.copy(this._anchorQuat);
    this.rigRoot.updateWorldMatrix(true, false);
    this.modelRoot.updateWorldMatrix(false, false);

    this._resetClavicles();

    const swingL = Math.sin(footBobPhase) * strideNorm;
    const swingR = -swingL;
    const liftL = Math.max(0, Math.cos(footBobPhase)) * 0.026 * strideNorm;
    const liftR = Math.max(0, -Math.cos(footBobPhase)) * 0.026 * strideNorm;
    const runRaise = Math.min(1, strideNorm) * 0.028;
    const refuelBlendTarget = isRefueling && this.phoneBlend < 0.2 ? 1 : 0;
    this.smoothedReachRight += (refuelBlendTarget - this.smoothedReachRight) * dampAlpha(10, dt);

    let lx = -0.228 + this.swayYaw * 0.16 + Math.max(0, swingL) * 0.014;
    let ly = -0.295 + runRaise + liftL + breathY + this.swayPitch * 0.14 - this.phoneBlend * 0.04;
    let lz = 0.365 + swingL * 0.092 - this.phoneBlend * 0.04;

    const rxBase = 0.228 + this.swayYaw * 0.16 - Math.max(0, swingR) * 0.014;
    const ryBase = -0.295 + runRaise + liftR + breathY + this.swayPitch * 0.14;
    const rzBase = 0.365 + swingR * 0.092;

    let rx = rxBase + (0.145 - rxBase) * this.smoothedReachRight;
    let ry = ryBase + (-0.135 - ryBase) * this.smoothedReachRight;
    let rz = rzBase + (0.450 - rzBase) * this.smoothedReachRight;

    const gunActiveW = this.phoneBlend < 0.2 && this._activeWeaponId ? this.weaponBlend : 0;
    if (gunActiveW > 0.01) {
      // COD-Style 1st-Person Pistol Hip-Fire + True Eye-Centered ADS + Recoil Kick & Reload Tilt
      const adsW = this.aimBlend;
      const kick = this.weaponRecoilKick;
      const relDrop = this.reloadPoseBlend * 0.095;

      // Hip-fire -> Centered ADS
      const hipRx = 0.168 + this.swayYaw * 0.12;
      const hipRy = -0.185 + breathY * 0.7 - relDrop;
      const hipRz = 0.435 - kick * 0.042;

      const hasOptic = Boolean(this.weaponsSystem?.hasRedDotEquipped?.());
      const adsRx = 0.018 + this.swayYaw * 0.03; // aligns pistol grip + slide center horizontally with eye
      const adsRy = (hasOptic ? -0.138 : -0.126) + kick * 0.014 - relDrop; // aligns iron sights / red dot to center reticle!
      const adsRz = 0.365 - kick * 0.048;

      const gx = hipRx + (adsRx - hipRx) * adsW;
      const gy = hipRy + (adsRy - hipRy) * adsW;
      const gz = hipRz + (adsRz - hipRz) * adsW;

      rx = rx + (gx - rx) * gunActiveW;
      ry = ry + (gy - ry) * gunActiveW;
      rz = rz + (gz - rz) * gunActiveW;

      // Left support hand cradles below grip during ADS
      const supW = gunActiveW * (0.35 + adsW * 0.65) * (1 - this.reloadPoseBlend);
      lx = lx + ((gx - 0.045) - lx) * supW;
      ly = ly + ((gy - 0.055) - ly) * supW;
      lz = lz + ((gz - 0.018) - lz) * supW;
    }

    const foodHold = this.phoneBlend < 0.2 && !gunActiveW ? this.holdFoodBlend : 0;
    if (foodHold > 0.01) {
      const eatBob = this.eatActive ? Math.sin(this.eatTimer * 6.8) * 0.045 : 0;
      const foodHoldX = 0.175;
      const foodHoldY = -0.215 + breathY * 0.7;
      const foodHoldZ = 0.375;
      const foodEatX = 0.045;
      const foodEatY = -0.125 + eatBob;
      const foodEatZ = 0.255;

      const fx = foodHoldX + (foodEatX - foodHoldX) * this.eatBlend;
      const fy = foodHoldY + (foodEatY - foodHoldY) * this.eatBlend;
      const fz = foodHoldZ + (foodEatZ - foodHoldZ) * this.eatBlend;
      const wFood = Math.max(foodHold * 0.92, this.eatBlend) * (1 - this.phoneBlend);
      rx = rx + (fx - rx) * wFood;
      ry = ry + (fy - ry) * wFood;
      rz = rz + (fz - rz) * wFood;
    }

    const phoneWristX = 0.032;
    const phoneWristY = -0.172 + breathY * 0.6;
    const phoneWristZ = 0.345;
    rx = rx + (phoneWristX - rx) * this.phoneBlend;
    ry = ry + (phoneWristY - ry) * this.phoneBlend;
    rz = rz + (phoneWristZ - rz) * this.phoneBlend;

    this._v1.set(lx, ly, -lz);
    this._v2.set(rx, ry, -rz);

    this._buildFootHandQuatLocal(-1, 0, this._qLeftGoal);
    this._buildFootHandQuatLocal(1, Math.max(this.smoothedReachRight, foodHold * 0.6), this._qRightGoal);
    if (gunActiveW > 0.01) {
      this._buildGunHandQuatLocal(1, this._gunQuatGoal);
      if (this.weaponRecoilKick > 0.01 || this.reloadPoseBlend > 0.01) {
        this._euler.set(this.weaponRecoilKick * 0.26 - this.reloadPoseBlend * 0.55, 0, this.reloadPoseBlend * 0.45, 'YXZ');
        this._q1.setFromEuler(this._euler);
        this._gunQuatGoal.premultiply(this._q1);
      }
      this._qRightGoal.slerp(this._gunQuatGoal, gunActiveW);

      this._buildGunHandQuatLocal(-1, this._gunLeftQuatGoal);
      this._qLeftGoal.slerp(this._gunLeftQuatGoal, gunActiveW * (0.35 + this.aimBlend * 0.65));
    }
    if (foodHold > 0.01) {
      this._buildPhoneHandQuatLocal(this._foodQuatGoal);
      this._qRightGoal.slerp(this._foodQuatGoal, Math.max(foodHold * 0.75, this.eatBlend) * (1 - this.phoneBlend));
    }
    if (this.phoneBlend > 0.002) {
      this._buildPhoneHandQuatLocal(this._phoneQuatGoal);
      this._qRightGoal.slerp(this._phoneQuatGoal, this.phoneBlend);
    }

    const posAlpha = this.hasInitializedTargets ? dampAlpha(gunActiveW > 0.2 ? 32 : 22, dt) : 1;
    const rotAlpha = this.hasInitializedTargets ? dampAlpha(gunActiveW > 0.2 ? 30 : 20, dt) : 1;
    this.leftTargetPos.lerp(this._v1, posAlpha);
    this.rightTargetPos.lerp(this._v2, posAlpha);
    this.leftTargetQuat.slerp(this._qLeftGoal, rotAlpha);
    this.rightTargetQuat.slerp(this._qRightGoal, rotAlpha);
    this.hasInitializedTargets = true;

    this._q3.copy(this._anchorQuat);
    this._v1.copy(this.leftTargetPos).applyMatrix4(this._anchorMat);
    this._v2.copy(this.rightTargetPos).applyMatrix4(this._anchorMat);
    this._qLeftGoal.multiplyQuaternions(this._q3, this.leftTargetQuat);
    this._qRightGoal.multiplyQuaternions(this._q3, this.rightTargetQuat);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._camRight, -0.32 + (gunActiveW * 0.14))
      .addScaledVector(this._camUp, -0.40)
      .addScaledVector(this._camFwd, -0.24);
    this._solveArmIK(this.sides.left, this._v1, this._qLeftGoal, this._polePos, 0.84);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._camRight, 0.30 - this.phoneBlend * 0.08 - gunActiveW * 0.06)
      .addScaledVector(this._camUp, -0.40 + this.phoneBlend * 0.04)
      .addScaledVector(this._camFwd, -0.24 + this.phoneBlend * 0.08);
    this._solveArmIK(this.sides.right, this._v2, this._qRightGoal, this._polePos, 0.84);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildGunHandQuatLocal(sideSign, outQuat) {
    if (sideSign > 0) {
      // Right trigger hand: +Y_anat forward (-Z), +Z_anat palm left (-X), +X_anat thumb up (+Y)
      this._handY.set(0.0, 0.02, -0.998).normalize();
      this._handZ.set(-0.995, -0.05, 0.0);
    } else {
      // Left support hand: +Y_anat cradles forward-right around right hand
      this._handY.set(0.55, 0.08, -0.83).normalize();
      this._handZ.set(0.75, 0.35, 0.55);
    }
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ)).normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  _buildPhoneHandQuatLocal(outQuat) {
    this._handY.set(-0.71, 0.69, -0.10).normalize();
    this._handZ.set(0.05, 0.08, 0.995);
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ)).normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  _buildFootHandQuatLocal(sideSign, reachVal, outQuat) {
    this._handY.set(
      -sideSign * 0.18,
      0.16 + reachVal * 0.18,
      -0.97
    ).normalize();

    this._handZ.set(
      -sideSign * 0.94,
      -0.14 + reachVal * 0.10,
      0.22
    );
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ));
    if (this._handZ.lengthSq() < 1e-5) {
      this._handZ.set(-sideSign, 0, 0);
    }
    this._handZ.normalize();

    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // MODE 3 & 4: DRIVER IN CAR (Interior Hands/Body OR Full 3rd-Person Driver)
  // --------------------------------------------------------------------------
  _getWheelMetrics(steerWheelObj, carBodyGroup) {
    let cached = this._wheelMetricCache.get(steerWheelObj);
    if (cached) return cached;

    const THREE = this.THREE;
    const savedQuat = steerWheelObj.quaternion.clone();
    if (steerWheelObj.userData?._baseSteerQuat) {
      steerWheelObj.quaternion.copy(steerWheelObj.userData._baseSteerQuat);
    } else {
      steerWheelObj.rotation.z = 0;
    }
    steerWheelObj.updateMatrixWorld(true);

    const invWheelWorld = new THREE.Matrix4().copy(steerWheelObj.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const pt = new THREE.Vector3();

    steerWheelObj.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const gb = child.geometry.boundingBox;
      if (!gb || gb.isEmpty()) return;

      const relMat = new THREE.Matrix4().multiplyMatrices(invWheelWorld, child.matrixWorld);
      const xs = [gb.min.x, gb.max.x];
      const ys = [gb.min.y, gb.max.y];
      const zs = [gb.min.z, gb.max.z];
      for (let ix = 0; ix < 2; ix += 1) {
        for (let iy = 0; iy < 2; iy += 1) {
          for (let iz = 0; iz < 2; iz += 1) {
            pt.set(xs[ix], ys[iy], zs[iz]).applyMatrix4(relMat);
            localBox.expandByPoint(pt);
          }
        }
      }
    });

    steerWheelObj.quaternion.copy(savedQuat);
    steerWheelObj.updateMatrixWorld(true);

    if (localBox.isEmpty()) {
      cached = {
        centerLocal: new THREE.Vector3(0, 0, 0),
        rimRadius: 0.165,
        gripZ: 0.0,
        leftSignX: -1,
        driverAxisSignZ: 1
      };
    } else {
      const size = localBox.getSize(new THREE.Vector3());
      const center = localBox.getCenter(new THREE.Vector3());
      const scaleX = new THREE.Vector3().setFromMatrixColumn(steerWheelObj.matrixWorld, 0).length() || 1;
      const scaleY = new THREE.Vector3().setFromMatrixColumn(steerWheelObj.matrixWorld, 1).length() || 1;
      const scaleAvg = Math.max(1e-5, (scaleX + scaleY) * 0.5);
      const rawRadiusMeters = Math.max(size.x * scaleX, size.y * scaleY) * 0.44;
      const rimRadius = Math.max(0.125, Math.min(0.205, rawRadiusMeters)) / scaleAvg;

      carBodyGroup.updateMatrixWorld(true);
      const carRightW = new THREE.Vector3(1, 0, 0).transformDirection(carBodyGroup.matrixWorld);
      const carRearW = new THREE.Vector3(0, 0, 1).transformDirection(carBodyGroup.matrixWorld);
      const wheelRightW = new THREE.Vector3(1, 0, 0).transformDirection(steerWheelObj.matrixWorld);
      const wheelZW = new THREE.Vector3(0, 0, 1).transformDirection(steerWheelObj.matrixWorld);

      const leftSignX = wheelRightW.dot(carRightW) >= 0 ? -1 : 1;
      const rearIsPosZ = wheelZW.dot(carRearW) >= 0;
      const gripZ = rearIsPosZ
        ? (localBox.max.z - size.z * 0.24)
        : (localBox.min.z + size.z * 0.24);

      cached = {
        centerLocal: new THREE.Vector3(center.x, center.y, gripZ),
        rimRadius,
        gripZ,
        leftSignX,
        driverAxisSignZ: rearIsPosZ ? 1 : -1
      };
    }

    this._wheelMetricCache.set(steerWheelObj, cached);
    return cached;
  }

  _updateCarDriver(dt, state, hideHeadForInterior) {
    const {
      carBodyGroup,
      steerWheelObj,
      interiorEyeOffset,
      forwardSpeed = 0,
      lateralSpeed = 0,
      steerAngle = 0
    } = state;

    carBodyGroup.parent?.updateMatrixWorld?.(true);
    if (!carBodyGroup.parent) carBodyGroup.updateMatrixWorld(true);
    this._carRight.setFromMatrixColumn(carBodyGroup.matrixWorld, 0).normalize();
    this._carUp.setFromMatrixColumn(carBodyGroup.matrixWorld, 1).normalize();
    this._carFwd.setFromMatrixColumn(carBodyGroup.matrixWorld, 2).multiplyScalar(-1).normalize();
    carBodyGroup.getWorldQuaternion(this._q3);

    const eye = interiorEyeOffset || { x: -0.25, y: 1.14, z: 0.02 };

    // Sample Driving.fbx (or idle fallback) cleanly inside bucket seat with zero sinking below car floor
    this._animDt = dt;
    if (this.idleMixer && (this.animActions.has('driving') || this.idleClipLoaded)) {
      const wMap = this._animWeights;
      wMap.clear();
      if (this.animActions.has('driving')) {
        wMap.set('driving', 1);
      } else {
        wMap.set('idle', 1);
      }
      this._applyClipWeightMap(wMap, null, true);
      this.idleMixer.update(dt);
    } else {
      this._resetAllBonesToRest();
    }

    const seatScale = 0.88;
    this._setHeadHidden(Boolean(hideHeadForInterior));
    this.rigRoot.scale.setScalar(1.0);
    this.modelRoot.scale.setScalar(seatScale);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(0, 0, 0);

    if (steerWheelObj) {
      steerWheelObj.updateMatrixWorld(true);
      const metrics = this._getWheelMetrics(steerWheelObj, carBodyGroup);
      this._wheelCenterW.copy(metrics.centerLocal).applyMatrix4(steerWheelObj.matrixWorld);
      this._wheelAxisW
        .set(0, 0, metrics.driverAxisSignZ || 1)
        .transformDirection(steerWheelObj.matrixWorld)
        .normalize();

      const gripAngleBias = 0.14;
      const lx = metrics.leftSignX * metrics.rimRadius * Math.cos(gripAngleBias);
      const ly = metrics.rimRadius * Math.sin(gripAngleBias);
      const rx = -metrics.leftSignX * metrics.rimRadius * Math.cos(gripAngleBias);
      const ry = metrics.rimRadius * Math.sin(gripAngleBias);

      this._gripLeftW.set(metrics.centerLocal.x + lx, metrics.centerLocal.y + ly, metrics.centerLocal.z)
        .applyMatrix4(steerWheelObj.matrixWorld);
      this._gripRightW.set(metrics.centerLocal.x + rx, metrics.centerLocal.y + ry, metrics.centerLocal.z)
        .applyMatrix4(steerWheelObj.matrixWorld);
    } else {
      // Fallback steering position inside procedural car cabin
      const wheelLocalX = eye.x;
      const wheelLocalY = eye.y - 0.22;
      const wheelLocalZ = eye.z - 0.38;
      this._wheelCenterW.set(wheelLocalX, wheelLocalY, wheelLocalZ).applyMatrix4(carBodyGroup.matrixWorld);
      this._wheelAxisW.copy(this._carFwd).multiplyScalar(-0.92).addScaledVector(this._carUp, 0.38).normalize();
      const sinS = Math.sin(steerAngle * 1.9);
      const cosS = Math.cos(steerAngle * 1.9);
      const rad = 0.16;
      this._gripLeftW.copy(this._wheelCenterW)
        .addScaledVector(this._carRight, -rad * cosS)
        .addScaledVector(this._carUp, rad * sinS + 0.02);
      this._gripRightW.copy(this._wheelCenterW)
        .addScaledVector(this._carRight, rad * cosS)
        .addScaledVector(this._carUp, -rad * sinS + 0.02);
    }

    this._v1.copy(this._wheelCenterW);
    carBodyGroup.worldToLocal(this._v1);
    const wheelCenterCarX = this._v1.x;
    const wheelCenterCarY = this._v1.y;
    const wheelCenterCarZ = this._v1.z;

    const shoulderCarX = wheelCenterCarX;
    const shoulderCarY = Math.min(eye.y - 0.165, Math.max(0.88, wheelCenterCarY + 0.065));
    const shoulderCarZ = Math.max(eye.z + 0.05, wheelCenterCarZ + 0.44);

    this.rigRoot.position.set(shoulderCarX, shoulderCarY, shoulderCarZ).applyMatrix4(carBodyGroup.matrixWorld);
    this.rigRoot.quaternion.copy(this._q3);
    this.rigRoot.updateMatrixWorld(true);

    // Measure live animated shoulder midpoint so Driving.fbx (which lowers hips ~36cm relative to rest pose)
    // anchors Taleel's torso cleanly in the seat instead of dropping below the car chassis!
    if (this.sides.left?.upper && this.sides.right?.upper) {
      this.sides.left.upper.getWorldPosition(this._v4);
      this.sides.right.upper.getWorldPosition(this._v5);
      this._liveShoulderMid.copy(this._v4).add(this._v5).multiplyScalar(0.5);
      this.rigRoot.worldToLocal(this._liveShoulderMid);
      this.modelRoot.position.set(
        -this._liveShoulderMid.x,
        -this._liveShoulderMid.y,
        -this._liveShoulderMid.z
      );
    } else {
      this.modelRoot.position.set(
        0,
        -this.shoulderMidLocalY * seatScale,
        -this.shoulderMidLocalZ * seatScale
      );
    }
    this.rigRoot.updateWorldMatrix(true, false);
    this.modelRoot.updateWorldMatrix(false, false);

    // Fit Taleel firmly in the driver seat with thighs/feet tucked inside cabin footwell
    const chestBreath = Math.sin(this.breathTime * 2.1) * 0.014;
    if (!this.animActions.has('driving')) {
      this._applyWorldBoneOffset('mixamorigSpine', -0.14 + chestBreath, 0, 0, 1.0);
      this._applyWorldBoneOffset('mixamorigSpine1', -0.04 + chestBreath * 0.7, 0, 0, 1.0);
    }
    if (!hideHeadForInterior) {
      this._applyWorldBoneOffset('mixamorigNeck', 0.08, steerAngle * 0.22, -steerAngle * 0.08, 1.0);
    }

    for (const legName of ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg', 'mixamorigLeftLeg', 'mixamorigRightLeg']) {
      const b = this.bones[legName];
      const rq = this.restLocalQuats.get(legName);
      if (b && rq) b.quaternion.copy(rq);
    }
    this._applyWorldBoneOffset('mixamorigLeftUpLeg', 1.54, 0.04, -0.03, 1.0);
    this._applyWorldBoneOffset('mixamorigRightUpLeg', 1.54, -0.04, 0.03, 1.0);
    this._applyWorldBoneOffset('mixamorigLeftLeg', -1.48, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigRightLeg', -1.48, 0, 0, 1.0);

    this._updateCarClavicles(steerAngle, this.phoneBlend);

    // Wrist offset flush along steering rim
    this._radialW.subVectors(this._gripLeftW, this._wheelCenterW).normalize();
    this._gripLeftW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.046);

    this._radialW.subVectors(this._gripRightW, this._wheelCenterW).normalize();
    this._gripRightW.addScaledVector(this._radialW, 0.016).addScaledVector(this._wheelAxisW, 0.046);

    const elbowLeftW = this._v4.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, 0.10);
    this._buildWheelHandQuat(this._gripLeftW, -1, elbowLeftW, this._qLeftGoal);

    const elbowRightW = this._v5.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.32)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, 0.10);
    this._buildWheelHandQuat(this._gripRightW, 1, elbowRightW, this._qRightGoal);

    carBodyGroup.worldToLocal(this._gripLeftW);
    carBodyGroup.worldToLocal(this._gripRightW);
    this._q2.copy(this._q3).invert();
    this._qLeftGoal.premultiply(this._q2);
    this._qRightGoal.premultiply(this._q2);

    const carFoodW = Math.max(this.holdFoodBlend * 0.9, this.eatBlend) * (1 - this.phoneBlend);
    if (carFoodW > 0.005) {
      const eatBobCar = this.eatActive ? Math.sin(this.eatTimer * 6.8) * 0.038 : 0;
      const hx = eye.x + 0.16;
      const hy = eye.y - 0.24;
      const hz = eye.z - 0.26;
      const ex = eye.x + 0.03;
      const ey = eye.y - 0.10 + eatBobCar;
      const ez = eye.z - 0.17;
      this._foodWristGoal.set(
        hx + (ex - hx) * this.eatBlend,
        hy + (ey - hy) * this.eatBlend,
        hz + (ez - hz) * this.eatBlend
      );
      this._buildPhoneHandQuatLocal(this._foodQuatGoal);
      this._gripRightW.lerp(this._foodWristGoal, carFoodW);
      this._qRightGoal.slerp(this._foodQuatGoal, carFoodW);
    }

    if (this.phoneBlend > 0.002) {
      const breathCarY = Math.sin(this.breathTime * 2.0) * 0.0025;
      const pullArc = Math.sin(this.phoneBlend * Math.PI);
      const phoneW = this.phoneBlend * this.phoneBlend * (3 - 2 * this.phoneBlend);
      const phoneGoalX = Math.max(eye.x + 0.09, wheelCenterCarX + 0.205) + pullArc * 0.065;
      const phoneGoalY = Math.max(eye.y - 0.12 + breathCarY, wheelCenterCarY + 0.095) + pullArc * 0.060;
      const phoneGoalZ = Math.max(eye.z - 0.215, wheelCenterCarZ + 0.145) + pullArc * 0.085;
      this._phoneWristGoal.set(phoneGoalX, phoneGoalY, phoneGoalZ);
      this._buildPhoneHandQuatLocal(this._phoneQuatGoal);
      this._gripRightW.lerp(this._phoneWristGoal, phoneW);
      this._qRightGoal.slerp(this._phoneQuatGoal, phoneW);
    }

    const targetAlpha = this.hasInitializedTargets ? dampAlpha(44, dt) : 1;
    this.leftTargetPos.lerp(this._gripLeftW, targetAlpha);
    this.rightTargetPos.lerp(this._gripRightW, targetAlpha);
    this.leftTargetQuat.slerp(this._qLeftGoal, targetAlpha);
    this.rightTargetQuat.slerp(this._qRightGoal, targetAlpha);
    this.hasInitializedTargets = true;

    this._gripLeftW.copy(this.leftTargetPos).applyMatrix4(carBodyGroup.matrixWorld);
    this._gripRightW.copy(this.rightTargetPos).applyMatrix4(carBodyGroup.matrixWorld);
    this._qLeftGoal.multiplyQuaternions(this._q3, this.leftTargetQuat);
    this._qRightGoal.multiplyQuaternions(this._q3, this.rightTargetQuat);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.32)
      .addScaledVector(this._carUp, -0.30)
      .addScaledVector(this._carFwd, -0.10);
    this._solveArmIK(this.sides.left, this._gripLeftW, this._qLeftGoal, this._polePos, 0.78);

    this._polePos.copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.30 - this.phoneBlend * 0.05)
      .addScaledVector(this._carUp, -0.30 + this.phoneBlend * 0.04)
      .addScaledVector(this._carFwd, -0.10 + this.phoneBlend * 0.12);
    this._solveArmIK(this.sides.right, this._gripRightW, this._qRightGoal, this._polePos, 0.78 + this.phoneBlend * 0.08);

    this.rigRoot.updateMatrixWorld(true);
  }

  _buildWheelHandQuat(gripPosW, sideSign, elbowHintW, outQuat) {
    this._radialW.subVectors(gripPosW, this._wheelCenterW).normalize();

    if (sideSign < 0) {
      this._tangentW.crossVectors(this._radialW, this._wheelAxisW).normalize();
    } else {
      this._tangentW.crossVectors(this._wheelAxisW, this._radialW).normalize();
    }

    this._v6.subVectors(gripPosW, elbowHintW).normalize();

    this._handY.copy(this._wheelAxisW).multiplyScalar(-0.78)
      .addScaledVector(this._radialW, -0.32)
      .addScaledVector(this._v6, 0.44)
      .normalize();

    this._handZ.copy(this._radialW).multiplyScalar(-0.92)
      .addScaledVector(this._wheelAxisW, 0.36)
      .normalize();

    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();

    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  // --------------------------------------------------------------------------
  // ANALYTICAL 2-BONE ARM IK SOLVER + ANATOMICAL FOREARM TWIST + CLAVICLE
  // --------------------------------------------------------------------------
  _resetClavicles() {
    if (this.sides.left?.clavicle && this.sides.left.clavicleRestQuat) {
      this.sides.left.clavicle.quaternion.copy(this.sides.left.clavicleRestQuat);
      this.sides.left.clavicle.updateWorldMatrix(true, false);
    }
    if (this.sides.right?.clavicle && this.sides.right.clavicleRestQuat) {
      this.sides.right.clavicle.quaternion.copy(this.sides.right.clavicleRestQuat);
      this.sides.right.clavicle.updateWorldMatrix(true, false);
    }
  }

  _updateCarClavicles(steerAngle, phoneBlend = 0) {
    const rollAmt = Math.max(-0.07, Math.min(0.07, steerAngle * 0.10));
    if (this.sides.left?.clavicle && this.sides.left.clavicleRestQuat) {
      this._euler.set(0, 0, rollAmt);
      this._q1.setFromEuler(this._euler);
      this.sides.left.clavicle.quaternion.copy(this.sides.left.clavicleRestQuat).multiply(this._q1);
      this.sides.left.clavicle.updateWorldMatrix(true, false);
    }
    if (this.sides.right?.clavicle && this.sides.right.clavicleRestQuat) {
      const rightRoll = rollAmt * (1 - phoneBlend) - phoneBlend * 0.06;
      this._euler.set(phoneBlend * 0.08, phoneBlend * 0.06, rightRoll);
      this._q1.setFromEuler(this._euler);
      this.sides.right.clavicle.quaternion.copy(this.sides.right.clavicleRestQuat).multiply(this._q1);
      this.sides.right.clavicle.updateWorldMatrix(true, false);
    }
  }

  _solveArmIK(sideRig, wristTargetW, handAnatTargetQuatW, poleTargetW, wristTwistWeight = 0.72) {
    if (!sideRig) return;
    const { upper, lower, hand, upperLen: L1, lowerLen: L2, handAnatInv, anatToLowerRestQuat } = sideRig;

    upper.parent.updateWorldMatrix(true, false);
    upper.updateWorldMatrix(false, false);
    upper.getWorldPosition(this._shoulderPos);

    this._dirSW.subVectors(wristTargetW, this._shoulderPos);
    const rawDist = this._dirSW.length();
    const minReach = Math.max(0.06, Math.abs(L1 - L2) + 0.03);
    const maxReach = (L1 + L2) * 0.99;
    const d = Math.max(minReach, Math.min(maxReach, rawDist));

    if (rawDist > 1e-5) {
      this._dirSW.divideScalar(rawDist);
    } else {
      this._dirSW.set(0, -1, 0);
    }

    this._wristPos.copy(this._shoulderPos).addScaledVector(this._dirSW, d);

    this._v4.subVectors(poleTargetW, this._shoulderPos);
    this._bendAxis.copy(this._v4).addScaledVector(this._dirSW, -this._dirSW.dot(this._v4));
    if (this._bendAxis.lengthSq() < 1e-5) {
      this._bendAxis.set(sideRig.sign * 0.35, -0.9, 0.25);
      this._bendAxis.addScaledVector(this._dirSW, -this._dirSW.dot(this._bendAxis));
    }
    this._bendAxis.normalize();

    const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

    this._elbowPos.copy(this._shoulderPos)
      .addScaledVector(this._dirSW, L1 * cosAlpha)
      .addScaledVector(this._bendAxis, L1 * sinAlpha);

    this._hingeAxis.crossVectors(this._bendAxis, this._dirSW).normalize();

    // 1. Orient Upper Arm (+Y along shoulder->elbow)
    this._dirSE.subVectors(this._elbowPos, this._shoulderPos).normalize();
    this._basisY.copy(this._dirSE);
    this._basisX.copy(this._hingeAxis).addScaledVector(this._basisY, -this._basisY.dot(this._hingeAxis));
    if (this._basisX.lengthSq() < 1e-5) {
      this._basisX.set(1, 0, 0);
    }
    this._basisX.normalize();
    this._basisZ.crossVectors(this._basisX, this._basisY).normalize();
    this._basisX.crossVectors(this._basisY, this._basisZ).normalize();

    this._mat4.makeBasis(this._basisX, this._basisY, this._basisZ);
    this._q1.setFromRotationMatrix(this._mat4);

    upper.parent.getWorldQuaternion(this._q2);
    upper.quaternion.copy(this._q2.invert().multiply(this._q1));
    upper.updateWorldMatrix(false, false);
    lower.updateWorldMatrix(false, false);

    // 2. Orient Lower Arm (+Y along elbow->wrist with natural pronation)
    lower.getWorldPosition(this._v5);
    this._dirEW.subVectors(this._wristPos, this._v5);
    if (this._dirEW.lengthSq() < 1e-6) {
      this._dirEW.copy(this._dirSE);
    } else {
      this._dirEW.normalize();
    }

    this._basisY.copy(this._dirEW);
    this._basisX.copy(this._hingeAxis).addScaledVector(this._basisY, -this._basisY.dot(this._hingeAxis));
    if (this._basisX.lengthSq() < 1e-5) {
      this._basisX.set(1, 0, 0);
    }
    this._basisX.normalize();

    if (wristTwistWeight > 0) {
      this._q4.multiplyQuaternions(handAnatTargetQuatW, anatToLowerRestQuat);
      this._v6.set(1, 0, 0).applyQuaternion(this._q4);
      this._v6.addScaledVector(this._basisY, -this._basisY.dot(this._v6));
      if (this._v6.lengthSq() > 1e-4) {
        this._v6.normalize();
        if (this._basisX.dot(this._v6) < 0) {
          this._v6.negate();
        }
        this._basisX.lerp(this._v6, wristTwistWeight).normalize();
      }
    }

    this._basisZ.crossVectors(this._basisX, this._basisY).normalize();
    this._basisX.crossVectors(this._basisY, this._basisZ).normalize();

    this._mat4.makeBasis(this._basisX, this._basisY, this._basisZ);
    this._q1.setFromRotationMatrix(this._mat4);

    lower.parent.getWorldQuaternion(this._q2);
    lower.quaternion.copy(this._q2.invert().multiply(this._q1));
    lower.updateWorldMatrix(false, false);
    if (hand.parent !== lower) hand.parent.updateWorldMatrix(true, false);

    // 3. Orient Raw Hand Bone via calibrated anatomical-to-bone offset
    this._q4.multiplyQuaternions(handAnatTargetQuatW, handAnatInv);
    hand.parent.getWorldQuaternion(this._q2);
    hand.quaternion.copy(this._q2.invert().multiply(this._q4));
    hand.updateWorldMatrix(false, false);
  }

  dispose() {
    this.disposed = true;
    this.ready = false;
    this.loading = false;
    this._disposeFoodProp();
    if (this.idleMixer) {
      try { this.idleMixer.stopAllAction(); } catch (_err) {}
      this.idleMixer = null;
    }
    this._animSessionSeq += 1;
    this.animActions.clear();
    this.animClips.clear();
    this.animLoadPromises.clear();
    this._smoothedAnimWeights.clear();
    this.activeActionOverlay = null;
    this.overlayBlend = 0;
    this.idleAction = null;
    this.idleClip = null;
    this.idleClipLoaded = false;
    this.walkAction = null;
    this.walkClip = null;
    this.walkClipLoaded = false;
    this.runAction = null;
    this.runClip = null;
    this.runClipLoaded = false;
    this._studioItemGroups?.forEach((g) => g?.parent?.remove(g));
    this._studioDisposables?.forEach((d) => { try { d?.dispose?.(); } catch (_err) {} });
    this._studioItemGroups = [];
    this._studioHeadGroups = [];
    this._studioDisposables = [];
    this._studioSkinSampler = null;
    this._studioSamplerModelRoot = null;
    if (this.rigRoot?.parent) {
      this.rigRoot.parent.remove(this.rigRoot);
    }
    this.skinnedMeshes = [];
    this.morphTargets = [];
    this.hasFacialMorphs = false;
    this._morphValues.clear();
    this.bones = {};
    this.restLocalQuats.clear();
    this.restLocalPositions.clear();
    this.restWorldQuats.clear();
    this.sides = { left: null, right: null };
    this.modelRoot = null;
  }
}

/* ==========================================================================
   IRIS COMPANION CHARACTER RIG (assets/fashioncharacter___rigged.glb)
   Sits cleanly in the front passenger seat in Story Mode, walks/runs alongside
   Taleel on foot with Breathing Idle / Walking / Fast Run, and holds & eats
   food handed to her. Disabled automatically in Online instances.
   ========================================================================== */
export class DriveIrisPassenger extends DriveFirstPersonArms {
  constructor(THREE) {
    super(THREE);
    this.isIris = true;
    this.rigRoot.name = 'IrisCompanionRig';
    this.defaultModelUrl = DEFAULT_IRIS_URL;
    this.altModelUrl = DEFAULT_CHARACTER_URL;
    this._fbxUrls = {
      idle: DEFAULT_IDLE_FBX_URL,
      walk: DEFAULT_WALK_FBX_URL,
      run: DEFAULT_RUN_FBX_URL,
      shortKiss: DEFAULT_IRIS_SHORT_KISS_FBX_URL,
      kiss: DEFAULT_IRIS_KISS_FBX_URL
    };
    this.worldX = 0;
    this.worldY = 0;
    this.worldZ = 0;
    this.worldYaw = 0;
    this.velX = 0;
    this.velZ = 0;
    this.moveSpeed = 0;
    this.hasFootPos = false;
    this.wasOnFoot = false;
  }

  async load(
    gltfLoader,
    scene,
    url = DEFAULT_IRIS_URL,
    fbxLoader = null,
    idleUrl = DEFAULT_IDLE_FBX_URL,
    walkUrl = DEFAULT_WALK_FBX_URL,
    runUrl = DEFAULT_RUN_FBX_URL,
    extraOpts = {}
  ) {
    return super.load(gltfLoader, scene, url, fbxLoader, idleUrl, walkUrl, runUrl, {
      shortKissUrl: DEFAULT_IRIS_SHORT_KISS_FBX_URL,
      kissUrl: DEFAULT_IRIS_KISS_FBX_URL,
      ...extraOpts
    });
  }

  receiveAndEatFood(foodItem, onEatComplete = null) {
    if (!foodItem) return false;
    return this.triggerEat(foodItem, onEatComplete);
  }

  getDistanceToPlayer(playerX = 0, playerZ = 0) {
    if (!this.ready || !this.rigRoot?.visible) return Infinity;
    if (this.currentMode === 'car_passenger') return 0.9;
    return Math.hypot(this.worldX - playerX, this.worldZ - playerZ);
  }

  _buildLapHandQuatLocal(sideSign, outQuat) {
    this._handY.set(-sideSign * 0.24, -0.22, -0.94).normalize();
    this._handZ.set(-sideSign * 0.34, -0.91, 0.16);
    this._handZ.addScaledVector(this._handY, -this._handY.dot(this._handZ));
    if (this._handZ.lengthSq() < 1e-5) {
      this._handZ.set(0, -1, 0);
    }
    this._handZ.normalize();
    this._handX.crossVectors(this._handY, this._handZ).normalize();
    this._handZ.crossVectors(this._handX, this._handY).normalize();
    this._mat4.makeBasis(this._handX, this._handY, this._handZ);
    outQuat.setFromRotationMatrix(this._mat4);
  }

  update(dt, state) {
    if (!this.ready || this.disposed || !state) return;

    this._updateEatState(dt);
    this._updateKissState(dt);
    this._updateActionOverlayState(dt, (this.moveSpeed || 0) > 0.65);

    const {
      isCompanionActive = false,
      isOnFoot = false,
      isInCustomsGarage = false,
      isInsideBuilding = false,
      raceState = 'idle',
      carBodyGroup = null,
      steerWheelObj = null,
      interiorEyeOffset = null,
      carX = 0,
      carY = 0,
      carZ = 0,
      carYaw = 0,
      playerX = 0,
      playerY = 0,
      playerZ = 0,
      playerYaw = 0,
      isSprinting = false,
      isCrouching = false,
      crouchBlend = 0,
      isJumping = false,
      sampleGroundY = null,
      resolveFootCollider = null,
      boutiquePreviewTarget = null,
      boutiqueStandPos = null,
      boutiqueStandYaw = 0,
      kissTargetPos = null,
      kissTargetYaw = null
    } = state;

    if (boutiquePreviewTarget === 'iris' && boutiqueStandPos) {
      this._setHeadHidden(false);
      this.walkBlend = 0;
      this.runBlend = 0;
      this.kissBlend = 0;
      this.rigRoot.visible = true;
      this.rigRoot.scale.setScalar(1.0);
      this.modelRoot.scale.setScalar(0.95);
      this.modelRoot.rotation.set(0, Math.PI, 0);
      this.modelRoot.position.set(0, 0, 0);
      this.rigRoot.position.set(boutiqueStandPos.x, boutiqueStandPos.y, boutiqueStandPos.z);
      this._euler.set(0, boutiqueStandYaw, 0, 'YXZ');
      this.rigRoot.quaternion.setFromEuler(this._euler);
      if (this.idleMixer && this.idleClipLoaded) {
        this._setClipWeights(1, 0, 0, 1, 1);
        this.idleMixer.update(dt);
        this.modelRoot.position.set(0, 0, 0);
      } else {
        this._resetAllBonesToRest();
      }
      this.rigRoot.updateMatrixWorld(true);
      this._hideAllHeldWeapons?.();
      if (this.foodPropGroup) this.foodPropGroup.visible = false;
      this._updateFacialBlendShapes(dt, true);
      return;
    }

    if (boutiquePreviewTarget === 'taleel') {
      this.hide();
      return;
    }

    const shouldShow = Boolean(
      isCompanionActive &&
      !isInCustomsGarage &&
      !isInsideBuilding &&
      (!raceState || raceState === 'idle')
    );

    if (!shouldShow) {
      this.wasOnFoot = Boolean(isOnFoot);
      this.hide();
      return;
    }

    if (isOnFoot) {
      this._updateOnFootCompanion(dt, {
        carX,
        carY,
        carZ,
        carYaw,
        playerX,
        playerY,
        playerZ,
        playerYaw,
        isSprinting,
        isCrouching,
        crouchBlend,
        isJumping,
        sampleGroundY,
        resolveFootCollider,
        kissTargetPos,
        kissTargetYaw,
        cinematicTargetPos: state.cinematicTargetPos || null,
        cinematicTargetYaw: state.cinematicTargetYaw ?? null,
        cinematicWalkSpeed: state.cinematicWalkSpeed ?? null
      });
      this.wasOnFoot = true;
      this._syncFoodAttachment();
      this._updateFacialBlendShapes(dt, true);
      return;
    }

    this.wasOnFoot = false;
    this.hasFootPos = false;
    this.velX = 0;
    this.velZ = 0;
    this.moveSpeed = 0;

    if (!carBodyGroup) {
      this.hide();
      return;
    }

    this.currentMode = 'car_passenger';
    this.breathTime = (this.breathTime + dt) % 1000;
    this.rigRoot.visible = true;

    carBodyGroup.parent?.updateMatrixWorld?.(true);
    if (!carBodyGroup.parent) carBodyGroup.updateMatrixWorld(true);
    this._carRight.setFromMatrixColumn(carBodyGroup.matrixWorld, 0).normalize();
    this._carUp.setFromMatrixColumn(carBodyGroup.matrixWorld, 1).normalize();
    this._carFwd.setFromMatrixColumn(carBodyGroup.matrixWorld, 2).multiplyScalar(-1).normalize();
    carBodyGroup.getWorldQuaternion(this._q3);

    const eye = interiorEyeOffset || { x: -0.19, y: 1.14, z: 0.05 };

    this._resetAllBonesToRest();
    const seatScale = 0.85;
    this._setHeadHidden(false);
    this.modelRoot.scale.setScalar(seatScale);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(
      0,
      -this.shoulderMidLocalY * seatScale,
      -this.shoulderMidLocalZ * seatScale
    );

    if (steerWheelObj) {
      steerWheelObj.updateMatrixWorld(true);
      const metrics = this._getWheelMetrics(steerWheelObj, carBodyGroup);
      this._wheelCenterW.copy(metrics.centerLocal).applyMatrix4(steerWheelObj.matrixWorld);
      this._v1.copy(this._wheelCenterW);
      carBodyGroup.worldToLocal(this._v1);
    } else {
      const driverX = Math.abs(eye.x) > 0.14 ? eye.x : -0.34;
      this._v1.set(driverX, eye.y - 0.22, eye.z - 0.38);
    }

    const driverX = Math.abs(this._v1.x) > 0.10 ? this._v1.x : -0.355;
    const passengerCarX = -driverX;
    const passengerCarY = Math.min(eye.y - 0.19, Math.max(0.84, this._v1.y + 0.04));
    const passengerCarZ = Math.max(eye.z + 0.06, this._v1.z + 0.45);

    this.rigRoot.position
      .set(passengerCarX, passengerCarY, passengerCarZ)
      .applyMatrix4(carBodyGroup.matrixWorld);
    this.rigRoot.quaternion.copy(this._q3);
    this.rigRoot.updateWorldMatrix(true, false);
    this.modelRoot.updateWorldMatrix(false, false);

    // Relaxed seated posture in passenger bucket seat
    const chestBreath = Math.sin(this.breathTime * 2.0 + 0.7) * 0.014;
    this._applyWorldBoneOffset('mixamorigSpine', -0.15 + chestBreath, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigSpine1', -0.05 + chestBreath * 0.7, 0, 0, 1.0);
    const driverGlanceYaw = (passengerCarX >= 0 ? 1 : -1) * (0.09 + Math.sin(this.breathTime * 0.42) * 0.08);
    this._applyWorldBoneOffset('mixamorigNeck', 0.08, driverGlanceYaw, 0, 1.0);

    this._applyWorldBoneOffset('mixamorigLeftUpLeg', 1.48, 0.02, -0.015, 1.0);
    this._applyWorldBoneOffset('mixamorigRightUpLeg', 1.48, -0.02, 0.015, 1.0);
    this._applyWorldBoneOffset('mixamorigLeftLeg', -1.42, 0, 0, 1.0);
    this._applyWorldBoneOffset('mixamorigRightLeg', -1.42, 0, 0, 1.0);

    this._resetClavicles();

    // Left hand on lap, Right hand on lap OR eating handed food
    this._gripLeftW
      .set(passengerCarX - 0.145, passengerCarY - 0.345 + chestBreath * 0.3, passengerCarZ - 0.255)
      .applyMatrix4(carBodyGroup.matrixWorld);

    const eatCarW = Math.max(this.holdFoodBlend * 0.85, this.eatBlend);
    const eatCarBob = this.eatActive ? Math.sin(this.eatTimer * 6.8) * 0.036 : 0;
    const rxBase = passengerCarX + 0.145;
    const ryBase = passengerCarY - 0.345 + chestBreath * 0.3;
    const rzBase = passengerCarZ - 0.255;
    const rxEat = passengerCarX + 0.03;
    const ryEat = passengerCarY + 0.05 + eatCarBob;
    const rzEat = passengerCarZ - 0.20;

    this._gripRightW
      .set(
        rxBase + (rxEat - rxBase) * eatCarW,
        ryBase + (ryEat - ryBase) * eatCarW,
        rzBase + (rzEat - rzBase) * eatCarW
      )
      .applyMatrix4(carBodyGroup.matrixWorld);

    this._buildLapHandQuatLocal(-1, this._qLeftGoal);
    this._buildLapHandQuatLocal(1, this._qRightGoal);
    if (eatCarW > 0.02) {
      this._buildPhoneHandQuatLocal(this._foodQuatGoal);
      this._qRightGoal.slerp(this._foodQuatGoal, eatCarW);
    }
    this._qLeftGoal.premultiply(this._q3);
    this._qRightGoal.premultiply(this._q3);

    this._polePos
      .copy(this.rigRoot.position)
      .addScaledVector(this._carRight, -0.27)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, -0.04);
    this._solveArmIK(this.sides.left, this._gripLeftW, this._qLeftGoal, this._polePos, 0.72);

    this._polePos
      .copy(this.rigRoot.position)
      .addScaledVector(this._carRight, 0.27)
      .addScaledVector(this._carUp, -0.28)
      .addScaledVector(this._carFwd, -0.04);
    this._solveArmIK(this.sides.right, this._gripRightW, this._qRightGoal, this._polePos, 0.72);

    this.rigRoot.updateMatrixWorld(true);
    this._syncFoodAttachment();
    this._updateFacialBlendShapes(dt, true);
  }

  _updateOnFootCompanion(dt, opts) {
    const {
      carX, carY, carZ, carYaw,
      playerX, playerY, playerZ, playerYaw,
      isSprinting,
      isCrouching = false,
      crouchBlend = 0,
      isJumping = false,
      sampleGroundY,
      resolveFootCollider,
      kissTargetPos = null,
      kissTargetYaw = null,
      cinematicTargetPos = null,
      cinematicTargetYaw = null,
      cinematicWalkSpeed = null
    } = opts;

    this.currentMode = 'foot_companion';
    this.breathTime = (this.breathTime + dt) % 1000;
    this.rigRoot.visible = true;

    const pFwdX = -Math.sin(playerYaw);
    const pFwdZ = -Math.cos(playerYaw);
    const pRightX = Math.cos(playerYaw);
    const pRightZ = -Math.sin(playerYaw);

    if (!this.hasFootPos || !this.wasOnFoot) {
      // Spawn outside passenger side of car (or beside Taleel if car is far)
      const distPlayerCar = Math.hypot(playerX - carX, playerZ - carZ);
      if (distPlayerCar < 12) {
        const cRightX = Math.cos(carYaw);
        const cRightZ = -Math.sin(carYaw);
        const cFwdX = -Math.sin(carYaw);
        const cFwdZ = -Math.cos(carYaw);
        this.worldX = carX + cRightX * 1.58 - cFwdX * 0.08;
        this.worldZ = carZ + cRightZ * 1.58 - cFwdZ * 0.08;
        this.worldYaw = carYaw;
      } else {
        this.worldX = playerX + pRightX * 1.45 - pFwdX * 0.9;
        this.worldZ = playerZ + pRightZ * 1.45 - pFwdZ * 0.9;
        this.worldYaw = playerYaw;
      }
      this.worldY = typeof sampleGroundY === 'function' ? sampleGroundY(this.worldX, this.worldZ, playerY) : playerY;
      this.velX = 0;
      this.velZ = 0;
      this.moveSpeed = 0;
      this.hasFootPos = true;
    }

    if ((this.kissActive || this.kissBlend > 0.05) && kissTargetPos) {
      const kAlpha = dampAlpha(15, dt);
      this.worldX += (kissTargetPos.x - this.worldX) * kAlpha;
      this.worldZ += (kissTargetPos.z - this.worldZ) * kAlpha;
      this.velX = 0;
      this.velZ = 0;
      this.moveSpeed = 0;
      this.worldY = typeof sampleGroundY === 'function'
        ? sampleGroundY(this.worldX, this.worldZ, this.worldY || playerY)
        : playerY;
      if (typeof kissTargetYaw === 'number') {
        let kYawDiff = kissTargetYaw - this.worldYaw;
        kYawDiff = Math.atan2(Math.sin(kYawDiff), Math.cos(kYawDiff));
        this.worldYaw += kYawDiff * dampAlpha(18, dt);
      }
    } else if (cinematicTargetPos) {
      const dxC = cinematicTargetPos.x - this.worldX;
      const dzC = cinematicTargetPos.z - this.worldZ;
      const distC = Math.hypot(dxC, dzC);
      let targetVx = 0;
      let targetVz = 0;
      const moveCap = Number(cinematicWalkSpeed) > 0 ? Number(cinematicWalkSpeed) : 2.35;
      if (distC > 0.14) {
        const sp = Math.min(moveCap, Math.max(0.95, distC * 2.2));
        targetVx = (dxC / distC) * sp;
        targetVz = (dzC / distC) * sp;
      }
      const velAlpha = dampAlpha(12, dt);
      this.velX += (targetVx - this.velX) * velAlpha;
      this.velZ += (targetVz - this.velZ) * velAlpha;
      this.moveSpeed = Math.hypot(this.velX, this.velZ);
      this.worldX += this.velX * dt;
      this.worldZ += this.velZ * dt;
      this.worldY = typeof sampleGroundY === 'function'
        ? sampleGroundY(this.worldX, this.worldZ, this.worldY || playerY)
        : playerY;
      let desiredYaw = this.worldYaw;
      if (this.moveSpeed > 0.35 && distC > 0.28) {
        desiredYaw = Math.atan2(-this.velX, -this.velZ);
      } else if (typeof cinematicTargetYaw === 'number') {
        desiredYaw = cinematicTargetYaw;
      }
      let yawDiff = desiredYaw - this.worldYaw;
      yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
      this.worldYaw += yawDiff * dampAlpha(10.5, dt);
    } else {
      // Desired companion spot slightly behind & beside Taleel
      const goalX = playerX + pRightX * 1.25 - pFwdX * 1.05;
      const goalZ = playerZ + pRightZ * 1.25 - pFwdZ * 1.05;
      const dxGoal = goalX - this.worldX;
      const dzGoal = goalZ - this.worldZ;
      const distGoal = Math.hypot(dxGoal, dzGoal);
      const distPlayer = Math.hypot(playerX - this.worldX, playerZ - this.worldZ);

      if (distPlayer > 34) {
        this.worldX = goalX;
        this.worldZ = goalZ;
        this.velX = 0;
        this.velZ = 0;
        this.moveSpeed = 0;
      }

      let targetVx = 0;
      let targetVz = 0;
      if (distGoal > 1.05 && distPlayer > 1.45) {
        const wantFast = !isCrouching && (distGoal > 4.2 || (Boolean(isSprinting) && distGoal > 2.0));
        const speedCap = isCrouching ? 2.65 : (wantFast ? 8.1 : Math.min(4.5, 2.2 + distGoal * 1.15));
        targetVx = (dxGoal / distGoal) * speedCap;
        targetVz = (dzGoal / distGoal) * speedCap;
      } else if (distPlayer < 1.15 && distPlayer > 0.01) {
        // Step gently aside if Taleel walks directly into Iris
        const pushAway = (1.15 - distPlayer) * 3.0;
        targetVx = ((this.worldX - playerX) / distPlayer) * pushAway;
        targetVz = ((this.worldZ - playerZ) / distPlayer) * pushAway;
      }

      const velAlpha = dampAlpha(11, dt);
      this.velX += (targetVx - this.velX) * velAlpha;
      this.velZ += (targetVz - this.velZ) * velAlpha;
      this.moveSpeed = Math.hypot(this.velX, this.velZ);

      this.worldX += this.velX * dt;
      this.worldZ += this.velZ * dt;

      if (typeof resolveFootCollider === 'function') {
        const adjusted = resolveFootCollider(this.worldX, this.worldY, this.worldZ);
        if (adjusted) {
          this.worldX = adjusted.x;
          this.worldZ = adjusted.z;
        }
      }

      this.worldY = typeof sampleGroundY === 'function'
        ? sampleGroundY(this.worldX, this.worldZ, this.worldY || playerY)
        : playerY;

      let desiredYaw = this.worldYaw;
      if (this.moveSpeed > 0.45 && distPlayer > 1.35) {
        desiredYaw = Math.atan2(-this.velX, -this.velZ);
      } else if (distPlayer > 0.35) {
        desiredYaw = Math.atan2(-(playerX - this.worldX), -(playerZ - this.worldZ));
      }
      let yawDiff = desiredYaw - this.worldYaw;
      yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
      this.worldYaw += yawDiff * dampAlpha(9.5, dt);
    }

    this._setHeadHidden(false);
    this.rigRoot.scale.setScalar(1.0);
    this.modelRoot.scale.setScalar(0.95);
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.position.set(0, 0, 0);
    this.rigRoot.position.set(this.worldX, this.worldY, this.worldZ);
    this._euler.set(0, this.worldYaw, 0, 'YXZ');
    this.rigRoot.quaternion.setFromEuler(this._euler);

    const iFwdX = -Math.sin(this.worldYaw);
    const iFwdZ = -Math.cos(this.worldYaw);
    const iRightX = Math.cos(this.worldYaw);
    const iRightZ = -Math.sin(this.worldYaw);
    const localFwd = this.velX * iFwdX + this.velZ * iFwdZ;
    const localStrafe = this.velX * iRightX + this.velZ * iRightZ;

    this.crouchBlend += (((isCrouching || crouchBlend > 0.5) ? 1 : 0) - (this.crouchBlend || 0)) * dampAlpha(12, dt);
    if (this.crouchBlend < 0.002 && !isCrouching) this.crouchBlend = 0;

    if (this.idleMixer && (this.idleClipLoaded || this.walkClipLoaded || this.runClipLoaded)) {
      this._computeAndApplyThirdPersonLocomotion(dt, {
        speed: this.moveSpeed,
        localFwd,
        localStrafe,
        yaw: this.worldYaw,
        isSprinting,
        isCrouching: Boolean(isCrouching || this.crouchBlend > 0.5),
        crouchBlend: this.crouchBlend,
        hasWeapon: false,
        isJumping: Boolean(isJumping && !this.activeActionOverlay)
      });
    } else {
      this._resetAllBonesToRest();
    }

    // If Iris is holding/eating food on foot (and not kissing), raise her right arm cleanly to mouth
    const eatFoodW = this.kissBlend < 0.05 ? Math.max(this.holdFoodBlend * 0.85, this.eatBlend) : 0;
    if (eatFoodW > 0.02) {
      this.sides.right.upper.updateWorldMatrix(true, false);
      this.sides.right.upper.getWorldPosition(this._shoulderPos);
      const eatBob = this.eatActive ? (0.5 + 0.5 * Math.sin(this.eatTimer * 6.8)) : 0;
      const iFwdX = -Math.sin(this.worldYaw);
      const iFwdZ = -Math.cos(this.worldYaw);
      const iRightX = Math.cos(this.worldYaw);
      const iRightZ = -Math.sin(this.worldYaw);

      const hY = this.eatBlend > 0.05 ? (1.30 + this.eatBlend * (0.14 + eatBob * 0.05)) : 1.15;
      const hF = this.eatBlend > 0.05 ? 0.24 : 0.31;
      const hR = this.eatBlend > 0.05 ? 0.07 : 0.16;

      this._v2.set(this.worldX, this.worldY + hY, this.worldZ)
        .addScaledVector(this._v6.set(iRightX, 0, iRightZ), hR)
        .addScaledVector(this._v5.set(iFwdX, 0, iFwdZ), hF);
      this._polePos.copy(this._shoulderPos)
        .addScaledVector(this._v6, 0.20)
        .addScaledVector(this._v5, -0.16)
        .add(this._v4.set(0, -0.30, 0));

      this._anchorEuler.set(0, this.worldYaw, 0, 'YXZ');
      this._anchorQuat.setFromEuler(this._anchorEuler);
      this._buildPhoneHandQuatLocal(this._foodQuatGoal);
      this._qRightGoal.multiplyQuaternions(this._anchorQuat, this._foodQuatGoal);
      this._solveArmIK(this.sides.right, this._v2, this._qRightGoal, this._polePos, 0.84);
    }

    this._applyCinematicPoseOverlay(dt);
    this.rigRoot.updateMatrixWorld(true);
  }
}
