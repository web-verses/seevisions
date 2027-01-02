/* ==========================================================================
   CORELITE LIVE CINEMATICS — STORAGE HEIST & LAUNDROMAT ESCAPE SCENES
   Live playable 3D story-mode sequence reusing existing locations, NPC models
   (bad guy1.glb -> man1, bad guy2.glb -> man2, skylar.glb -> skylar),
   recorded voice lines with RMS lip-sync, long-WAIL police response, and
   seamless camera transitions back into player control.
   ========================================================================== */

import { defineScene } from './DriveCinematicDirector.js?v=1';

export const STORAGE_HEIST_VOICE_PATHS = Object.freeze([
  'assets/man11.mp3', 'assets/man12.mp3', 'assets/man13.mp3', 'assets/man14.mp3',
  'assets/man15.mp3', 'assets/man16.mp3', 'assets/man17.mp3',
  'assets/man21.mp3', 'assets/man22.mp3', 'assets/man23.mp3', 'assets/man24.mp3',
  'assets/man25.mp3', 'assets/man26.mp3',
  'assets/tal1.mp3', 'assets/tal2.mp3', 'assets/tal3.mp3', 'assets/tal4.mp3',
  'assets/tal5.mp3', 'assets/tal6.mp3', 'assets/tal7.mp3', 'assets/tal8.mp3',
  'assets/tal9.mp3', 'assets/tal10.mp3',
  'assets/sky1.mp3', 'assets/sky2.mp3', 'assets/sky3.mp3', 'assets/sky4.mp3', 'assets/sky5.mp3'
]);

const STANDOFF_DIALOGUE = [
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man11.mp3', text: 'You sound everything was already handled', expr: 'angry', gesture: 'point', holdAfter: 0.24 },
  { speaker: 'Man 2', speakerId: 'man2', audio: 'assets/man21.mp3', text: 'it was supposed to be...', expr: 'tense', gesture: 'shrug', holdAfter: 0.22 },
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man12.mp3', text: 'What the fuck does that mean', expr: 'angry', gesture: 'explain', holdAfter: 0.22 },
  { speaker: 'Man 2', speakerId: 'man2', audio: 'assets/man22.mp3', text: 'keep your voice down', expr: 'tense', gesture: 'point', holdAfter: 0.22 },
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man13.mp3', text: "Don't tell me to keep my voice down, you got me running around here like an idiot", expr: 'angry', gesture: 'explain', holdAfter: 0.24 },
  { speaker: 'Man 2', speakerId: 'man2', audio: 'assets/man23.mp3', text: "I told you I'd take care of it", expr: 'tense', gesture: 'explain', holdAfter: 0.22 },
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man14.mp3', text: "Yeah? well you haven't taken care of shit", expr: 'angry', gesture: 'point', holdAfter: 0.22 },
  { speaker: 'Man 2', speakerId: 'man2', audio: 'assets/man24.mp3', text: "you don't know what's going on, just leave it alone", expr: 'tense', gesture: 'explain', holdAfter: 0.22 },
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man15.mp3', text: "No I'm done leaving shit alone, you keep telling me the same thing every time", expr: 'angry', gesture: 'explain', holdAfter: 0.24 },
  { speaker: 'Man 2', speakerId: 'man2', audio: 'assets/man25.mp3', text: 'Watch how you talk to me', expr: 'angry', gesture: 'point', holdAfter: 0.24 },
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man16.mp3', text: 'Or what', expr: 'angry', gesture: 'shrug', holdAfter: 0.20 },
  { speaker: 'Man 2', speakerId: 'man2', audio: 'assets/man26.mp3', text: 'You wanna do this now?', expr: 'angry', gesture: 'point', holdAfter: 0.20 },
  { speaker: 'Man 1', speakerId: 'man1', audio: 'assets/man17.mp3', text: "I'm already here aren't I?", expr: 'angry', gesture: 'none', holdAfter: 0.26 }
];

function ensurePlayerOnFootAt(mod, x, y, z, yaw) {
  if (!mod) return;
  if (!mod.isOnFoot) {
    mod.exitCarOnFoot?.({ skipDoorAnim: true });
  }
  mod.playerX = x;
  mod.playerY = y;
  mod.playerZ = z;
  mod.playerYaw = yaw;
  mod.footCamYaw = yaw;
  mod.footCamPitch = 0;
  mod.footSpeed = 0;
  mod.footVelX = 0;
  mod.footVelZ = 0;
}

export function registerDefaultCinematicScenes(director) {
  if (!director || typeof director.registerScenes !== 'function') return [];

  return director.registerScenes([
    // -----------------------------------------------------------------------
    // PART 1: SELF-STORAGE ANNEX STANDOFF & SHOOTOUT
    // -----------------------------------------------------------------------
    defineScene({
      id: 'storage_heist_standoff',
      title: 'Storage Locker Standoff',
      subtitle: 'CoreLite Self-Storage Rear Annex',
      storyOnly: true,
      once: true,
      controlMode: 'locked',
      letterbox: true,
      releaseDuration: 0.9,
      ensureActors: ['man1', 'man2', 'skylar'],
      condition: ({ mod }) => {
        if (!mod?.isStoryInstance?.() || !mod.isOnFoot) return false;
        const st = mod.streetMission?.stage;
        if (st !== 'storage_stash') return false;
        return !mod.storyState?.getFlag?.('storage_standoff_done');
      },
      setup: async (ctx, options = {}) => {
        const { mod, actors } = ctx;
        mod.setStoryMusicSuppressed?.(true);
        mod.policeSystem?.stopStoryApproach?.(mod);
        void actors.preloadVoices?.(STORAGE_HEIST_VOICE_PATHS);

        if (options.replay) {
          mod.interiorsController?.resetMissionActorsAndProps?.();
          if (mod.streetMission) mod.streetMission.stage = 'storage_stash';
          mod.storyState?.setFlag?.('storage_standoff_done', false);
          mod.storyState?.setFlag?.('storage_grab_done', false);
          mod.storyState?.setFlag?.('storage_heist_completed', false);
        }

        // Ensure Man 1 and Man 2 stand face-to-face in the Rear Locker Annex
        actors.placeActor('man1', { x: -45.1, y: 0.14, z: 78.6 }, { x: -42.8, y: 0.14, z: 79.8 });
        actors.placeActor('man2', { x: -42.8, y: 0.14, z: 79.8 }, { x: -45.1, y: 0.14, z: 78.6 });

        const lookSouthYaw = Math.PI;
        if (options.replay || mod.playerX > -40.2 || mod.playerZ < 70.2) {
          ensurePlayerOnFootAt(mod, -43.9, 0.14, 71.2, lookSouthYaw);
        } else {
          ctx.turn('taleel', { x: -43.95, y: 0.14, z: 79.2 }, { duration: 0.35 });
        }
        actors.ensureTaleelThirdPersonForScene?.();
      },
      run: async (ctx) => {
        const { mod, actors } = ctx;
        const ic = mod.interiorsController;

        // Establishing indoor standoff angle looking down the annex at Man 1 & Man 2
        ctx.camera({
          type: 'custom',
          position: [-46.15, 1.82, 74.6],
          lookAt: [-43.9, 1.38, 79.2],
          fov: 48,
          transition: 0.75,
          ignoreColliders: true
        });
        await ctx.wait(0.6);
        if (ctx.isCancelled()) return;

        for (let i = 0; i < STANDOFF_DIALOGUE.length; i += 1) {
          if (ctx.isCancelled()) return;
          const line = STANDOFF_DIALOGUE[i];
          const isMan1 = line.speakerId === 'man1';

          // Alternate clean indoor OTS / medium framing as tension escalates
          let shotSpec = null;
          if (i === 1) {
            shotSpec = {
              type: 'custom',
              position: [-45.85, 1.66, 76.95],
              lookAt: [-42.85, 1.48, 79.75],
              fov: 40,
              transition: 0.58,
              ignoreColliders: true
            };
          } else if (i === 4) {
            shotSpec = {
              type: 'custom',
              position: [-41.85, 1.66, 80.95],
              lookAt: [-45.05, 1.48, 78.65],
              fov: 40,
              transition: 0.58,
              ignoreColliders: true
            };
          } else if (i === 8) {
            shotSpec = {
              type: 'custom',
              position: [-42.0, 1.64, 75.8],
              lookAt: [-44.2, 1.42, 79.4],
              fov: 43,
              transition: 0.65,
              ignoreColliders: true
            };
          } else if (i === 10) {
            shotSpec = {
              type: 'custom',
              position: [-46.05, 1.60, 79.9],
              lookAt: [-42.85, 1.48, 79.75],
              fov: 38,
              transition: 0.45,
              ignoreColliders: true
            };
          } else if (i === 12) {
            shotSpec = {
              type: 'custom',
              position: [-41.9, 1.62, 77.2],
              lookAt: [-44.7, 1.45, 78.8],
              fov: 38,
              transition: 0.42,
              ignoreColliders: true
            };
          }

          // Subtle listener reaction on opponent
          actors.setExpression(isMan1 ? 'man2' : 'man1', 'tense', 2.4);

          await ctx.say({
            speaker: line.speaker,
            speakerId: line.speakerId,
            text: line.text,
            audio: line.audio,
            expression: line.expr,
            gesture: line.gesture,
            lookAt: isMan1 ? 'man2' : 'man1',
            shot: shotSpec,
            holdAfter: line.holdAfter
          });
        }

        if (ctx.isCancelled()) return;

        // Wide shootout angle inside annex
        ctx.camera({
          type: 'custom',
          position: [-46.2, 1.72, 74.6],
          lookAt: [-43.9, 1.32, 79.2],
          fov: 50,
          transition: 0.35,
          ignoreColliders: true
        });

        actors.drawNpcPistol('man1');
        actors.drawNpcPistol('man2');
        await ctx.wait(0.58);
        if (ctx.isCancelled()) return;

        actors.fireNpcShot('man2', 'man1');
        await ctx.wait(0.16);
        if (ctx.isCancelled()) return;
        actors.fireNpcShot('man1', 'man2');
        await ctx.wait(0.14);
        if (ctx.isCancelled()) return;

        actors.collapseNpc('man1', 'man2');
        await ctx.wait(0.08);
        actors.collapseNpc('man2', 'man1');
        await ctx.wait(0.85);
        if (ctx.isCancelled()) return;

        // Taleel reaction
        ctx.camera({
          type: 'custom',
          position: [-42.2, 1.66, 73.6],
          lookAt: 'taleel',
          fov: 40,
          transition: 0.55,
          ignoreColliders: true
        });
        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'what the fuck',
          audio: 'assets/tal1.mp3',
          expression: 'shock',
          gesture: 'none',
          holdAfter: 0.35
        });
        if (ctx.isCancelled()) return;

        // Crack open the annex hero locker to draw Taleel forward
        if (ic?.missionLocker) {
          ic.missionLocker.targetOpen = 0.34;
          ic.missionLocker.inspectReady = true;
        }
        mod.storyState?.setFlag?.('storage_standoff_done', true);
        if (mod.streetMission) {
          mod.streetMission.stage = 'storage_grab';
        }
        mod.syncStreetMissionWaypoint?.();
        mod.updateMissionAndGpsUI?.(true);
      }
    }),

    // -----------------------------------------------------------------------
    // PART 2: THE GRAB & POLICE APPROACHING
    // -----------------------------------------------------------------------
    defineScene({
      id: 'storage_heist_grab',
      title: 'The Grab & Police Dispatch',
      subtitle: 'Locker Inspection & Approaching Sirens',
      storyOnly: true,
      once: true,
      controlMode: 'locked',
      letterbox: true,
      releaseDuration: 0.85,
      ensureActors: ['man1', 'man2', 'skylar'],
      condition: ({ mod }) => {
        if (!mod?.isStoryInstance?.() || !mod.isOnFoot) return false;
        const st = mod.streetMission?.stage;
        return st === 'storage_grab' && !mod.storyState?.getFlag?.('storage_grab_done');
      },
      setup: async (ctx, options = {}) => {
        const { mod, actors } = ctx;
        const ic = mod.interiorsController;
        mod.setStoryMusicSuppressed?.(true);
        void actors.preloadVoices?.(STORAGE_HEIST_VOICE_PATHS);

        if (options.replay) {
          ic?.resetMissionActorsAndProps?.();
          actors.collapseNpc('man1', 'man2');
          actors.collapseNpc('man2', 'man1');
          if (mod.streetMission) mod.streetMission.stage = 'storage_grab';
          mod.storyState?.setFlag?.('storage_standoff_done', true);
          mod.storyState?.setFlag?.('storage_grab_done', false);
          mod.storyState?.setFlag?.('storage_heist_completed', false);
          ensurePlayerOnFootAt(mod, -43.3, 0.14, 87.3, -Math.PI * 0.5);
        }

        if (ic?.missionLocker) {
          ic.missionLocker.targetOpen = 1.0;
          ic.missionLocker.inspectReady = true;
        }
        actors.ensureTaleelThirdPersonForScene?.();
        await ctx.move('taleel', { x: -42.65, y: 0.14, z: 87.48 }, {
          speed: 2.05,
          face: { x: -41.36, y: 0.14, z: 87.48 },
          timeout: 2.6
        });
      },
      run: async (ctx) => {
        const { mod, actors } = ctx;
        const ic = mod.interiorsController;
        const lockerPos = { x: -41.36, y: 1.24, z: 87.48 };

        // Smooth angle over Taleel's shoulder as locker swings open
        ctx.camera({
          type: 'custom',
          position: [-43.95, 1.62, 86.25],
          lookAt: lockerPos,
          fov: 39,
          transition: 0.72,
          ignoreColliders: true
        });
        await ctx.wait(0.35);
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'is that what I think it is',
          audio: 'assets/tal2.mp3',
          expression: 'shock',
          gesture: 'none',
          holdAfter: 0.18
        });
        if (ctx.isCancelled()) return;

        // Closer look directly into open locker shelves (cocaine bricks + duffel)
        ctx.camera({
          type: 'custom',
          position: [-42.9, 1.44, 87.05],
          lookAt: { x: -41.36, y: 1.18, z: 87.48 },
          fov: 34,
          transition: 0.8,
          ignoreColliders: true
        });
        await ctx.wait(0.28);
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'Oh shit',
          audio: 'assets/tal3.mp3',
          expression: 'shock',
          gesture: 'none',
          holdAfter: 0.0
        });
        if (ctx.isCancelled()) return;

        // Natural tense pause when Taleel processes what is inside the locker
        await ctx.wait(0.95);
        if (ctx.isCancelled()) return;

        // Reaction reverse on Taleel
        ctx.camera({
          type: 'custom',
          position: [-43.9, 1.64, 88.55],
          lookAt: [-42.65, 1.54, 87.48],
          fov: 38,
          transition: 0.6,
          ignoreColliders: true
        });
        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'You gotta be fucking kidding me',
          audio: 'assets/tal4.mp3',
          expression: 'tense',
          gesture: 'none',
          holdAfter: 0.25
        });
        if (ctx.isCancelled()) return;

        // Pickup animation & grabbing the cocaine stash from locker
        ctx.camera({
          type: 'custom',
          position: [-44.35, 1.56, 86.05],
          lookAt: [-41.95, 1.24, 87.48],
          fov: 44,
          transition: 0.52,
          ignoreColliders: true
        });
        void actors.playAnimation('taleel', 'pickup', {
          loop: false,
          duration: 1.2,
          timeScale: 1.05,
          cancelOnMove: false
        });
        await ctx.wait(0.56);
        if (ctx.isCancelled()) return;

        if (ic?.missionLocker) {
          ic.missionLocker.stashTaken = true;
          ic.missionLocker.inspectReady = false;
          if (ic.missionLocker.stashGroup) ic.missionLocker.stashGroup.visible = false;
          if (ic.missionLocker.interiorGlowMesh) ic.missionLocker.interiorGlowMesh.visible = false;
        }
        mod.playInteractionAudio?.('pickup');

        // Start approaching police cruisers + distant long-WAIL sirens right as stash is grabbed
        mod.policeSystem?.startStoryApproach?.(mod);

        await ctx.wait(0.95);
        if (ctx.isCancelled()) return;

        // Taleel hears the distant sirens and snaps head toward the rear exit
        await ctx.turn('taleel', { x: -47.34, y: 0.14, z: 81.0 }, { duration: 0.42 });
        ctx.camera({
          type: 'custom',
          position: [-44.1, 1.64, 86.2],
          lookAt: [-42.65, 1.52, 87.48],
          fov: 40,
          transition: 0.45,
          ignoreColliders: true
        });

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'fuck',
          audio: 'assets/tal5.mp3',
          expression: 'tense',
          gesture: 'none',
          holdAfter: 0.25
        });
        if (ctx.isCancelled()) return;

        // Unscripted dispatch radio transmission over police scanner
        mod.policeSystem?.triggerStoryRadioTransmission?.(mod, 0);
        await ctx.wait(2.55);
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'I gotta get out of here',
          audio: 'assets/tal6.mp3',
          expression: 'tense',
          gesture: 'none',
          holdAfter: 0.12
        });
        if (ctx.isCancelled()) return;

        // Pre-open storage back door partway or ready for smooth escape & return full control facing exit
        mod.storyState?.setFlag?.('storage_grab_done', true);
        if (mod.streetMission) {
          mod.streetMission.stage = 'storage_escape';
        }
        mod.syncStreetMissionWaypoint?.();
        mod.updateMissionAndGpsUI?.(true);
        mod.showPickupToast?.('Sirens closing in — escape out the Storage Back Door through the alley to the Laundromat!', 'mission');
      }
    }),

    // -----------------------------------------------------------------------
    // PART 3: ESCAPE INTO BACK OF LAUNDROMAT WITH SKYLAR
    // -----------------------------------------------------------------------
    defineScene({
      id: 'storage_heist_laundromat',
      title: 'Laundromat Back Room (Skylar)',
      subtitle: 'Hiding the Stash with Skylar',
      storyOnly: true,
      once: true,
      controlMode: 'locked',
      letterbox: true,
      releaseDuration: 0.9,
      ensureActors: ['skylar'],
      condition: ({ mod }) => {
        if (!mod?.isStoryInstance?.() || !mod.isOnFoot) return false;
        const st = mod.streetMission?.stage;
        return st === 'storage_escape' && !mod.storyState?.getFlag?.('storage_heist_completed');
      },
      setup: async (ctx, options = {}) => {
        const { mod, actors } = ctx;
        const ic = mod.interiorsController;
        mod.setStoryMusicSuppressed?.(true);
        void actors.preloadVoices?.(STORAGE_HEIST_VOICE_PATHS);

        if (options.replay) {
          if (mod.streetMission) mod.streetMission.stage = 'storage_escape';
          mod.storyState?.setFlag?.('storage_heist_completed', false);
          if (ic?.laundryStashDropProp) ic.laundryStashDropProp.visible = false;
          ensurePlayerOnFootAt(mod, -60.9, 0.14, 81.1, Math.PI * 0.5);
          if (!mod.policeSystem?.storyApproachActive) {
            mod.policeSystem?.startStoryApproach?.(mod);
          }
        }

        actors.placeActor('skylar', { x: -65.2, y: 0.14, z: 83.2 }, { x: -62.5, y: 0.14, z: 81.3 });
        actors.ensureTaleelThirdPersonForScene?.();

        await ctx.move('taleel', { x: -62.6, y: 0.14, z: 81.3 }, {
          speed: 2.35,
          face: 'skylar',
          timeout: 2.8
        });
        actors.turnTo('skylar', 'taleel', { duration: 0.35 });
      },
      run: async (ctx) => {
        const { mod, actors } = ctx;
        const ic = mod.interiorsController;

        // Back laundry room two-shot framing Skylar & Taleel
        ctx.camera({
          type: 'custom',
          position: [-61.35, 1.64, 85.45],
          lookAt: [-64.0, 1.44, 82.25],
          fov: 44,
          transition: 0.72,
          ignoreColliders: true
        });
        await ctx.wait(0.32);
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Skylar',
          speakerId: 'skylar',
          text: 'did you hear that?',
          audio: 'assets/sky1.mp3',
          expression: 'worried',
          gesture: 'explain',
          lookAt: 'taleel',
          holdAfter: 0.24
        });
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'yeah.. I heard',
          audio: 'assets/tal7.mp3',
          expression: 'tense',
          gesture: 'nod',
          lookAt: 'skylar',
          holdAfter: 0.24
        });
        if (ctx.isCancelled()) return;

        // Closer shot on Skylar as sirens continue outside
        ctx.camera({
          type: 'custom',
          position: [-62.25, 1.62, 80.75],
          lookAt: [-65.2, 1.48, 83.2],
          fov: 38,
          transition: 0.65,
          ignoreColliders: true
        });

        await ctx.say({
          speaker: 'Skylar',
          speakerId: 'skylar',
          text: 'that noise outside, sounded like gunshots...',
          audio: 'assets/sky2.mp3',
          expression: 'worried',
          gesture: 'explain',
          lookAt: 'taleel',
          holdAfter: 0.22
        });
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Skylar',
          speakerId: 'skylar',
          text: "do you think somebody's shooting?",
          audio: 'assets/sky3.mp3',
          expression: 'worried',
          gesture: 'none',
          lookAt: 'taleel',
          holdAfter: 0.26
        });
        if (ctx.isCancelled()) return;

        // Reverse angle framing Taleel & back storage cart as he leaves the stash
        ctx.camera({
          type: 'custom',
          position: [-65.05, 1.64, 84.55],
          lookAt: [-62.75, 1.44, 81.55],
          fov: 42,
          transition: 0.68,
          ignoreColliders: true
        });

        // Reveal the hidden duffel & brick in the back laundry room partway through Taleel's explanation
        setTimeout(() => {
          if (!ctx.isCancelled() && ic?.laundryStashDropProp) {
            ic.laundryStashDropProp.visible = true;
          }
        }, 2800);

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: "idk, listen I cant bring my stuff home tonight, so I'm gonna leave it in the back I'll pick it up tomorrow.",
          audio: 'assets/tal8.mp3',
          expression: 'tense',
          gesture: 'explain',
          lookAt: 'skylar',
          holdAfter: 0.24
        });
        if (ctx.isCancelled()) return;

        // Two-shot back room close exchange
        ctx.camera({
          type: 'custom',
          position: [-61.35, 1.64, 85.45],
          lookAt: [-64.0, 1.44, 82.25],
          fov: 44,
          transition: 0.65,
          ignoreColliders: true
        });

        await ctx.say({
          speaker: 'Skylar',
          speakerId: 'skylar',
          text: 'Again? you keep leaving your stuff here',
          audio: 'assets/sky4.mp3',
          expression: 'tense',
          gesture: 'shrug',
          lookAt: 'taleel',
          holdAfter: 0.24
        });
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'I know just one more night',
          audio: 'assets/tal9.mp3',
          expression: 'neutral',
          gesture: 'explain',
          lookAt: 'skylar',
          holdAfter: 0.26
        });
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Skylar',
          speakerId: 'skylar',
          text: 'Alright, but you better come get it tomorrow.',
          audio: 'assets/sky5.mp3',
          expression: 'relieved',
          gesture: 'nod',
          lookAt: 'taleel',
          holdAfter: 0.24
        });
        if (ctx.isCancelled()) return;

        await ctx.say({
          speaker: 'Taleel',
          speakerId: 'taleel',
          text: 'Yeah, I will',
          audio: 'assets/tal10.mp3',
          expression: 'relieved',
          gesture: 'nod',
          lookAt: 'skylar',
          holdAfter: 0.32
        });
        if (ctx.isCancelled()) return;

        if (ic?.laundryStashDropProp) {
          ic.laundryStashDropProp.visible = true;
        }
        mod.policeSystem?.stopStoryApproach?.(mod);
        mod.setStoryMusicSuppressed?.(false);
        mod.storyState?.setFlag?.('storage_heist_completed', true);
        if (mod.streetMission) {
          mod.streetMission.stage = 'complete';
        }
        mod.syncStreetMissionWaypoint?.();
        mod.updateMissionAndGpsUI?.(true);
        mod.showPickupToast?.('Package stashed in the back room with Skylar — coast is clear.', 'mission');
      }
    })
  ]);
}
