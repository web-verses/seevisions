/* ==========================================================================
   CORELITE LIVE CINEMATICS — STORY MODE SCENES (ROOM 114)
   Declarative live-world interactive cinematic scenes integrated directly
   into Taleel & Iris's Story progression without breaking normal gameplay.
   ========================================================================== */

import { defineScene, shot, say, choice, branch } from './DriveCinematicDirector.js?v=1';

function buildCurbsideCheckInScene() {
  return defineScene({
    id: 'motel_curbside_check_in',
    title: 'Curbside Departure',
    subtitle: 'Outside Neon Moonlight Motel · Taleel & Iris',
    storyOnly: true,
    controlMode: 'camera_directed',
    letterbox: true,
    releaseDuration: 1.0,
    ensureActors: ['taleel', 'iris'],
    setup(ctx) {
      const mod = ctx.mod;
      // If triggered while in vehicle (e.g. manual replay from Pause Menu), step out cleanly beside car
      if (!mod.isOnFoot) {
        mod.exitCarOnFoot?.();
      }
      ctx.actors?.ensureTaleelThirdPersonForScene?.();
      // Place actors cleanly beside the parked car curb if they are far away (e.g., replay test)
      const distCar = Math.hypot((mod.playerX || 0) - (mod.carX || 0), (mod.playerZ || 0) - (mod.carZ || 0));
      if (distCar > 12) {
        ctx.place('taleel', { near: 'car', right: -3.2, forward: -3.6 }, 'car');
        ctx.place('iris', { near: 'car', right: -1.9, forward: -3.9 }, 'car');
      } else {
        ctx.place('iris', { near: 'taleel', right: 1.05, forward: -0.25 }, 'car');
      }
      mod.stateManager?.setFlag?.('curbside_scene_started', true);
    },
    beats: [
      shot('establishing', {
        subject: 'taleel',
        target: 'car',
        offset: [4.8, 2.75, 5.4],
        dollySpeed: -0.22,
        orbitSpeed: 0.04,
        fov: 50,
        transition: 0.85
      }),
      {
        type: 'walkTogether',
        actors: ['taleel', 'iris'],
        to: { near: 'car', right: -2.0, forward: 0.2 },
        spacing: 1.08,
        speed: 1.95,
        await: true
      },
      { type: 'turn', actor: 'iris', to: 'taleel', duration: 0.35 },
      { type: 'turn', actor: 'taleel', to: 'iris', duration: 0.35 },
      {
        type: 'control',
        mode: 'limited_walk',
        walkBounds: { near: 'car', radius: 4.5, maxSpeed: 1.85 }
      },
      shot('two_shot', {
        subject: 'taleel',
        target: 'iris',
        side: 'right',
        dist: 2.85,
        heightOffset: 1.48,
        targetHeight: 1.45,
        fov: 42,
        transition: 0.72
      }),
      say('Iris', "Air feels heavier tonight. You're sure hitting up Zack at Midnight Roast is the right move?", {
        speakerId: 'iris',
        expression: 'concerned',
        gesture: 'explain',
        lookAt: 'taleel',
        shot: { type: 'ots', subject: 'taleel', target: 'iris', shoulder: 'right', backDist: 1.25, fov: 40, transition: 0.65 }
      }),
      choice(
        'curbside_plan_v1',
        [
          {
            id: 'cautious',
            label: "We don't know if Zack's crew plays straight. Stay sharp.",
            tag: 'Honest · Guarded',
            relationship: { iris: { warmth: 5, tension: 6 } },
            setFlags: { curbside_tone: 'cautious' },
            memoryNotice: 'Iris will remember your caution.',
            queueConsequence: {
              id: 'zack_cautious_vibe',
              triggerOn: 'zack_coffee_negotiation',
              toast: 'Iris’s warning is still on your mind.',
              effects: { setFlags: { cautious_entering_roast: true } }
            },
            beats: [
              say('Taleel', "We don't know if Zack's people even play straight. Keep your eyes on the lot when we pull up.", {
                speakerId: 'taleel',
                expression: 'serious',
                gesture: 'shake_head',
                shot: { type: 'closeup', subject: 'taleel', target: 'iris', dist: 1.28, angleOffset: 0.36, fov: 36, transition: 0.55 }
              }),
              say('Iris', "At least you're not walking into it blind. I've got your six, Taleel.", {
                speakerId: 'iris',
                expression: 'warm',
                gesture: 'nod',
                shot: { type: 'reaction', subject: 'iris', target: 'taleel', dist: 1.24, angleOffset: -0.32, fov: 36, transition: 0.55 }
              })
            ]
          },
          {
            id: 'confident',
            label: "Trust me. I'll handle Zack and Mickey myself.",
            tag: 'Bold · Confident',
            relationship: { iris: { trust: 8, warmth: 5 } },
            setFlags: { curbside_tone: 'bold' },
            memoryNotice: 'Iris trusts your lead.',
            queueConsequence: {
              id: 'mickey_bold_rep',
              triggerOn: 'mickey_vip_standoff',
              toast: 'Word traveled fast from the boulevard.',
              effects: { trust: { mickey: 5 } }
            },
            beats: [
              say('Taleel', "Leave Zack and Mickey to me. Just stay close and let me talk the numbers.", {
                speakerId: 'taleel',
                expression: 'smile',
                gesture: 'nod',
                shot: { type: 'closeup', subject: 'taleel', target: 'iris', dist: 1.28, angleOffset: 0.34, fov: 36, transition: 0.55 }
              }),
              say('Iris', "Look at you talking like we already own this strip. Alright — show me.", {
                speakerId: 'iris',
                expression: 'smile',
                gesture: 'wave',
                shot: { type: 'reaction', subject: 'iris', target: 'taleel', dist: 1.22, angleOffset: -0.34, fov: 36, transition: 0.55 }
              })
            ]
          },
          {
            id: 'tactical',
            label: "Eyes on the exits. Get in quick, no distractions.",
            tag: 'Focused · Quiet',
            relationship: { iris: { trust: 3, tension: 8 } },
            setFlags: { curbside_tone: 'tactical' },
            memoryNotice: 'Iris noticed your all-business tone.',
            beats: [
              say('Taleel', "We keep it strictly business. Eyes on the doors, no lingering around the tables.", {
                speakerId: 'taleel',
                expression: 'serious',
                gesture: 'point',
                shot: { type: 'closeup', subject: 'taleel', target: 'iris', dist: 1.3, angleOffset: 0.34, fov: 36, transition: 0.55 }
              }),
              say('Iris', "Copy that. Cold and quick. Come on, let's roll.", {
                speakerId: 'iris',
                expression: 'serious',
                gesture: 'nod',
                shot: { type: 'reaction', subject: 'iris', target: 'taleel', dist: 1.24, angleOffset: -0.32, fov: 36, transition: 0.55 }
              })
            ]
          }
        ],
        {
          decisionId: 'curbside_plan',
          timer: 15,
          defaultChoiceId: 'cautious',
          prompt: { speaker: 'Iris', text: "You really believe Zack's money comes easy tonight?" },
          shot: { type: 'two_shot', subject: 'taleel', target: 'iris', side: 'left', dist: 2.7, fov: 40, orbitSpeed: 0.03, transition: 0.6 }
        }
      ),
      { type: 'control', mode: 'camera_directed' },
      {
        type: 'enterVehicle',
        side: 'left',
        shot: { type: 'vehicle_entry', side: 'left', dist: 3.1, heightOffset: 1.44, transition: 0.65 }
      },
      {
        type: 'autoDrive',
        gas: 0.34,
        steer: 0.04,
        duration: 1.45,
        shot: { type: 'car_exterior', preset: 'quarter_rear', fov: 48, transition: 0.72 }
      },
      {
        type: 'event',
        name: 'showToast',
        payload: { text: 'Drive to Midnight Roast or check your Phone [P] for Zack.', kind: 'mission' }
      }
    ]
  });
}

function buildZackCoffeeScene() {
  return defineScene({
    id: 'zack_coffee_negotiation',
    title: "Midnight Roast · Zack's Cut",
    subtitle: 'Interactive Street Negotiation',
    storyOnly: true,
    controlMode: 'camera_directed',
    letterbox: true,
    releaseDuration: 0.85,
    ensureActors: ['taleel', 'zack'],
    setup(ctx) {
      const mod = ctx.mod;
      if (!mod.isOnFoot) mod.exitCarOnFoot?.();
      ctx.actors?.ensureTaleelThirdPersonForScene?.();
      const zackPose = ctx.actors?.getActorPose?.('zack');
      if (zackPose) {
        ctx.place('taleel', { near: 'zack', right: 0.15, forward: 1.65 }, 'zack');
      }
    },
    beats: [
      { type: 'turn', actor: 'zack', to: 'taleel', duration: 0.35 },
      { type: 'turn', actor: 'taleel', to: 'zack', duration: 0.35 },
      shot('ots', { subject: 'taleel', target: 'zack', shoulder: 'right', backDist: 1.26, fov: 40, transition: 0.65 }),
      branch(
        { type: 'decision', decisionId: 'curbside_plan', choiceId: 'cautious' },
        [
          say('Zack', "Easy, Taleel — you look like you're scanning the whole block. Just set the cup right here.", {
            speakerId: 'zack',
            gesture: 'explain',
            onStart: null,
            shot: { type: 'closeup', subject: 'zack', target: 'taleel', dist: 1.32, angleOffset: 0.3, fov: 37, transition: 0.5 }
          }),
          { type: 'event', name: 'showToast', payload: { text: 'Zack picked up on your guarded posture.', kind: 'info' } }
        ],
        [
          say('Zack', "Right on time. That's what I like to hear — fresh roast and zero excuses.", {
            speakerId: 'zack',
            gesture: 'nod',
            shot: { type: 'closeup', subject: 'zack', target: 'taleel', dist: 1.32, angleOffset: 0.3, fov: 37, transition: 0.5 }
          })
        ]
      ),
      { type: 'event', name: 'clearHeldFood' },
      say('Zack', "Mickey's waiting down at Cotton Club. Before I pass his contact, what's our split on this run?", {
        speakerId: 'zack',
        gesture: 'explain',
        shot: { type: 'two_shot', subject: 'taleel', target: 'zack', side: 'right', dist: 2.75, fov: 42, transition: 0.6 }
      }),
      choice(
        'zack_deal_v1',
        [
          {
            id: 'standard',
            label: "Standard $220. Keep Mickey's line open.",
            tag: 'Clean Business · +$220',
            relationship: { zack: { trust: 7, warmth: 4 } },
            effects: { setFlags: { zack_deal_outcome: 'standard' } },
            triggerEvent: { name: 'adjustCash', payload: { amount: 220, label: 'Coffee Delivery for Zack' } },
            memoryNotice: 'Zack appreciates clean business.',
            beats: [
              say('Zack', "Clean and professional. Here's your $220, and Mickey's number just hit your phone.", {
                speakerId: 'zack',
                gesture: 'nod',
                shot: { type: 'reaction', subject: 'zack', target: 'taleel', dist: 1.28, angleOffset: -0.28, fov: 36, transition: 0.5 }
              })
            ]
          },
          {
            id: 'squeeze',
            label: "Late-night run costs extra. Make it $280.",
            tag: 'Push Back · +$280 · High Tension',
            relationship: { zack: { trust: -5, tension: 14 } },
            effects: { setFlags: { zack_deal_outcome: 'squeezed', squeezed_zack: true } },
            triggerEvent: { name: 'adjustCash', payload: { amount: 280, label: 'Negotiated Hazard Cut (Zack)' } },
            memoryNotice: 'Zack will remember you squeezed him.',
            queueConsequence: {
              id: 'mickey_heard_squeeze',
              triggerOn: 'mickey_vip_standoff',
              toast: 'Zack already texted Mickey about your price bump.',
              effects: { trust: { mickey: -8 }, relationships: { mickey: { tension: 15 } } }
            },
            beats: [
              say('Zack', "Hustler, huh? Fine — take $280. Just don't try flexing numbers like that on Mickey.", {
                speakerId: 'zack',
                gesture: 'shake_head',
                shot: { type: 'reaction', subject: 'zack', target: 'taleel', dist: 1.24, angleOffset: 0.34, fov: 35, transition: 0.45 }
              })
            ]
          },
          {
            id: 'goodwill',
            label: "Give me $180 and put a good word in with Mickey.",
            tag: 'Build Trust · +$180 · Strong Ally',
            relationship: { zack: { trust: 15, warmth: 12, tension: -8 } },
            effects: { setFlags: { zack_deal_outcome: 'goodwill', zack_vouched: true } },
            triggerEvent: { name: 'adjustCash', payload: { amount: 180, label: 'Coffee Delivery + Zack Vouch' } },
            memoryNotice: 'Zack will vouch for you with Mickey.',
            queueConsequence: {
              id: 'mickey_zack_vouch',
              triggerOn: 'mickey_vip_standoff',
              toast: 'Zack vouched for you before you arrived.',
              effects: { relationships: { mickey: { trust: 14, warmth: 8, tension: -10 } } }
            },
            beats: [
              say('Zack', "Smart man thinking past tonight. Consider yourself vouched at Cotton Club.", {
                speakerId: 'zack',
                gesture: 'nod',
                shot: { type: 'reaction', subject: 'zack', target: 'taleel', dist: 1.28, angleOffset: -0.25, fov: 36, transition: 0.5 }
              })
            ]
          }
        ],
        {
          decisionId: 'zack_deal',
          prompt: { speaker: 'Zack', text: "What's our split on this run?" },
          shot: { type: 'ots', subject: 'zack', target: 'taleel', shoulder: 'left', backDist: 1.3, fov: 40, transition: 0.55 }
        }
      ),
      { type: 'event', name: 'unlockMickeyContact' },
      { type: 'event', name: 'advanceStreetMission', payload: 'text_mickey' },
      {
        type: 'event',
        name: 'showToast',
        payload: { text: 'New contact unlocked: Mickey — open Phone [P] & text him!', kind: 'mission' }
      }
    ]
  });
}

function buildMickeyVipScene() {
  return defineScene({
    id: 'mickey_vip_standoff',
    title: 'Cotton Club · VIP Drop',
    subtitle: 'High-Stakes Timed Decision',
    storyOnly: true,
    controlMode: 'camera_directed',
    letterbox: true,
    releaseDuration: 0.95,
    ensureActors: ['taleel', 'mickey'],
    setup(ctx) {
      const mod = ctx.mod;
      if (!mod.isOnFoot) mod.exitCarOnFoot?.();
      ctx.actors?.ensureTaleelThirdPersonForScene?.();
      const mPose = ctx.actors?.getActorPose?.('mickey');
      if (mPose) {
        ctx.place('taleel', { near: 'mickey', right: -0.1, forward: 1.75 }, 'mickey');
      }
    },
    beats: [
      { type: 'turn', actor: 'mickey', to: 'taleel', duration: 0.35 },
      { type: 'turn', actor: 'taleel', to: 'mickey', duration: 0.35 },
      shot('two_shot', { subject: 'taleel', target: 'mickey', side: 'left', dist: 2.75, fov: 42, orbitSpeed: 0.03, transition: 0.7 }),
      branch(
        { type: 'flag', key: 'squeezed_zack', equals: true },
        [
          say('Mickey', "Zack tells me you like rewriting prices mid-job. Let's get one thing straight — not at my club.", {
            speakerId: 'mickey',
            gesture: 'point',
            shot: { type: 'closeup', subject: 'mickey', target: 'taleel', dist: 1.26, angleOffset: 0.28, fov: 35, transition: 0.5 }
          })
        ],
        [
          say('Mickey', "Word from Zack is you move quietly and deliver clean. That puts you ahead of half this city.", {
            speakerId: 'mickey',
            gesture: 'nod',
            shot: { type: 'closeup', subject: 'mickey', target: 'taleel', dist: 1.28, angleOffset: -0.26, fov: 36, transition: 0.5 }
          })
        ]
      ),
      choice(
        'mickey_vip_v1',
        [
          {
            id: 'pro_cut',
            label: "Full drop delivered. Give us our $450 cut.",
            tag: 'Steady · +$450',
            relationship: { mickey: { trust: 8 } },
            triggerEvent: { name: 'adjustCash', payload: { amount: 450, label: 'Cotton Club VIP Drop (Mickey)' } },
            memoryNotice: 'Mickey sees you as reliable.',
            beats: [
              say('Mickey', "Solid work, Taleel. Take the $450 and keep your radio low tonight.", {
                speakerId: 'mickey',
                gesture: 'nod',
                shot: { type: 'reaction', subject: 'mickey', target: 'taleel', dist: 1.26, fov: 36, transition: 0.5 }
              })
            ]
          },
          {
            id: 'ambitious',
            label: "We aren't errand runners. Cut us in on the real VIP runs.",
            tag: 'High Stakes · +$520 if vouched / +$400 if tense',
            relationship: { mickey: { tension: 10, trust: 4 } },
            setFlags: { mickey_stance: 'ambitious' },
            onSelect: async (ctx) => {
              const vouched = Boolean(ctx.state?.getFlag?.('zack_vouched')) && !ctx.state?.getFlag?.('squeezed_zack');
              const pay = vouched ? 520 : 400;
              await ctx.event('adjustCash', { amount: pay, label: 'Cotton Club High-Stakes Cut' });
              if (vouched) {
                ctx.memory('Mickey respected your nerve ($520 bonus).');
                await ctx.say({
                  speaker: 'Mickey',
                  speakerId: 'mickey',
                  text: "Zack backed your name, so I'll sweeten this to $520. Don't make me regret it.",
                  gesture: 'explain',
                  shot: { type: 'closeup', subject: 'mickey', target: 'taleel', dist: 1.24, fov: 35, transition: 0.45 }
                });
              } else {
                ctx.memory('Mickey trimmed your cut after the friction ($400).');
                await ctx.say({
                  speaker: 'Mickey',
                  speakerId: 'mickey',
                  text: "Ambition's cheap, kid. Take $400 and prove you can hold the strip first.",
                  gesture: 'shake_head',
                  shot: { type: 'closeup', subject: 'mickey', target: 'taleel', dist: 1.24, fov: 35, transition: 0.45 }
                });
              }
            }
          },
          {
            id: 'protect_iris',
            label: "Keep Iris's name clear of this table. Just pay out ($450).",
            tag: 'Protect Iris · Iris Warmth ++ · +$450',
            relationship: {
              iris: { trust: 9, warmth: 12, tension: -6 },
              mickey: { trust: 4, tension: 4 }
            },
            setFlags: { protected_iris_with_mickey: true },
            triggerEvent: { name: 'adjustCash', payload: { amount: 450, label: 'Cotton Club VIP Drop (Mickey)' } },
            memoryNotice: 'Iris will remember how you stood up for her.',
            beats: [
              say('Taleel', "My name stays on the ledger, not Iris's. Pay the $450 and we're square.", {
                speakerId: 'taleel',
                expression: 'serious',
                gesture: 'point',
                shot: { type: 'closeup', subject: 'taleel', target: 'mickey', dist: 1.26, fov: 36, transition: 0.45 }
              }),
              say('Mickey', "Fair enough. Loyalty's rare out here. You're locked in with us, Taleel.", {
                speakerId: 'mickey',
                gesture: 'nod',
                shot: { type: 'reaction', subject: 'mickey', target: 'taleel', dist: 1.26, fov: 36, transition: 0.45 }
              })
            ]
          }
        ],
        {
          decisionId: 'mickey_vip',
          timer: 11,
          defaultChoiceId: 'pro_cut',
          prompt: { speaker: 'Mickey', text: "Time's money in VIP. What do you say, Taleel?" },
          shot: { type: 'ots', subject: 'taleel', target: 'mickey', shoulder: 'right', backDist: 1.22, fov: 39, transition: 0.55 }
        }
      ),
      { type: 'event', name: 'advanceStreetMission', payload: 'complete' },
      {
        type: 'event',
        name: 'showToast',
        payload: { text: 'Cotton Club VIP drop cleared! You & Iris are locked in.', kind: 'cash' }
      }
    ]
  });
}

export function registerDefaultCinematicScenes(director) {
  if (!director) return [];
  return director.registerScenes([
    buildCurbsideCheckInScene(),
    buildZackCoffeeScene(),
    buildMickeyVipScene()
  ]);
}
