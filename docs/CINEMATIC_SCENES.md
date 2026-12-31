# CoreLite Live Gameplay Cinematic & Interactive Story System

This framework lets you direct **GTA 6–style live-world cinematics** and **Life is Strange / Telltale branching interactive choices** inside the real 3D world (`Driving3DModule`), using existing character rigs, locations, and vehicles.

## Architecture Overview

- **`js/modules/DriveStoryState.js`**: Persistent story memory (`decisions`, `flags`, character stats `{ trust, warmth, tension, attitude }`, delayed consequences, callback tracking, and `ConditionEngine` integration). Strictly isolated to story instances (`isStoryInstance()`), never shared into online multiplayer.
- **`js/modules/DriveCinematicCamera.js`**: Real-time camera director supporting smooth transitions (`easeInOutCubic`, `smoothstep`, `expo`, `cut`), shots (`ots`, `closeup`, `reaction`, `two_shot`, `wide`, `establishing`, `tracking`, `vehicle_entry`, `car_exterior`, `car_interior`, `custom`), dolly/orbit/pan/breath motion, collider avoidance, and smooth camera release blending (`beginRelease`) back into normal gameplay.
- **`js/modules/DriveCinematicActors.js`**: Directs existing rigs (`taleel`, `iris`, `zack`, `mickey`) without creating duplicate models: movement (`moveTo`, `approach`, `walkTogether`), turns (`turnTo`), expressions (`smile`, `warm`, `concerned`, `serious`, `angry`, `surprised`), gestures (`nod`, `shake_head`, `explain`, `shrug`, `point`, `wave`, `lean_in`), postures (`standing`, `sit`, `lean`), lip-sync speaking (`speak`), and scripted vehicle boarding (`enterVehicle` / `exitVehicle`).
- **`js/modules/DriveCinematicUI.js`**: Low-footprint floating Life is Strange / Telltale choice cluster, animated countdown timer bar, speaker dialogue line, memory whisper banner, and full keyboard + mouse/touch + PS5 DualSense controller support.
- **`js/modules/DriveCinematicDirector.js`**: Reusable declarative scene runner with cancellation safety, scene registry, and natural-language authoring helpers (`defineScene`, `shot`, `say`, `choice`, `branch`).
- **`js/modules/DriveCinematicScenes.js`**: Built-in Room 114 scenes (`motel_curbside_check_in`, `zack_coffee_negotiation`, `mickey_vip_standoff`).

---

## Player Control Modes

Set `controlMode` on a scene or mid-scene via `{ type: 'control', mode, walkBounds }`:

- `'full'`: Full player camera and movement control while dialogue/UI plays.
- `'camera_directed'`: Cinematic camera directs the view; player retains ambient movement freedom when walking or scripted auto-drive.
- `'limited_walk'`: Player keeps slow walking control (`WASD` / Left Stick) tethered inside `walkBounds` (`{ near: 'car', radius: 4.5, maxSpeed: 1.85 }`), while Arrow keys / `1-6` / `Enter` / D-Pad / `Cross` select choices cleanly.
- `'locked'`: Full cinematic staging; movement/aim/weapon controls are paused while `WASD`/Arrows/Stick/Mouse/Controller handle dialogue & choices.

---

## Describing Scenes in Natural Language for Gemini

Just describe the scene you want in plain English (characters, where it takes place, mood/camera style, choices, and what consequences or state changes happen). For example:

> *"Create a scene outside Cotton Club where Iris confronts Taleel after he ignores Zack's message. Start with a wide street shot, have Taleel walk up beside her, switch to tight over-the-shoulder and close-up reaction angles, and give the player a 10-second timed choice with 3 responses that affect Iris's trust and trigger a later callback."*

Gemini can add a single declarative `defineScene({...})` entry in `js/modules/DriveCinematicScenes.js` without modifying any underlying camera, actor, or UI engine files.

---

## Minimal Declarative Scene Example

```js
import { defineScene, shot, say, choice, branch } from './DriveCinematicDirector.js?v=1';

export const myScene = defineScene({
  id: 'diner_check_in',
  title: 'Late Night Check-In',
  storyOnly: true,
  once: true,
  controlMode: 'limited_walk',
  walkBounds: { near: 'taleel', radius: 4.0, maxSpeed: 1.8 },
  ensureActors: ['taleel', 'iris'],
  beats: [
    shot('two_shot', { subject: 'taleel', target: 'iris', dist: 2.8, fov: 42 }),
    { type: 'walkTogether', actors: ['taleel', 'iris'], to: { near: 'car', right: -2, forward: 0.5 }, speed: 1.9 },
    say('Iris', 'Did you really hear what Zack just said?', {
      speakerId: 'iris',
      expression: 'concerned',
      gesture: 'explain',
      shot: { type: 'ots', subject: 'taleel', target: 'iris', shoulder: 'right', backDist: 1.25 }
    }),
    choice(
      'diner_reaction',
      [
        {
          id: 'trust_me',
          label: 'Relax, I already saw it coming.',
          relationship: { iris: { trust: 6, warmth: 5 } },
          memoryNotice: 'Iris will remember your calm response.',
          beats: [
            say('Iris', "Then let's get moving before it gets crowded.", {
              speakerId: 'iris',
              expression: 'smile',
              gesture: 'nod',
              shot: { type: 'closeup', subject: 'iris', target: 'taleel', dist: 1.25, fov: 36 }
            })
          ]
        },
        {
          id: 'warn_her',
          label: 'Stay by the car if anything goes sideways.',
          relationship: { iris: { tension: 8 } },
          setFlags: { warned_iris_at_diner: true },
          queueConsequence: {
            id: 'iris_stays_back_later',
            triggerOn: 'any_scene',
            toast: 'Iris stayed near the car like you asked.'
          }
        }
      ],
      { decisionId: 'diner_reaction', timer: 12, defaultChoiceId: 'trust_me' }
    )
  ]
});
```

---

## CoreLite Engine Limitations & Practical Alternatives Used

1. **Zack & Mickey NPC Rigs (`zack.glb`)**: These NPC models do not contain baked sitting, leaning, or dialogue gesture FBX animations or facial morph targets. *Alternative*: `DriveInteriorsBuilder` lazily retargets `Walking.fbx` for movement and applies procedural Mixamo upper-body/head bone motion for turns, nods, hand gestures, and talking cadence.
2. **Hero Car / Traffic Doors**: Existing vehicle `.glb` meshes do not expose animated articulated door meshes. *Alternative*: `enterVehicle()` moves both characters to driver/passenger door anchors, frames a `vehicle_entry` angle with a `lean_in` gesture, and seamlessly transitions into the vehicle interior (`enterCarFromFoot({ force: true })`).
3. **Audio Phoneme Lip-Sync**: CoreLite does not ship a runtime audio phoneme analyzer. *Alternative*: `DriveFirstPersonArms` and `DriveIrisPassenger` animate smooth procedural jaw/mouth/vowel curves synchronized with dialogue line durations and CoreLite audio cues.
