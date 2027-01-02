/* ==========================================================================
   CORELITE 3D DRIVE — 3D SMARTPHONE MESH, INTERACTIVE CANVAS OS & CONTROLLER UI
   Provides:
   - Procedural multi-part 3D smartphone mesh (beveled titanium chassis, rear
     triple-lens camera bump, side buttons, and high-DPI 540x1140 emissive screen)
   - Interactive Phone OS rendered to THREE.CanvasTexture (SRGBColorSpace)
   - Apps: Home, Bank (live cash + transactions), Messages (threads + replies),
     Contacts (Call + Text), Settings (6 custom wallpapers + display/haptics),
     and Car Radio Remote
   - Unified input: 3D Raycaster UV (mouse/touch) AND PS5 DualSense / Keyboard
   ========================================================================== */

import { RADIO_STATIONS } from './DriveRadioSynth.js?v=2';

const PHONE_STORAGE_KEY = 'vespera_drive_phone_v1';
const CANVAS_W = 540;
const CANVAS_H = 1140;

export const PHONE_WALLPAPERS = [
  {
    id: 'midnight_neon',
    name: 'Midnight Neon',
    bgTop: '#080b1f',
    bgMid: '#1c103b',
    bgBot: '#091a2e',
    orbA: '#ff2ea6',
    orbB: '#3ee8ff',
    accent: '#4be8ff',
    style: 'orbs'
  },
  {
    id: 'synth_sunset',
    name: 'Synthwave Sun',
    bgTop: '#160726',
    bgMid: '#5a1348',
    bgBot: '#0d091e',
    orbA: '#ff9a2e',
    orbB: '#ff2e93',
    accent: '#ff8a4c',
    style: 'sungrid'
  },
  {
    id: 'cyber_grid',
    name: 'Cyber Grid',
    bgTop: '#03121a',
    bgMid: '#072233',
    bgBot: '#020810',
    orbA: '#00f5d4',
    orbB: '#2b7fff',
    accent: '#39ffdb',
    style: 'grid'
  },
  {
    id: 'emerald_abyss',
    name: 'Emerald Pulse',
    bgTop: '#041612',
    bgMid: '#0a2f26',
    bgBot: '#050c12',
    orbA: '#38ffa8',
    orbB: '#1289a7',
    accent: '#5effb2',
    style: 'waves'
  },
  {
    id: 'crimson_carbon',
    name: 'Crimson Carbon',
    bgTop: '#17050c',
    bgMid: '#2e0b19',
    bgBot: '#0b080e',
    orbA: '#ff3b6b',
    orbB: '#ff944d',
    accent: '#ff5277',
    style: 'carbon'
  },
  {
    id: 'obsidian_minimal',
    name: 'Obsidian Silk',
    bgTop: '#0b0d14',
    bgMid: '#181c28',
    bgBot: '#07090d',
    orbA: '#8ea4ff',
    orbB: '#4f5d75',
    accent: '#9bb1ff',
    style: 'minimal'
  }
];

const DEFAULT_CONTACTS = [
  {
    id: 'iris',
    name: 'Iris',
    role: 'Room 114 · Partner',
    phone: '(305) 555-0148',
    color: '#ff49c1',
    initials: 'IR',
    status: 'Available tonight'
  },
  {
    id: 'marcus',
    name: 'Marcus @ Customs',
    role: 'CoreLite Customs Lead Tech',
    phone: '(305) 555-0192',
    color: '#4be8ff',
    initials: 'MC',
    status: 'Bay open 24/7'
  },
  {
    id: 'taleel',
    name: 'Taleel',
    role: 'Boulevard Crew',
    phone: '(305) 555-0117',
    color: '#5effb2',
    initials: 'TL',
    status: 'Cruising Downtown'
  },
  {
    id: 'fuels',
    name: '24H Fuels Dispatch',
    role: 'Fuel & Mini-Mart',
    phone: '(305) 555-0164',
    color: '#ffba66',
    initials: '24',
    status: 'Open all night'
  },
  {
    id: 'motel',
    name: 'Moonlight Motel',
    role: 'Front Desk · Lot B',
    phone: '(305) 555-0109',
    color: '#a38bff',
    initials: 'MM',
    status: 'Check-in active'
  },
  {
    id: 'zack',
    name: 'Zack',
    role: 'Midnight Roast · Connect',
    phone: '(305) 555-0183',
    color: '#ffb347',
    initials: 'ZK',
    status: 'Waiting at Midnight Roast'
  },
  {
    id: 'mickey',
    name: 'Mickey',
    role: 'Cotton Club · VIP Promoter',
    phone: '(305) 555-0199',
    color: '#ff3ea5',
    initials: 'MK',
    status: 'VIP Booth · Cotton Club'
  }
];

function createInitialThreads() {
  return {
    iris: {
      contactId: 'iris',
      unread: true,
      messages: [
        { from: 'them', text: 'Traffic cleared on Midnight Blvd. Grab food or swing by Room 114 when you are ready.', time: '11:18 PM' },
        { from: 'me', text: 'Just took the BMW out for a spin. Sounds insane with the subs.', time: '11:24 PM' },
        { from: 'them', text: 'Text me when you pull into the motel lot!', time: '11:26 PM' }
      ],
      replies: [
        { label: 'On my way back soon', reply: 'Bet, parking lot lights are on. Drive safe.' },
        { label: 'Stopping at Noodle Bar', reply: 'Grab me an extra spicy bowl if you stop!' },
        { label: 'Check out the car audio', reply: 'Wait till I hear the 808s from the balcony haha.' }
      ]
    },
    marcus: {
      contactId: 'marcus',
      unread: true,
      messages: [
        { from: 'them', text: 'Got fresh twin-turbo & anti-lag exhaust maps loaded at CoreLite Customs, 1 block north on Cross St.', time: '10:52 PM' }
      ],
      replies: [
        { label: 'Rolling to the bay now', reply: 'Pull straight up to the bay door, sensor opens automatically.' },
        { label: 'Need new rims & wrap', reply: 'We have full matte, chrome, and neon underglow kits ready.' }
      ]
    },
    taleel: {
      contactId: 'taleel',
      unread: false,
      messages: [
        { from: 'them', text: 'Yo tune into 94.7 MIAMI 808 and crank the bass boost.', time: '10:30 PM' }
      ],
      replies: [
        { label: 'Already bumping 94.7', reply: 'That sub hits stupid hard inside the cabin!' },
        { label: 'Meet near the pier', reply: 'Heading down past the Ferris wheel shortly.' }
      ]
    },
    fuels: {
      contactId: 'fuels',
      unread: false,
      messages: [
        { from: 'them', text: '93 Octane at $4.20/gal tonight. Step out or pull beside any pump and hold F.', time: '9:45 PM' }
      ],
      replies: [
        { label: 'Thanks, tank is good', reply: 'Drive safe. Snacks inside 24/7.' }
      ]
    },
    zack: {
      contactId: 'zack',
      unread: true,
      messages: [
        { from: 'them', text: 'Yo Taleel, hit me back when you are free. Need a favor across Grand Ocean Blvd.', time: '11:32 PM' }
      ],
      replies: [
        {
          label: 'What is good Zack? Where we linking?',
          reply: 'Meet me inside Midnight Roast Coffee Shop across the street. Grab my "coffee" off the counter & bring it to me.',
          missionTrigger: 'zack_coffee'
        },
        {
          label: 'Heading out now, see you at the spot.',
          reply: 'Bet. I am posted inside Midnight Roast Coffee Shop. Grab my "coffee" at the counter first!',
          missionTrigger: 'zack_coffee'
        }
      ]
    },
    mickey: {
      contactId: 'mickey',
      unread: true,
      locked: true,
      messages: [
        { from: 'them', text: 'Zack told me you came through clutch with that coffee. Text me when you ready to pull up.', time: '11:45 PM' }
      ],
      replies: [
        {
          label: 'On my way Mickey, where are you posted?',
          reply: 'Pull up to Cotton Club Night Club on Westside Ave. Come inside to VIP booth — I got work & cash waiting.',
          missionTrigger: 'mickey_club'
        },
        {
          label: 'Got Zack’s number, linking tonight.',
          reply: 'Cotton Club Night Club, Westside Ave. Walk past the velvet ropes straight to my booth.',
          missionTrigger: 'mickey_club'
        }
      ]
    }
  };
}

function createInitialOnlineThreads(ownerName = 'Anthony') {
  return {
    hope_shelter: {
      contactId: 'hope_shelter',
      unread: true,
      messages: [
        { from: 'them', text: `Welcome to City Hope Shelter, ${ownerName}. Free hot soup & coffee are at the NW counter, bunks are open, and your personal locker is by the mirror.`, time: '11:05 PM' },
        { from: 'them', text: 'Grab your parked car outside on Main St whenever you are ready to hit the city.', time: '11:06 PM' }
      ],
      replies: [
        { label: 'Grabbing a meal & heading out', reply: 'Kitchen stays open all night. Stay safe out there!' },
        { label: 'Thanks for the bunk', reply: 'Your locker stays reserved for you anytime you swing back.' }
      ]
    },
    courier: {
      contactId: 'courier',
      unread: true,
      messages: [
        { from: 'them', text: `Hey ${ownerName}, night courier routes are paying instant cash across Downtown & Biscayne. Open Bank in your phone for Freelance Payouts.`, time: '11:14 PM' }
      ],
      replies: [
        { label: 'On the grind tonight', reply: 'Tap Courier Bonus in Bank every 45s or run deliveries for steady cash.' },
        { label: 'Where is the hotspot?', reply: 'Main St & Cross St have heavy late-night traffic right outside the shelter.' }
      ]
    },
    marcus: {
      contactId: 'marcus',
      unread: false,
      messages: [
        { from: 'them', text: 'CoreLite Customs is 1 block north on Cross St. Swing by if you need a tow, wrap, or engine tune on your starter ride.', time: '10:40 PM' }
      ],
      replies: [
        { label: 'Rolling to the bay soon', reply: 'Pull straight up to the bay door, sensor opens automatically.' },
        { label: 'Need rims & paint later', reply: 'We got fresh satin, chrome, and underglow kits stocked.' }
      ]
    },
    booth: {
      contactId: 'booth',
      unread: false,
      messages: [
        { from: 'them', text: 'Spot an illuminated Telephone Booth on the sidewalk? Walk up and press [E] to jump over to Taleel & Iris Story Mode anytime.', time: '10:15 PM' }
      ],
      replies: [
        { label: 'Staying Online for now', reply: 'Clean copy — booths stay online 24/7 on every major block.' }
      ]
    }
  };
}

const ONLINE_CONTACTS = [
  {
    id: 'hope_shelter',
    name: 'City Hope Shelter',
    role: 'Shelter Desk & Kitchen · 24/7',
    phone: '(305) 555-0131',
    color: '#52ecff',
    initials: 'CH',
    status: 'Hot soup & bunks open'
  },
  {
    id: 'courier',
    name: 'Metro Dispatch',
    role: 'Online Freelance Gigs',
    phone: '(305) 555-0175',
    color: '#5effb2',
    initials: 'MD',
    status: 'Night shifts active'
  },
  {
    id: 'marcus',
    name: 'Marcus @ Customs',
    role: 'CoreLite Customs Lead Tech',
    phone: '(305) 555-0192',
    color: '#4be8ff',
    initials: 'MC',
    status: 'Bay open 24/7'
  },
  {
    id: 'fuels',
    name: '24H Fuels Dispatch',
    role: 'Fuel & Mini-Mart',
    phone: '(305) 555-0164',
    color: '#ffba66',
    initials: '24',
    status: 'Open all night'
  },
  {
    id: 'booth',
    name: 'City Payphone Net',
    role: 'Story <-> Online Switch',
    phone: '(305) 555-0100',
    color: '#ff58d6',
    initials: 'PB',
    status: '5 Street Booths Live'
  }
];

export class DrivePhoneSystem {
  constructor(THREE, callbacks = {}) {
    this.THREE = THREE;
    this.getCash = callbacks.getCash || (() => 3500);
    this.addCash = callbacks.addCash || (() => {});
    this.getWalletState = callbacks.getWalletState || null;
    this.getPlayerIdentity = callbacks.getPlayerIdentity || (() => ({
      isOnline: false,
      characterId: 'taleel',
      name: 'Taleel',
      subtitle: 'Story Mode'
    }));
    this.onSetWalletMode = callbacks.onSetWalletMode || (() => {});
    this.onDepositJointSavings = callbacks.onDepositJointSavings || (() => ({ ok: false }));
    this.getRadioState = callbacks.getRadioState || (() => null);
    this.onRadioCommand = callbacks.onRadioCommand || (() => {});
    this.getMultiplayerState = callbacks.getMultiplayerState || (() => null);
    this.onMultiplayerCommand = callbacks.onMultiplayerCommand || (() => {});
    this.getMapData = callbacks.getMapData || (() => null);
    this.onSetPlayerWaypoint = callbacks.onSetPlayerWaypoint || (() => {});
    this.onClearPlayerWaypoint = callbacks.onClearPlayerWaypoint || (() => {});
    this.getRideShareState = callbacks.getRideShareState || (() => ({ state: 'idle' }));
    this.onRequestRideShare = callbacks.onRequestRideShare || (() => ({ ok: false, message: 'Unavailable' }));
    this.onCancelRideShare = callbacks.onCancelRideShare || (() => {});
    this.getBusState = callbacks.getBusState || (() => null);
    this.onHailMetroBus = callbacks.onHailMetroBus || (() => ({ ok: false, message: 'Unavailable' }));
    this.getMechanicDeliveryInfo = callbacks.getMechanicDeliveryInfo || (() => ({ fee: 75, canAfford: true, distMeters: 0, blockedReason: '' }));
    this.onRequestMechanicDelivery = callbacks.onRequestMechanicDelivery || (() => ({ ok: false, message: 'Mechanic unavailable' }));
    this.onMissionMessageSent = callbacks.onMissionMessageSent || (() => {});
    this.onClosePhone = callbacks.onClosePhone || (() => {});
    this.onFeedback = callbacks.onFeedback || (() => {});
    this.getAudioContext = callbacks.getAudioContext || (() => null);

    this.state = this._loadState();
    this.screen = 'home'; // 'home' | 'bank' | 'maps' | 'rideshare' | 'messages' | 'thread' | 'contacts' | 'contact_detail' | 'call' | 'settings' | 'radio' | 'crew'
    this.rideNotice = '';
    this.rideNoticeOk = true;
    this.rideNoticeUntil = 0;
    this.mechanicNotice = '';
    this.mechanicNoticeOk = true;
    this.mechanicNoticeUntil = 0;
    const initOnline = Boolean(this.getPlayerIdentity()?.isOnline);
    this.activeThreadId = initOnline ? 'hope_shelter' : 'iris';
    this.activeContactId = initOnline ? 'hope_shelter' : 'iris';
    this.scrollY = 0;
    this.maxScrollY = 0;
    this.focusedId = null;
    this.hoverId = null;
    this.inputMode = 'controller'; // 'controller' | 'pointer'
    this.hitboxes = [];
    this.pendingTimers = [];
    this.lastRenderMs = 0;
    this.dirty = true;
    this.disposed = false;
    this.callStartedAt = 0;
    this.bankNotice = '';
    this.bankNoticeOk = true;
    this.bankNoticeUntil = 0;

    // 2D offscreen canvas + THREE texture
    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    this.ctx = this.canvas.getContext('2d');

    this.screenTexture = new THREE.CanvasTexture(this.canvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    this.screenTexture.anisotropy = 8;
    this.screenTexture.minFilter = THREE.LinearFilter;
    this.screenTexture.magFilter = THREE.LinearFilter;

    this.phoneGroup = null;
    this.screenMesh = null;
    this.screenMat = null;

    this._vCenter = new THREE.Vector3();
    this._vRight = new THREE.Vector3();
    this._vUp = new THREE.Vector3();
    this._vNormal = new THREE.Vector3();

    this._build3DPhone();
    this.render(true);
  }

  _loadState() {
    const defaults = createInitialThreads();
    const onlineDefaults = createInitialOnlineThreads(this.getPlayerIdentity?.()?.name || 'Anthony');
    try {
      const raw = localStorage.getItem(PHONE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const threads = parsed.threads && typeof parsed.threads === 'object' ? parsed.threads : {};
        if (!threads.zack) threads.zack = defaults.zack;
        if (!threads.mickey) threads.mickey = defaults.mickey;
        const onlineThreads = parsed.onlineThreads && typeof parsed.onlineThreads === 'object'
          ? parsed.onlineThreads
          : {};
        if (!onlineThreads.hope_shelter) onlineThreads.hope_shelter = onlineDefaults.hope_shelter;
        if (!onlineThreads.courier) onlineThreads.courier = onlineDefaults.courier;
        if (!onlineThreads.marcus) onlineThreads.marcus = onlineDefaults.marcus;
        if (!onlineThreads.booth) onlineThreads.booth = onlineDefaults.booth;
        return {
          wallpaperId: PHONE_WALLPAPERS.some((w) => w.id === parsed.wallpaperId)
            ? parsed.wallpaperId
            : PHONE_WALLPAPERS[0].id,
          brightness: Number.isFinite(Number(parsed.brightness)) ? Number(parsed.brightness) : 1.0,
          haptics: parsed.haptics !== undefined ? Boolean(parsed.haptics) : true,
          transactions: Array.isArray(parsed.transactions) && parsed.transactions.length > 0
            ? parsed.transactions.slice(0, 20)
            : [
                { id: 't0', label: 'Night Shift Deposit', amount: 450.0, time: '9:10 PM' },
                { id: 't1', label: 'CoreLite 93 Octane', amount: -28.4, time: '10:15 PM' },
                { id: 't2', label: 'Moonlight Ramen', amount: -16.5, time: '10:42 PM' }
              ],
          threads,
          onlineThreads,
          mickeyUnlocked: Boolean(parsed.mickeyUnlocked),
          lastBonusAt: Number(parsed.lastBonusAt) || 0
        };
      }
    } catch (_err) {}
    return {
      wallpaperId: PHONE_WALLPAPERS[0].id,
      brightness: 1.0,
      haptics: true,
      transactions: [
        { id: 't0', label: 'Night Shift Deposit', amount: 450.0, time: '9:10 PM' },
        { id: 't1', label: 'CoreLite 93 Octane', amount: -28.4, time: '10:15 PM' },
        { id: 't2', label: 'Moonlight Ramen', amount: -16.5, time: '10:42 PM' }
      ],
      threads: defaults,
      onlineThreads: onlineDefaults,
      mickeyUnlocked: false,
      lastBonusAt: 0
    };
  }

  unlockMickeyContact() {
    this.state.mickeyUnlocked = true;
    if (this.state.threads?.mickey) {
      this.state.threads.mickey.locked = false;
      this.state.threads.mickey.unread = true;
    }
    this._saveState();
    this._playUiTone('notify');
    this.dirty = true;
    this.render(true);
  }

  _saveState() {
    try {
      localStorage.setItem(PHONE_STORAGE_KEY, JSON.stringify(this.state));
    } catch (_err) {}
  }

  _build3DPhone() {
    const THREE = this.THREE;
    const root = new THREE.Group();
    root.name = 'CoreLiteSmartphone3D';
    root.visible = false;

    const w = 0.074;
    const h = 0.154;
    const r = 0.011;
    const depth = 0.0082;

    // Rounded chassis shape
    const shape = new THREE.Shape();
    const hw = w * 0.5;
    const hh = h * 0.5;
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    const chassisGeo = new THREE.ExtrudeGeometry(shape, {
      depth: depth - 0.0016,
      bevelEnabled: true,
      bevelThickness: 0.0008,
      bevelSize: 0.0008,
      bevelSegments: 3,
      curveSegments: 10
    });
    chassisGeo.center();

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x242936,
      metalness: 0.88,
      roughness: 0.24
    });
    const chassisMesh = new THREE.Mesh(chassisGeo, frameMat);
    root.add(chassisMesh);

    // Front glass bezel inset
    const bezelShape = new THREE.Shape();
    const bw = 0.0705;
    const bh = 0.1505;
    const br = 0.0095;
    bezelShape.moveTo(-bw * 0.5 + br, -bh * 0.5);
    bezelShape.lineTo(bw * 0.5 - br, -bh * 0.5);
    bezelShape.quadraticCurveTo(bw * 0.5, -bh * 0.5, bw * 0.5, -bh * 0.5 + br);
    bezelShape.lineTo(bw * 0.5, bh * 0.5 - br);
    bezelShape.quadraticCurveTo(bw * 0.5, bh * 0.5, bw * 0.5 - br, bh * 0.5);
    bezelShape.lineTo(-bw * 0.5 + br, bh * 0.5);
    bezelShape.quadraticCurveTo(-bw * 0.5, bh * 0.5, -bw * 0.5, bh * 0.5 - br);
    bezelShape.lineTo(-bw * 0.5, -bh * 0.5 + br);
    bezelShape.quadraticCurveTo(-bw * 0.5, -bh * 0.5, -bw * 0.5 + br, -bh * 0.5);

    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x06070c,
      metalness: 0.2,
      roughness: 0.08
    });
    const bezelMesh = new THREE.Mesh(new THREE.ShapeGeometry(bezelShape, 8), bezelMat);
    bezelMesh.position.z = depth * 0.5 + 0.00015;
    root.add(bezelMesh);

    // Interactive emissive screen surface (+Z front face)
    const screenMat = new THREE.MeshStandardMaterial({
      map: this.screenTexture,
      emissiveMap: this.screenTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: this.state.brightness,
      roughness: 0.14,
      metalness: 0.04
    });
    this.screenMat = screenMat;

    const screenGeo = new THREE.PlaneGeometry(0.0665, 0.1435);
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.z = depth * 0.5 + 0.00045;
    screenMesh.userData.isPhoneScreen = true;
    root.add(screenMesh);
    this.screenMesh = screenMesh;

    // Rear frosted glass + camera island
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x131722,
      metalness: 0.45,
      roughness: 0.32
    });
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.146), backMat);
    backGlass.rotation.y = Math.PI;
    backGlass.position.z = -depth * 0.5 - 0.00015;
    root.add(backGlass);

    const camBump = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.030, 0.0024),
      new THREE.MeshStandardMaterial({ color: 0x1a1e2b, metalness: 0.72, roughness: 0.22 })
    );
    camBump.position.set(0.017, 0.052, -depth * 0.5 - 0.0012);
    root.add(camBump);

    const lensMat = new THREE.MeshStandardMaterial({ color: 0x060a14, metalness: 0.9, roughness: 0.08 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x7b869e, metalness: 0.95, roughness: 0.18 });
    [
      [0.011, 0.058],
      [0.011, 0.045],
      [0.023, 0.0515]
    ].forEach(([lx, ly]) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.0014, 16), ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(lx, ly, -depth * 0.5 - 0.0025);
      root.add(ring);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.0016, 16), lensMat);
      lens.rotation.x = Math.PI * 0.5;
      lens.position.set(lx, ly, -depth * 0.5 - 0.0026);
      root.add(lens);
    });

    // Metallic side buttons
    const powerBtn = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.016, 0.0024), frameMat);
    powerBtn.position.set(hw + 0.0005, 0.018, 0);
    root.add(powerBtn);

    const volUpBtn = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.011, 0.0022), frameMat);
    volUpBtn.position.set(-hw - 0.0005, 0.028, 0);
    root.add(volUpBtn);

    const volDnBtn = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.011, 0.0022), frameMat);
    volDnBtn.position.set(-hw - 0.0005, 0.012, 0);
    root.add(volDnBtn);

    this.phoneGroup = root;
  }

  _getOwnerIdentity() {
    const raw = typeof this.getPlayerIdentity === 'function' ? this.getPlayerIdentity() : null;
    const isOnline = raw?.isOnline !== undefined ? Boolean(raw.isOnline) : !this._resolveWalletSnapshot().storyInstance;
    return {
      isOnline,
      characterId: String(raw?.characterId || (isOnline ? 'anthony' : 'taleel')),
      name: String(raw?.name || (isOnline ? 'Anthony' : 'Taleel')).trim() || (isOnline ? 'Anthony' : 'Taleel'),
      subtitle: String(raw?.subtitle || (isOnline ? 'City Hope Shelter' : 'Room 114 · Story')).trim()
    };
  }

  _getActiveContacts() {
    const id = this._getOwnerIdentity();
    if (id.isOnline) {
      return ONLINE_CONTACTS;
    }
    return DEFAULT_CONTACTS.filter((c) => c.id !== 'mickey' || this.state.mickeyUnlocked);
  }

  _getActiveThreads() {
    const id = this._getOwnerIdentity();
    if (id.isOnline) {
      if (!this.state.onlineThreads || typeof this.state.onlineThreads !== 'object') {
        this.state.onlineThreads = createInitialOnlineThreads(id.name);
      }
      return this.state.onlineThreads;
    }
    return this.state.threads || {};
  }

  getUnreadCount() {
    const id = this._getOwnerIdentity();
    const threads = this._getActiveThreads();
    return Object.values(threads).filter((t) => {
      if (!t?.unread) return false;
      if (!id.isOnline && t.contactId === 'mickey' && !this.state.mickeyUnlocked) return false;
      return true;
    }).length;
  }

  getWallpaper() {
    return PHONE_WALLPAPERS.find((w) => w.id === this.state.wallpaperId) || PHONE_WALLPAPERS[0];
  }

  _resolveWalletSnapshot() {
    if (typeof this.getWalletState === 'function') {
      const snap = this.getWalletState();
      if (snap && typeof snap === 'object') {
        return {
          activeMode: snap.activeMode === 'online' ? 'online' : 'story',
          onlineBalance: Math.max(0, Number(snap.onlineBalance) || 0),
          storyBalance: Math.max(0, Number(snap.storyBalance) || 0),
          jointSavings: Math.max(0, Number(snap.jointSavings) || 0),
          jointGoal: Math.max(10000, Number(snap.jointGoal) || 10000),
          jointContributedOnline: Math.max(0, Number(snap.jointContributedOnline) || 0),
          jointContributedStory: Math.max(0, Number(snap.jointContributedStory) || 0),
          transactions: Array.isArray(snap.transactions) ? snap.transactions : this.state.transactions,
          storyLocked: Boolean(snap.storyLocked),
          storyInstance: snap.storyInstance !== undefined ? Boolean(snap.storyInstance) : Boolean(snap.storyLocked),
          isSignedIn: Boolean(snap.isSignedIn),
          cloudSynced: Boolean(snap.cloudSynced)
        };
      }
    }
    const fallbackCash = Math.max(0, Number(this.getCash()) || 0);
    return {
      activeMode: 'story',
      onlineBalance: 3500,
      storyBalance: fallbackCash,
      jointSavings: 0,
      jointGoal: 10000,
      jointContributedOnline: 0,
      jointContributedStory: 0,
      transactions: this.state.transactions || [],
      storyLocked: true,
      storyInstance: true,
      isSignedIn: false,
      cloudSynced: false
    };
  }

  _formatUsd(val) {
    const n = Math.max(0, Number(val) || 0);
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  recordTransaction(label, amount, account = null) {
    if (!Number.isFinite(Number(amount)) || Math.abs(amount) < 0.01) return;
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const w = this._resolveWalletSnapshot();
    const acct = account === 'online' || account === 'story' || account === 'joint'
      ? account
      : w.activeMode;
    this.state.transactions.unshift({
      id: `tx_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      label: String(label || 'Card Purchase').slice(0, 48),
      amount: Math.round(Number(amount) * 100) / 100,
      account: acct,
      time
    });
    if (this.state.transactions.length > 24) {
      this.state.transactions.length = 24;
    }
    this._saveState();
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
  }

  onOpen() {
    this.dirty = true;
    this.inputMode = 'controller';
    if (!this.focusedId) {
      this.focusedId = this.screen === 'home' ? 'app_bank' : null;
    }
    this.render(true);
  }

  getScreenTransform(outCenter, outNormal, outUp) {
    if (!this.screenMesh) return false;
    this.screenMesh.updateMatrixWorld(true);
    outCenter.set(0, 0, 0).applyMatrix4(this.screenMesh.matrixWorld);
    outNormal.setFromMatrixColumn(this.screenMesh.matrixWorld, 2).normalize();
    outUp.setFromMatrixColumn(this.screenMesh.matrixWorld, 1).normalize();
    return true;
  }

  _playUiTone(type = 'tap') {
    const ctx = typeof this.getAudioContext === 'function' ? this.getAudioContext() : null;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      if (type === 'back') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.05);
        g.gain.setValueAtTime(0.05, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      } else if (type === 'ring') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.setValueAtTime(880, now + 0.11);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      } else if (type === 'notify') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(1040, now + 0.06);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(780, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);
        g.gain.setValueAtTime(0.045, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      }
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch (_err) {}
  }

  _feedback(kind = 'tap') {
    if (this.state.haptics) {
      this.onFeedback(kind);
    }
    this._playUiTone(kind);
  }

  navigateTo(screen, opts = {}) {
    this.screen = screen;
    this.scrollY = 0;
    if (opts.threadId) this.activeThreadId = opts.threadId;
    if (opts.contactId) this.activeContactId = opts.contactId;
    if (screen === 'call') {
      this.callStartedAt = performance.now();
      this._feedback('ring');
    }
    this.focusedId = null;
    this.dirty = true;
    this.render(true);
    // Focus first item cleanly on new screen
    if (this.hitboxes.length > 0) {
      const firstPref = this.hitboxes.find((h) => h.id !== 'nav_back' && h.id !== 'nav_home') || this.hitboxes[0];
      this.focusedId = firstPref.id;
      this.render(true);
    }
  }

  handleNav(dx, dy) {
    this.inputMode = 'controller';
    if (!this.hitboxes.length) {
      this.render(true);
    }
    if (!this.hitboxes.length) return;

    let current = this.hitboxes.find((h) => h.id === this.focusedId);
    if (!current) {
      current = this.hitboxes[0];
      this.focusedId = current.id;
      this._ensureHitboxVisible(current);
      this.render(true);
      return;
    }

    const cx = current.x + current.w * 0.5;
    const cy = current.y + current.h * 0.5;
    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < this.hitboxes.length; i += 1) {
      const cand = this.hitboxes[i];
      if (cand.id === current.id) continue;
      const nx = cand.x + cand.w * 0.5;
      const ny = cand.y + cand.h * 0.5;
      const vx = nx - cx;
      const vy = ny - cy;

      if (dy !== 0) {
        if (dy > 0 && vy <= 12) continue;
        if (dy < 0 && vy >= -12) continue;
        const score = Math.abs(vy) + Math.abs(vx) * 2.1;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      } else if (dx !== 0) {
        if (dx > 0 && vx <= 12) continue;
        if (dx < 0 && vx >= -12) continue;
        const score = Math.abs(vx) + Math.abs(vy) * 2.4;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
    }

    // Fallback wrap along vertical list order if no direct directional hit
    if (!best && dy !== 0) {
      const curIdx = this.hitboxes.indexOf(current);
      const nextIdx = (curIdx + (dy > 0 ? 1 : -1) + this.hitboxes.length) % this.hitboxes.length;
      best = this.hitboxes[nextIdx];
    }

    if (best) {
      this.focusedId = best.id;
      this._ensureHitboxVisible(best);
      this._feedback('nav');
      this.render(true);
    } else if (dy !== 0 && this.maxScrollY > 0) {
      this.handleScroll(dy * 95);
    }
  }

  _ensureHitboxVisible(hb) {
    if (!hb || hb.fixed) return;
    const viewTop = 164;
    const viewBot = CANVAS_H - 125;
    if (hb.y < viewTop) {
      this.scrollY = Math.max(0, this.scrollY - (viewTop - hb.y + 18));
    } else if (hb.y + hb.h > viewBot) {
      this.scrollY = Math.min(this.maxScrollY, this.scrollY + (hb.y + hb.h - viewBot + 18));
    }
  }

  handleActivate() {
    this.inputMode = 'controller';
    const target = this.hitboxes.find((h) => h.id === this.focusedId) || this.hitboxes[0];
    if (target && typeof target.onActivate === 'function') {
      this._feedback('tap');
      target.onActivate();
      this.render(true);
      return true;
    }
    return false;
  }

  handleBack() {
    this._feedback('back');
    if (this.screen === 'home') {
      this.onClosePhone();
      return;
    }
    if (this.screen === 'thread') {
      this.navigateTo('messages');
    } else if (this.screen === 'contact_detail') {
      this.navigateTo('contacts');
    } else if (this.screen === 'call') {
      this.navigateTo('contact_detail', { contactId: this.activeContactId });
    } else {
      this.navigateTo('home');
    }
  }

  handleHome() {
    this._feedback('tap');
    if (this.screen === 'home') {
      this.onClosePhone();
    } else {
      this.navigateTo('home');
    }
  }

  handleScroll(deltaY) {
    if (this.maxScrollY <= 0) return;
    const next = Math.max(0, Math.min(this.maxScrollY, this.scrollY + deltaY));
    if (Math.abs(next - this.scrollY) > 0.5) {
      this.scrollY = next;
      this.render(true);
    }
  }

  handlePointerUV(u, v, type = 'move') {
    const px = u * CANVAS_W;
    const py = (1 - v) * CANVAS_H;
    this.inputMode = 'pointer';

    let hit = null;
    for (let i = this.hitboxes.length - 1; i >= 0; i -= 1) {
      const h = this.hitboxes[i];
      if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
        hit = h;
        break;
      }
    }

    if (type === 'move') {
      const nextHover = hit ? hit.id : null;
      if (nextHover !== this.hoverId) {
        this.hoverId = nextHover;
        if (nextHover) this.focusedId = nextHover;
        this.render(true);
      }
      return Boolean(hit);
    }

    if (type === 'down') {
      if (hit && typeof hit.onActivate === 'function') {
        this.focusedId = hit.id;
        this.hoverId = hit.id;
        this._feedback('tap');
        hit.onActivate(px, py);
        this.render(true);
        return true;
      }
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // CANVAS OS RENDERING
  // --------------------------------------------------------------------------
  update(nowMs) {
    if (this.disposed) return;
    const refreshInterval = (this.screen === 'maps' || this.screen === 'rideshare') ? 320 : 900;
    if (
      this.screen === 'call' ||
      this.screen === 'radio' ||
      this.screen === 'crew' ||
      this.screen === 'rideshare' ||
      this.dirty ||
      nowMs - this.lastRenderMs > refreshInterval
    ) {
      this.render(false, nowMs);
    }
  }

  render(force = false, nowMs = performance.now()) {
    if (this.disposed || !this.ctx) return;
    if (!force && !this.dirty && nowMs - this.lastRenderMs < 140) return;

    this.lastRenderMs = nowMs;
    this.dirty = false;
    this.hitboxes = [];
    this.maxScrollY = 0;

    const ctx = this.ctx;
    const wp = this.getWallpaper();

    ctx.save();
    this._drawWallpaper(ctx, wp, nowMs);

    // Subtle frosted overlay for readability inside apps
    if (this.screen !== 'home') {
      ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    if (this.screen === 'home') {
      this._renderHome(ctx, wp, nowMs);
    } else if (this.screen === 'bank') {
      this._renderBank(ctx, wp);
    } else if (this.screen === 'maps') {
      this._renderMapsApp(ctx, wp);
    } else if (this.screen === 'rideshare') {
      this._renderRideShareApp(ctx, wp);
    } else if (this.screen === 'messages') {
      this._renderMessages(ctx, wp);
    } else if (this.screen === 'thread') {
      this._renderThread(ctx, wp);
    } else if (this.screen === 'contacts') {
      this._renderContacts(ctx, wp);
    } else if (this.screen === 'contact_detail') {
      this._renderContactDetail(ctx, wp);
    } else if (this.screen === 'call') {
      this._renderCall(ctx, wp, nowMs);
    } else if (this.screen === 'settings') {
      this._renderSettings(ctx, wp);
    } else if (this.screen === 'radio') {
      this._renderRadioApp(ctx, wp);
    } else if (this.screen === 'crew') {
      this._renderCrewApp(ctx, wp);
    }

    this._drawStatusBar(ctx, nowMs);
    this._drawBottomNavBar(ctx, wp);
    ctx.restore();

    if (this.screenMat) {
      this.screenMat.emissiveIntensity = this.state.brightness;
    }
    this.screenTexture.needsUpdate = true;
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  _registerHitbox(id, x, y, w, h, onActivate, fixed = false) {
    this.hitboxes.push({ id, x, y, w, h, onActivate, fixed });
  }

  _drawFocusOutline(ctx, id, x, y, w, h, r = 20, accent = '#4be8ff') {
    if (this.focusedId !== id && this.hoverId !== id) return;
    ctx.save();
    this._roundRect(ctx, x - 3, y - 3, w + 6, h + 6, r + 3);
    ctx.strokeStyle = this.focusedId === id ? '#ffffff' : accent;
    ctx.lineWidth = this.focusedId === id ? 4.5 : 3;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();
  }

  _drawWallpaper(ctx, wp, nowMs = 0) {
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    grad.addColorStop(0, wp.bgTop);
    grad.addColorStop(0.5, wp.bgMid);
    grad.addColorStop(1, wp.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (wp.style === 'sungrid') {
      const sunGrad = ctx.createLinearGradient(0, 190, 0, 510);
      sunGrad.addColorStop(0, wp.orbA);
      sunGrad.addColorStop(1, wp.orbB);
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(CANVAS_W * 0.5, 340, 145, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = wp.bgMid;
      for (let s = 0; s < 6; s += 1) {
        ctx.fillRect(120, 355 + s * 22, 300, 5 + s * 2.2);
      }
      ctx.strokeStyle = 'rgba(255, 86, 196, 0.35)';
      ctx.lineWidth = 2;
      for (let gy = 540; gy < CANVAS_H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }
      for (let gx = -260; gx <= 800; gx += 75) {
        ctx.beginPath();
        ctx.moveTo(CANVAS_W * 0.5, 520);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
    } else if (wp.style === 'grid') {
      ctx.strokeStyle = 'rgba(57, 255, 219, 0.14)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < CANVAS_W; x += 45) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 0; y < CANVAS_H; y += 45) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_W, y);
        ctx.stroke();
      }
      const g1 = ctx.createRadialGradient(270, 320, 20, 270, 320, 300);
      g1.addColorStop(0, 'rgba(0, 245, 212, 0.38)');
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else if (wp.style === 'waves') {
      ctx.save();
      for (let w = 0; w < 5; w += 1) {
        ctx.beginPath();
        const baseY = 260 + w * 145;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= CANVAS_W; x += 30) {
          ctx.lineTo(x, baseY + Math.sin(x * 0.015 + w * 1.1) * 42);
        }
        ctx.lineTo(CANVAS_W, CANVAS_H);
        ctx.lineTo(0, CANVAS_H);
        ctx.closePath();
        ctx.fillStyle = w % 2 === 0 ? 'rgba(94, 255, 178, 0.11)' : 'rgba(18, 137, 167, 0.15)';
        ctx.fill();
      }
      ctx.restore();
    } else if (wp.style === 'carbon') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      for (let y = 0; y < CANVAS_H; y += 22) {
        for (let x = (y % 44 === 0 ? 0 : 11); x < CANVAS_W; x += 22) {
          ctx.fillRect(x, y, 9, 9);
        }
      }
      const g = ctx.createRadialGradient(420, 240, 20, 420, 240, 340);
      g.addColorStop(0, 'rgba(255, 59, 107, 0.36)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else {
      const t = (nowMs || 0) * 0.0005;
      const gA = ctx.createRadialGradient(140 + Math.sin(t) * 20, 280, 15, 140, 280, 280);
      gA.addColorStop(0, `${wp.orbA}88`);
      gA.addColorStop(1, `${wp.orbA}00`);
      ctx.fillStyle = gA;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const gB = ctx.createRadialGradient(410, 740 + Math.cos(t) * 20, 20, 410, 740, 300);
      gB.addColorStop(0, `${wp.orbB}77`);
      gB.addColorStop(1, `${wp.orbB}00`);
      ctx.fillStyle = gB;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  _drawStatusBar(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(0, 0, CANVAS_W, 64);

    // Dynamic island pill
    this._roundRect(ctx, 194, 14, 152, 34, 17);
    ctx.fillStyle = '#040509';
    ctx.fill();

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    ctx.fillStyle = '#f5f7ff';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(timeStr, 28, 34);

    // 5G + Battery
    ctx.textAlign = 'right';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#bcefff';
    ctx.fillText('5G', 452, 34);

    ctx.strokeStyle = '#d8e4f5';
    ctx.lineWidth = 2.2;
    this._roundRect(ctx, 468, 22, 42, 22, 5);
    ctx.stroke();
    ctx.fillStyle = '#5effb2';
    this._roundRect(ctx, 472, 26, 31, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#d8e4f5';
    ctx.fillRect(512, 28, 4, 10);
    ctx.restore();
  }

  _drawAppHeader(ctx, title, subtitle, wp) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 28, 0.92)';
    ctx.fillRect(0, 64, CANVAS_W, 92);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 156);
    ctx.lineTo(CANVAS_W, 156);
    ctx.stroke();

    // Back button
    const bx = 22;
    const by = 82;
    const bw = 96;
    const bh = 54;
    this._roundRect(ctx, bx, by, bw, bh, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = wp.accent;
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('< Back', bx + bw * 0.5, by + bh * 0.5);
    this._drawFocusOutline(ctx, 'nav_back', bx, by, bw, bh, 16, wp.accent);
    this._registerHitbox('nav_back', bx, by, bw, bh, () => this.handleBack(), true);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 29px Inter, system-ui, sans-serif';
    ctx.fillText(title, CANVAS_W * 0.5 + 16, 102);

    if (subtitle) {
      ctx.fillStyle = wp.accent;
      ctx.font = '600 17px Inter, system-ui, sans-serif';
      ctx.fillText(subtitle, CANVAS_W * 0.5 + 16, 134);
    }
    ctx.restore();
  }

  _drawBottomNavBar(ctx, wp) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 9, 18, 0.92)';
    ctx.fillRect(0, CANVAS_H - 116, CANVAS_W, 116);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H - 116);
    ctx.lineTo(CANVAS_W, CANVAS_H - 116);
    ctx.stroke();

    const buttons = [
      { id: 'nav_home', label: 'Home', x: 26, w: 152, action: () => this.handleHome() },
      { id: 'nav_close', label: 'Put Away', x: 194, w: 152, action: () => this.onClosePhone() },
      { id: 'nav_radio_quick', label: 'Radio', x: 362, w: 152, action: () => this.navigateTo('radio') }
    ];

    buttons.forEach((b) => {
      const y = CANVAS_H - 96;
      const h = 56;
      this._roundRect(ctx, b.x, y, b.w, h, 18);
      ctx.fillStyle = b.id === 'nav_close' ? 'rgba(255, 65, 128, 0.22)' : 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.fillStyle = b.id === 'nav_close' ? '#ff94bd' : '#eaf2ff';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w * 0.5, y + h * 0.5);
      this._drawFocusOutline(ctx, b.id, b.x, y, b.w, h, 18, wp.accent);
      this._registerHitbox(b.id, b.x, y, b.w, h, b.action, true);
    });

    ctx.fillStyle = 'rgba(205, 218, 240, 0.62)';
    ctx.font = '600 15px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PS5: D-Pad/Stick Move  ·  X Select  ·  O Back/Close', CANVAS_W * 0.5, CANVAS_H - 20);
    ctx.restore();
  }

  _renderHome(ctx, wp) {
    const w = this._resolveWalletSnapshot();
    const owner = this._getOwnerIdentity();
    const isOnline = owner.isOnline || w.activeMode === 'online';
    const activeBalance = isOnline ? w.onlineBalance : w.storyBalance;
    const radio = this.getRadioState();
    const unread = this.getUnreadCount();
    const activeContacts = this._getActiveContacts();

    // Top Clock & Account Glance Card
    this._roundRect(ctx, 28, 84, CANVAS_W - 56, 174, 28);
    ctx.fillStyle = 'rgba(10, 14, 28, 0.68)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = wp.accent;
    ctx.font = '700 17px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(owner.isOnline ? `${owner.name.toUpperCase()} · CITIZEN OS` : 'CORELITE MOBILE OS', 52, 114);

    // Active mode pill
    const pillText = owner.isOnline ? 'ONLINE CITIZEN' : 'STORY BAL';
    this._roundRect(ctx, CANVAS_W - 196, 98, 144, 34, 14);
    ctx.fillStyle = owner.isOnline ? 'rgba(75, 232, 255, 0.18)' : 'rgba(94, 255, 178, 0.18)';
    ctx.fill();
    ctx.fillStyle = owner.isOnline ? '#4be8ff' : '#5effb2';
    ctx.font = '800 14px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pillText, CANVAS_W - 124, 116);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = activeBalance >= 100000 ? '800 40px Inter, system-ui, sans-serif' : '800 46px Inter, system-ui, sans-serif';
    ctx.fillText(this._formatUsd(activeBalance), 52, 168);

    ctx.fillStyle = owner.isOnline ? '#82f2ff' : '#ffcf86';
    ctx.font = '700 15px Inter, system-ui, sans-serif';
    const jointShort = `$${Math.round(w.jointSavings).toLocaleString('en-US')}/$10k`;
    ctx.fillText(
      owner.isOnline
        ? `${owner.name} · ${owner.subtitle || 'City Hope Shelter'}`
        : `Story $${Math.round(w.storyBalance).toLocaleString('en-US')}  ·  Vault ${jointShort}`,
      52,
      208
    );

    ctx.fillStyle = 'rgba(215, 228, 250, 0.78)';
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    const rText = radio?.enabled && radio?.station
      ? `FM ${radio.station.freq} · ${radio.station.name} (${Math.round((radio.volume ?? 0.72) * 100)}%)`
      : 'Car Radio: Off';
    ctx.fillText(rText, 52, 236);

    // App Grid (4 rows x 2 cols, cleanly sized above bottom dock)
    const mp = this.getMultiplayerState();
    const mapData = typeof this.getMapData === 'function' ? this.getMapData() : null;
    const onlineCount = mp ? (1 + (mp.peers?.length || 0)) : 1;
    const crewSub = mp?.storyInstance
      ? 'Solo Story Mode'
      : mp?.connected
        ? `${onlineCount} Online · ${mp.webrtcPeerCount > 0 ? 'P2P' : 'Live'}`
        : (mp?.connecting ? 'Connecting...' : (mp?.needsSignIn ? 'Sign In / Join' : 'Reconnect'));
    const apps = [
      {
        id: 'app_maps',
        label: 'Maps',
        sub: mapData?.playerWaypoint ? 'Blue Pin Set' : 'POIs & GPS',
        bg: '#1668d8',
        glyph: 'MAP',
        badge: mapData?.playerWaypoint ? 1 : 0,
        badgeColor: '#3ea6ff',
        onTap: () => this.navigateTo('maps')
      },
      {
        id: 'app_bank',
        label: 'Bank',
        sub: owner.isOnline ? 'Online Checking' : `Vault $${Math.round(w.jointSavings).toLocaleString('en-US')}/$10k`,
        bg: '#0c7c59',
        glyph: '$',
        onTap: () => this.navigateTo('bank')
      },
      { id: 'app_messages', label: 'Messages', sub: unread > 0 ? `${unread} Unread` : 'Inbox', bg: '#1677ff', glyph: 'MSG', badge: unread, onTap: () => this.navigateTo('messages') },
      { id: 'app_contacts', label: 'Contacts', sub: `${activeContacts.length} Saved`, bg: '#5a43e8', glyph: 'TEL', onTap: () => this.navigateTo('contacts') },
      { id: 'app_radio', label: 'Car Audio', sub: radio?.enabled ? radio.station?.freq : 'Off', bg: '#b81d78', glyph: 'FM', onTap: () => this.navigateTo('radio') },
      { id: 'app_crew', label: 'Online Crew', sub: crewSub, bg: '#0a7a8f', glyph: 'CREW', badge: mp?.storyInstance ? 0 : (mp?.peers?.length || 0), onTap: () => this.navigateTo('crew') },
      { id: 'app_settings', label: 'Settings', sub: 'Wallpaper', bg: '#3e475c', glyph: 'SET', onTap: () => this.navigateTo('settings') },
      (() => {
        const rs = this.getRideShareState?.() || { state: 'idle' };
        let sub = 'Order Car';
        let badge = 0;
        if (rs.state === 'enroute_pickup') {
          sub = `Pickup ${rs.distToPlayer || 0}m`;
          badge = 1;
        } else if (rs.state === 'waiting_pickup') {
          sub = 'Arrived · [E]';
          badge = 1;
        } else if (rs.state === 'enroute_dest') {
          sub = `En Route ${rs.distToDest || 0}m`;
          badge = 1;
        }
        return {
          id: 'app_rideshare',
          label: 'RideShare',
          sub,
          bg: '#0d9488',
          glyph: 'RIDE',
          badge,
          badgeColor: '#3cf2d6',
          onTap: () => this.navigateTo('rideshare')
        };
      })()
    ];

    const colW = 228;
    const rowH = 170;
    const startX = 32;
    const startY = 272;
    const gapX = 20;
    const gapY = 14;

    apps.forEach((app, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = startX + col * (colW + gapX);
      const y = startY + row * (rowH + gapY);

      this._roundRect(ctx, x, y, colW, rowH, 26);
      ctx.fillStyle = 'rgba(11, 15, 29, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Icon square
      const ix = x + 20;
      const iy = y + 18;
      this._roundRect(ctx, ix, iy, 72, 72, 20);
      ctx.fillStyle = app.bg;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 25px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(app.glyph, ix + 36, iy + 37);

      if (app.badge > 0) {
        ctx.beginPath();
        ctx.arc(ix + 68, iy + 7, 15, 0, Math.PI * 2);
        ctx.fillStyle = app.badgeColor || '#ff3868';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 16px Inter, system-ui, sans-serif';
        ctx.fillText(String(app.badge), ix + 68, iy + 8);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 23px Inter, system-ui, sans-serif';
      ctx.fillText(app.label, x + 20, y + 118);

      ctx.fillStyle = 'rgba(202, 220, 245, 0.78)';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText(app.sub, x + 20, y + 146);

      this._drawFocusOutline(ctx, app.id, x, y, colW, rowH, 26, wp.accent);
      this._registerHitbox(app.id, x, y, colW, rowH, app.onTap, true);
    });
  }

  _renderBank(ctx, wp) {
    const w = this._resolveWalletSnapshot();
    const owner = this._getOwnerIdentity();
    const onlineInstance = owner.isOnline || !w.storyInstance;
    const activeIsOnline = onlineInstance || w.activeMode === 'online';
    const syncLabel = w.isSignedIn ? 'Cloud Synced' : 'Local Save';
    this._drawAppHeader(
      ctx,
      onlineInstance ? 'Citizen Checking' : 'CoreLite Bank',
      onlineInstance ? `${owner.name} · ${syncLabel}` : `2 Balances · ${syncLabel}`,
      wp
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    const sy = this.scrollY;
    let cy = 176 - sy;
    const hasNotice = this.bankNotice && performance.now() < this.bankNoticeUntil;

    if (onlineInstance) {
      // Online Citizen standalone checking & Shelter stipend info (isolated from Taleel & Iris)
      const citizenGrad = ctx.createLinearGradient(28, cy, CANVAS_W - 28, cy + 178);
      citizenGrad.addColorStop(0, '#0c273b');
      citizenGrad.addColorStop(1, '#081421');
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, 178, 26);
      ctx.fillStyle = citizenGrad;
      ctx.fill();
      ctx.strokeStyle = '#4be8ff';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#4be8ff';
      ctx.font = '800 15px Inter, system-ui, sans-serif';
      ctx.fillText(`ONLINE CITIZEN · ${owner.name.toUpperCase()}`, 48, cy + 32);

      this._roundRect(ctx, CANVAS_W - 144, cy + 16, 98, 28, 12);
      ctx.fillStyle = '#4be8ff';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#061219';
      ctx.font = '800 13px Inter, system-ui, sans-serif';
      ctx.fillText('ONLINE', CANVAS_W - 95, cy + 31);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px Inter, system-ui, sans-serif';
      ctx.fillText(this._formatUsd(w.onlineBalance), 48, cy + 90);

      ctx.fillStyle = 'rgba(205, 224, 248, 0.78)';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText('Independent checking · Shelter, Shops & Freelance', 48, cy + 138);
      cy += 196;

      // Shelter & Telephone Booth notice card
      const tipH = hasNotice ? 132 : 98;
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, tipH, 20);
      ctx.fillStyle = 'rgba(18, 26, 44, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(82, 236, 255, 0.25)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9beeff';
      ctx.font = '700 16px Inter, system-ui, sans-serif';
      ctx.fillText('SHELTER & TELECOM BRIDGE', 46, cy + 28);
      ctx.fillStyle = 'rgba(205, 222, 245, 0.76)';
      ctx.font = '500 15px Inter, system-ui, sans-serif';
      ctx.fillText('Free meals & bunks at City Hope Shelter. Use any street', 46, cy + 56);
      ctx.fillText('Telephone Booth [E] to switch to Story Mode (Taleel & Iris).', 46, cy + 78);
      if (hasNotice) {
        ctx.fillStyle = this.bankNoticeOk ? '#5effb2' : '#ff8a9c';
        ctx.font = '700 15px Inter, system-ui, sans-serif';
        ctx.fillText(this.bankNotice.slice(0, 52), 46, cy + 110);
      }
      cy += tipH + 18;
    } else {
      // Story Mode: Dual Checking + Taleel & Iris Joint Savings
      const storyLocked = Boolean(w.storyLocked);
      const cardW = 234;
      const cardH = 142;
      const accounts = [
        {
          id: 'bank_mode_online',
          mode: 'online',
          title: 'ONLINE BALANCE',
          sub: storyLocked ? 'Locked during Story' : 'Free Drive & Crew',
          bal: w.onlineBalance,
          active: activeIsOnline && !storyLocked,
          locked: storyLocked,
          accent: '#4be8ff',
          bgTop: '#0d2638',
          bgBot: '#091524',
          x: 28
        },
        {
          id: 'bank_mode_story',
          mode: 'story',
          title: 'STORY BALANCE',
          sub: 'Room 114 & Vault',
          bal: w.storyBalance,
          active: !activeIsOnline || storyLocked,
          locked: false,
          accent: '#5effb2',
          bgTop: '#0e2d24',
          bgBot: '#081814',
          x: 278
        }
      ];

      accounts.forEach((acc) => {
        const g = ctx.createLinearGradient(acc.x, cy, acc.x + cardW, cy + cardH);
        g.addColorStop(0, acc.bgTop);
        g.addColorStop(1, acc.bgBot);
        this._roundRect(ctx, acc.x, cy, cardW, cardH, 22);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = acc.active ? acc.accent : (acc.locked ? 'rgba(255,130,150,0.35)' : 'rgba(255,255,255,0.16)');
        ctx.lineWidth = acc.active ? 3 : 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = acc.locked ? 'rgba(180,200,225,0.55)' : acc.accent;
        ctx.font = '800 14px Inter, system-ui, sans-serif';
        ctx.fillText(acc.title, acc.x + 16, cy + 28);

        this._roundRect(ctx, acc.x + cardW - 88, cy + 14, 74, 24, 10);
        ctx.fillStyle = acc.active ? acc.accent : (acc.locked ? 'rgba(255,120,145,0.2)' : 'rgba(255,255,255,0.1)');
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = acc.active ? '#061219' : (acc.locked ? '#ff9db0' : 'rgba(220,234,250,0.75)');
        ctx.font = '800 12px Inter, system-ui, sans-serif';
        ctx.fillText(acc.active ? 'ACTIVE' : (acc.locked ? 'LOCKED' : 'SELECT'), acc.x + cardW - 51, cy + 27);

        ctx.textAlign = 'left';
        ctx.fillStyle = acc.locked ? 'rgba(255,255,255,0.55)' : '#ffffff';
        ctx.font = acc.bal >= 100000 ? '800 24px Inter, system-ui, sans-serif' : '800 29px Inter, system-ui, sans-serif';
        ctx.fillText(this._formatUsd(acc.bal), acc.x + 16, cy + 78);

        ctx.fillStyle = acc.locked ? '#ff9db0' : 'rgba(205, 222, 245, 0.72)';
        ctx.font = '600 15px Inter, system-ui, sans-serif';
        ctx.fillText(acc.sub, acc.x + 16, cy + 116);

        this._drawFocusOutline(ctx, acc.id, acc.x, cy, cardW, cardH, 22, acc.accent);
        this._registerHitbox(acc.id, acc.x, cy, cardW, cardH, () => {
          if (acc.locked) {
            this.bankNotice = 'Online money cannot be used during Story';
            this.bankNoticeOk = false;
            this.bankNoticeUntil = performance.now() + 2800;
            this._playUiTone('back');
            this.dirty = true;
            return;
          }
          this.onSetWalletMode(acc.mode);
          this.bankNotice = `Active wallet set to ${acc.mode === 'online' ? 'Online' : 'Story'} Balance`;
          this.bankNoticeOk = true;
          this.bankNoticeUntil = performance.now() + 2600;
          this.dirty = true;
        });
      });

      cy += cardH + 18;

      // Taleel & Iris Joint Savings Account (Story Mode ONLY)
      const goal = Math.max(10000, w.jointGoal || 10000);
      const savedAmt = Math.max(0, w.jointSavings || 0);
      const pctRaw = (savedAmt / goal) * 100;
      const pctDisplay = Math.min(100, Math.floor(pctRaw));
      const goalMet = savedAmt >= goal;
      const vaultH = hasNotice ? 344 : 308;

      const vaultGrad = ctx.createLinearGradient(28, cy, CANVAS_W - 28, cy + vaultH);
      vaultGrad.addColorStop(0, '#221436');
      vaultGrad.addColorStop(0.55, '#131d32');
      vaultGrad.addColorStop(1, '#1a2722');
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, vaultH, 26);
      ctx.fillStyle = vaultGrad;
      ctx.fill();
      ctx.strokeStyle = goalMet ? '#5effb2' : 'rgba(255, 186, 102, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffba66';
      ctx.font = '800 15px Inter, system-ui, sans-serif';
      ctx.fillText('JOINT SAVINGS · TALEEL & IRIS', 48, cy + 32);

      this._roundRect(ctx, CANVAS_W - 208, cy + 16, 162, 28, 12);
      ctx.fillStyle = 'rgba(255, 186, 102, 0.18)';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd699';
      ctx.font = '800 12px Inter, system-ui, sans-serif';
      ctx.fillText('STORY CASH ONLY', CANVAS_W - 127, cy + 31);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 42px Inter, system-ui, sans-serif';
      ctx.fillText(this._formatUsd(savedAmt), 48, cy + 84);

      ctx.fillStyle = 'rgba(255, 214, 153, 0.85)';
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText('Locked vault — Story Balance deposits only', 48, cy + 114);

      ctx.fillStyle = goalMet ? '#5effb2' : '#ffffff';
      ctx.font = '700 16px Inter, system-ui, sans-serif';
      ctx.fillText(goalMet ? 'FIRST GOAL REACHED ($10k)!' : 'FIRST GOAL: $10,000.00', 48, cy + 146);

      ctx.textAlign = 'right';
      ctx.fillStyle = goalMet ? '#5effb2' : '#ffba66';
      ctx.font = '800 16px Inter, system-ui, sans-serif';
      ctx.fillText(`${pctDisplay}%  (${this._formatUsd(savedAmt)} / $10k)`, CANVAS_W - 48, cy + 146);

      const barX = 48;
      const barY = cy + 162;
      const barW = CANVAS_W - 96;
      const barH = 14;
      this._roundRect(ctx, barX, barY, barW, barH, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();

      const fillW = Math.max(savedAmt > 0 ? 14 : 0, Math.min(barW, (savedAmt / goal) * barW));
      if (fillW > 0) {
        const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        fillGrad.addColorStop(0, '#ffba66');
        fillGrad.addColorStop(1, '#5effb2');
        this._roundRect(ctx, barX, barY, fillW, barH, 7);
        ctx.fillStyle = fillGrad;
        ctx.fill();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(202, 220, 245, 0.72)';
      ctx.font = '600 14px Inter, system-ui, sans-serif';
      ctx.fillText('Story Vault Rule: Online money cannot go in Joint Savings', 48, cy + 196);

      const storyAvail = Math.max(0, Number(w.storyBalance) || 0);
      ctx.fillStyle = '#5effb2';
      ctx.font = '700 15px Inter, system-ui, sans-serif';
      ctx.fillText(`Deposit from Story Balance (${this._formatUsd(storyAvail)}):`, 48, cy + 224);

      const depPresets = [
        { id: 'bank_dep_100', label: '+$100', amount: 100 },
        { id: 'bank_dep_500', label: '+$500', amount: 500 },
        { id: 'bank_dep_1000', label: '+$1K', amount: 1000 },
        { id: 'bank_dep_all', label: 'All', amount: storyAvail }
      ];
      const dBtnW = 104;
      const dGap = 10;
      const dStartX = 48;
      const dBtnY = cy + 240;
      const dBtnH = 52;

      depPresets.forEach((btn, idx) => {
        const bx = dStartX + idx * (dBtnW + dGap);
        const canDeposit = btn.amount > 0.005 && storyAvail + 0.0001 >= btn.amount;

        this._roundRect(ctx, bx, dBtnY, dBtnW, dBtnH, 14);
        ctx.fillStyle = canDeposit ? 'rgba(255, 186, 102, 0.22)' : 'rgba(255, 255, 255, 0.06)';
        ctx.fill();
        ctx.strokeStyle = canDeposit ? '#ffba66' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = canDeposit ? '#ffffff' : 'rgba(200,215,235,0.42)';
        ctx.font = '800 19px Inter, system-ui, sans-serif';
        ctx.fillText(btn.label, bx + dBtnW * 0.5, dBtnY + 27);

        this._drawFocusOutline(ctx, btn.id, bx, dBtnY, dBtnW, dBtnH, 14, '#ffba66');
        this._registerHitbox(btn.id, bx, dBtnY, dBtnW, dBtnH, () => {
          const res = this.onDepositJointSavings(btn.amount, 'story');
          if (res?.ok) {
            this.bankNotice = res.goalReachedNow
              ? `Goal #1 ($10k) reached! +${this._formatUsd(res.deposited)} locked in Vault`
              : `Locked +${this._formatUsd(res.deposited)} from Story into Joint Savings`;
            this.bankNoticeOk = true;
            this._playUiTone('notify');
          } else {
            this.bankNotice = res?.reason || 'Insufficient Story funds';
            this.bankNoticeOk = false;
            this._playUiTone('back');
          }
          this.bankNoticeUntil = performance.now() + 3400;
          this.dirty = true;
        });
      });

      if (hasNotice) {
        ctx.textAlign = 'left';
        ctx.fillStyle = this.bankNoticeOk ? '#5effb2' : '#ff8a9c';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        ctx.fillText(this.bankNotice.slice(0, 52), 48, cy + 322);
      }

      cy += vaultH + 18;
    }

    // 3. Claim Night Courier Payout button (credits active checking balance: Online or Story)
    const sourceLabel = onlineInstance ? 'Online' : 'Story';
    const cooldownLeft = Math.max(0, Math.ceil((45000 - (Date.now() - this.state.lastBonusAt)) / 1000));
    const ready = cooldownLeft <= 0;
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 72, 20);
    ctx.fillStyle = ready ? 'rgba(22, 118, 82, 0.92)' : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.fillStyle = ready ? '#ffffff' : 'rgba(200,215,235,0.65)';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      ready
        ? `Courier Bonus (+$250 -> ${sourceLabel})`
        : `Next Courier Payout Ready in ${cooldownLeft}s`,
      CANVAS_W * 0.5,
      cy + 37
    );
    this._drawFocusOutline(ctx, 'bank_bonus', 28, cy, CANVAS_W - 56, 72, 20, '#5effb2');
    this._registerHitbox('bank_bonus', 28, cy, CANVAS_W - 56, 72, () => {
      const rem = 45000 - (Date.now() - this.state.lastBonusAt);
      if (rem > 0) return;
      this.state.lastBonusAt = Date.now();
      this._saveState();
      this.addCash(250, `Night Courier (${sourceLabel})`);
      this.bankNotice = `+$250.00 added to ${sourceLabel} Balance`;
      this.bankNoticeOk = true;
      this.bankNoticeUntil = performance.now() + 2800;
      this._playUiTone('notify');
      this.dirty = true;
    });
    cy += 92;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8daf5';
    ctx.font = '700 19px Inter, system-ui, sans-serif';
    ctx.fillText('RECENT TRANSACTIONS', 32, cy + 14);
    cy += 34;

    const allTx = w.transactions || [];
    const list = onlineInstance
      ? allTx.filter((tx) => tx?.account === 'online')
      : allTx.filter((tx) => tx?.account !== 'online');
    list.forEach((tx, idx) => {
      const ty = cy + idx * 88;
      this._roundRect(ctx, 28, ty, CANVAS_W - 56, 76, 18);
      ctx.fillStyle = 'rgba(20, 27, 46, 0.88)';
      ctx.fill();

      const acctTag = tx.account === 'online' ? 'ONLINE' : (tx.account === 'joint' ? 'JOINT' : 'STORY');
      const acctColor = tx.account === 'online' ? '#4be8ff' : (tx.account === 'joint' ? '#ffba66' : '#5effb2');

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(tx.label || 'Transaction').slice(0, 26), 46, ty + 28);

      ctx.fillStyle = acctColor;
      ctx.font = '800 14px Inter, system-ui, sans-serif';
      ctx.fillText(acctTag, 46, ty + 54);

      ctx.fillStyle = 'rgba(186, 202, 226, 0.68)';
      ctx.font = '500 16px Inter, system-ui, sans-serif';
      ctx.fillText(`· ${tx.time || 'Tonight'}`, 114, ty + 54);

      const pos = Number(tx.amount) >= 0;
      ctx.textAlign = 'right';
      ctx.fillStyle = tx.account === 'joint' ? '#ffba66' : (pos ? '#5effb2' : '#ff8a9c');
      ctx.font = '800 22px Inter, system-ui, sans-serif';
      ctx.fillText(`${pos ? '+' : '-'}$${Math.abs(Number(tx.amount) || 0).toFixed(2)}`, CANVAS_W - 46, ty + 40);
    });

    const totalH = (cy + sy) + list.length * 88 + 20;
    this.maxScrollY = Math.max(0, totalH - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderMessages(ctx, wp) {
    this._drawAppHeader(ctx, 'Messages', `${this.getUnreadCount()} Unread Threads`, wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    const owner = this._getOwnerIdentity();
    const contacts = this._getActiveContacts();
    const activeThreads = this._getActiveThreads();
    const entries = Object.values(activeThreads).filter((t) => owner.isOnline || t.contactId !== 'mickey' || this.state.mickeyUnlocked);
    let cy = 180 - this.scrollY;

    entries.forEach((thread) => {
      const contact = contacts.find((c) => c.id === thread.contactId) || contacts[0];
      const lastMsg = thread.messages[thread.messages.length - 1];
      const rowH = 132;

      this._roundRect(ctx, 26, cy, CANVAS_W - 52, rowH, 24);
      ctx.fillStyle = thread.unread ? 'rgba(24, 42, 74, 0.92)' : 'rgba(17, 22, 38, 0.88)';
      ctx.fill();
      ctx.strokeStyle = thread.unread ? `${wp.accent}88` : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Avatar circle
      ctx.beginPath();
      ctx.arc(76, cy + 66, 32, 0, Math.PI * 2);
      ctx.fillStyle = contact.color;
      ctx.fill();
      ctx.fillStyle = '#080b14';
      ctx.font = '800 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(contact.initials, 76, cy + 67);

      if (thread.unread) {
        ctx.beginPath();
        ctx.arc(CANVAS_W - 52, cy + 36, 9, 0, Math.PI * 2);
        ctx.fillStyle = wp.accent;
        ctx.fill();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Inter, system-ui, sans-serif';
      ctx.fillText(contact.name, 124, cy + 38);

      ctx.fillStyle = 'rgba(205, 220, 245, 0.72)';
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      const preview = (lastMsg?.text || '').slice(0, 34) + ((lastMsg?.text?.length || 0) > 34 ? '...' : '');
      ctx.fillText(preview, 124, cy + 74);

      ctx.fillStyle = 'rgba(170, 188, 218, 0.56)';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText(lastMsg?.time || '', 124, cy + 104);

      const id = `thread_${contact.id}`;
      this._drawFocusOutline(ctx, id, 26, cy, CANVAS_W - 52, rowH, 24, wp.accent);
      this._registerHitbox(id, 26, cy, CANVAS_W - 52, rowH, () => {
        thread.unread = false;
        this._saveState();
        this.navigateTo('thread', { threadId: contact.id });
      });

      cy += rowH + 16;
    });

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _wrapText(ctx, text, maxW) {
    const words = String(text || '').split(' ');
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i += 1) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  _renderThread(ctx, wp) {
    const contacts = this._getActiveContacts();
    const activeThreads = this._getActiveThreads();
    const thread = activeThreads[this.activeThreadId] || Object.values(activeThreads)[0];
    if (!thread) {
      this.navigateTo('messages');
      return;
    }
    thread.unread = false;
    const contact = contacts.find((c) => c.id === thread.contactId) || contacts[0];
    this._drawAppHeader(ctx, contact.name, contact.role, wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    let cy = 182 - this.scrollY;
    ctx.font = '500 20px Inter, system-ui, sans-serif';

    thread.messages.forEach((m) => {
      const isMe = m.from === 'me';
      const lines = this._wrapText(ctx, m.text, 340);
      const bh = 38 + lines.length * 28;
      const bw = 376;
      const bx = isMe ? CANVAS_W - 28 - bw : 28;

      this._roundRect(ctx, bx, cy, bw, bh, 22);
      ctx.fillStyle = isMe ? '#175ce6' : 'rgba(28, 35, 58, 0.94)';
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((ln, li) => {
        ctx.fillText(ln, bx + 20, cy + 16 + li * 28);
      });

      cy += bh + 16;
    });

    // Quick reply section
    cy += 10;
    ctx.fillStyle = wp.accent;
    ctx.font = '700 17px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('QUICK REPLY', 30, cy + 12);
    cy += 32;

    (thread.replies || []).forEach((rep, idx) => {
      const bh = 64;
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, bh, 18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();
      ctx.strokeStyle = `${wp.accent}88`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(rep.label, CANVAS_W * 0.5, cy + bh * 0.5);

      const id = `reply_${idx}`;
      this._drawFocusOutline(ctx, id, 28, cy, CANVAS_W - 56, bh, 18, wp.accent);
      this._registerHitbox(id, 28, cy, CANVAS_W - 56, bh, () => {
        const now = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        thread.messages.push({ from: 'me', text: rep.label, time: now });
        this._saveState();
        this.dirty = true;
        const timer = window.setTimeout(() => {
          if (this.disposed) return;
          const rNow = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
          thread.messages.push({ from: 'them', text: rep.reply, time: rNow });
          if (this.screen !== 'thread' || this.activeThreadId !== thread.contactId) {
            thread.unread = true;
          }
          this._saveState();
          this._playUiTone('notify');
          this.onMissionMessageSent?.(thread.contactId, rep);
          this.dirty = true;
          this.render(true);
        }, 900);
        this.pendingTimers.push(timer);
      });

      cy += bh + 12;
    });

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderContacts(ctx, wp) {
    const owner = this._getOwnerIdentity();
    const visibleContacts = this._getActiveContacts();
    this._drawAppHeader(
      ctx,
      'Contacts',
      `${visibleContacts.length} ${owner.isOnline ? `${owner.name} Contacts` : 'Boulevard Contacts'}`,
      wp
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    let cy = 180 - this.scrollY;
    visibleContacts.forEach((c) => {
      const h = 116;
      this._roundRect(ctx, 26, cy, CANVAS_W - 52, h, 22);
      ctx.fillStyle = 'rgba(18, 24, 42, 0.9)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(76, cy + 58, 30, 0, Math.PI * 2);
      ctx.fillStyle = c.color;
      ctx.fill();

      ctx.fillStyle = '#070a12';
      ctx.font = '800 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.initials, 76, cy + 59);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Inter, system-ui, sans-serif';
      ctx.fillText(c.name, 124, cy + 38);

      ctx.fillStyle = 'rgba(205, 220, 245, 0.72)';
      ctx.font = '600 18px Inter, system-ui, sans-serif';
      ctx.fillText(`${c.role} · ${c.phone}`, 124, cy + 74);

      const id = `contact_${c.id}`;
      this._drawFocusOutline(ctx, id, 26, cy, CANVAS_W - 52, h, 22, wp.accent);
      this._registerHitbox(id, 26, cy, CANVAS_W - 52, h, () => {
        this.navigateTo('contact_detail', { contactId: c.id });
      });

      cy += h + 14;
    });

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderContactDetail(ctx, wp) {
    const contacts = this._getActiveContacts();
    const activeThreads = this._getActiveThreads();
    const c = contacts.find((item) => item.id === this.activeContactId) || contacts[0];
    this._drawAppHeader(ctx, c.name, c.role, wp);

    ctx.save();
    // Large avatar
    ctx.beginPath();
    ctx.arc(CANVAS_W * 0.5, 286, 68, 0, Math.PI * 2);
    ctx.fillStyle = c.color;
    ctx.fill();
    ctx.fillStyle = '#070a12';
    ctx.font = '800 44px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.initials, CANVAS_W * 0.5, 288);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px Inter, system-ui, sans-serif';
    ctx.fillText(c.name, CANVAS_W * 0.5, 392);

    ctx.fillStyle = wp.accent;
    ctx.font = '600 21px Inter, system-ui, sans-serif';
    ctx.fillText(c.phone, CANVAS_W * 0.5, 434);

    ctx.fillStyle = 'rgba(205, 220, 245, 0.72)';
    ctx.font = '500 19px Inter, system-ui, sans-serif';
    ctx.fillText(`Status: ${c.status}`, CANVAS_W * 0.5, 470);

    // Call Button
    this._roundRect(ctx, 36, 530, CANVAS_W - 72, 86, 22);
    ctx.fillStyle = '#118a5d';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px Inter, system-ui, sans-serif';
    ctx.fillText(`Call ${c.name}`, CANVAS_W * 0.5, 574);
    this._drawFocusOutline(ctx, 'btn_call', 36, 530, CANVAS_W - 72, 86, 22, '#5effb2');
    this._registerHitbox('btn_call', 36, 530, CANVAS_W - 72, 86, () => {
      this.navigateTo('call', { contactId: c.id });
    });

    // Message Button
    const hasThread = Boolean(activeThreads[c.id]);
    this._roundRect(ctx, 36, 638, CANVAS_W - 72, 86, 22);
    ctx.fillStyle = '#1666d8';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Send Message', CANVAS_W * 0.5, 682);
    this._drawFocusOutline(ctx, 'btn_text', 36, 638, CANVAS_W - 72, 86, 22, wp.accent);
    this._registerHitbox('btn_text', 36, 638, CANVAS_W - 72, 86, () => {
      if (!hasThread) {
        activeThreads[c.id] = {
          contactId: c.id,
          unread: false,
          messages: [{ from: 'them', text: `${c.name}: Hey, what's up?`, time: 'Now' }],
          replies: [
            { label: 'Just checking in', reply: 'All good over here. Stay safe out there!' },
            { label: 'Need anything?', reply: 'Come swing by whenever you are free.' }
          ]
        };
        this._saveState();
      }
      this.navigateTo('thread', { threadId: c.id });
    });

    if (c.id === 'marcus') {
      const mInfo = this.getMechanicDeliveryInfo?.() || { fee: 75, canAfford: true };
      const fee = Number(mInfo.fee) || 75;
      const distLabel = mInfo.distMeters > 10 ? ` · ${Math.round(mInfo.distMeters)}m away` : '';
      this._roundRect(ctx, 36, 746, CANVAS_W - 72, 86, 22);
      ctx.fillStyle = mInfo.canAfford && !mInfo.blockedReason ? '#c96f14' : 'rgba(92, 62, 34, 0.72)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Inter, system-ui, sans-serif';
      ctx.fillText(`Deliver My Ride ($${fee})`, CANVAS_W * 0.5, 780);
      ctx.fillStyle = 'rgba(255, 240, 215, 0.86)';
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText(`Curbside Mechanic Tow${distLabel}`, CANVAS_W * 0.5, 811);
      this._drawFocusOutline(ctx, 'btn_mechanic_deliver', 36, 746, CANVAS_W - 72, 86, 22, '#ffba52');
      this._registerHitbox('btn_mechanic_deliver', 36, 746, CANVAS_W - 72, 86, () => {
        const res = this.onRequestMechanicDelivery?.();
        if (res?.ok) {
          this.mechanicNotice = res.message || `Ride delivered (-$${fee})!`;
          this.mechanicNoticeOk = true;
          this._playUiTone('notify');
        } else {
          this.mechanicNotice = res?.message || 'Cannot deliver ride right now.';
          this.mechanicNoticeOk = false;
          this._playUiTone('back');
        }
        this.mechanicNoticeUntil = performance.now() + 3600;
        this.dirty = true;
      });

      if (this.mechanicNotice && performance.now() < this.mechanicNoticeUntil) {
        ctx.fillStyle = this.mechanicNoticeOk ? '#5effb2' : '#ff8a9c';
        ctx.font = '700 17px Inter, system-ui, sans-serif';
        ctx.fillText(this.mechanicNotice.slice(0, 42), CANVAS_W * 0.5, 858);
      }
    }

    ctx.restore();
  }

  _renderCall(ctx, wp, nowMs) {
    const contacts = this._getActiveContacts();
    const c = contacts.find((item) => item.id === this.activeContactId) || contacts[0];
    const md = typeof this.getMapData === 'function' ? this.getMapData() : null;
    const elapsedSec = Math.max(0, Math.floor((nowMs - this.callStartedAt) / 1000));
    const ringing = elapsedSec < 3;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.beginPath();
    ctx.arc(CANVAS_W * 0.5, 320, 92 + pulse * 14, 0, Math.PI * 2);
    ctx.fillStyle = `${c.color}33`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(CANVAS_W * 0.5, 320, 74, 0, Math.PI * 2);
    ctx.fillStyle = c.color;
    ctx.fill();
    ctx.fillStyle = '#080b14';
    ctx.font = '800 46px Inter, system-ui, sans-serif';
    ctx.fillText(c.initials, CANVAS_W * 0.5, 322);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px Inter, system-ui, sans-serif';
    ctx.fillText(c.name, CANVAS_W * 0.5, 444);

    ctx.fillStyle = wp.accent;
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    const secs = Math.max(0, elapsedSec - 3);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    const ringLabel = md?.isOnFoot ? 'Calling via Mobile Carrier...' : 'Calling via Car Bluetooth...';
    ctx.fillText(ringing ? ringLabel : `Connected · ${mm}:${ss}`, CANVAS_W * 0.5, 492);

    if (c.id === 'marcus') {
      const mInfo = this.getMechanicDeliveryInfo?.() || { fee: 75, canAfford: true };
      const fee = Number(mInfo.fee) || 75;
      this._roundRect(ctx, 56, 560, CANVAS_W - 112, 100, 26);
      ctx.fillStyle = mInfo.canAfford && !mInfo.blockedReason ? '#c96f14' : 'rgba(92, 62, 34, 0.72)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 25px Inter, system-ui, sans-serif';
      ctx.fillText(`Deliver My Ride ($${fee})`, CANVAS_W * 0.5, 598);
      ctx.fillStyle = 'rgba(255, 240, 215, 0.88)';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText('Dispatch Mechanic to Your Location', CANVAS_W * 0.5, 634);
      this._drawFocusOutline(ctx, 'btn_call_mechanic', 56, 560, CANVAS_W - 112, 100, 26, '#ffba52');
      this._registerHitbox('btn_call_mechanic', 56, 560, CANVAS_W - 112, 100, () => {
        const res = this.onRequestMechanicDelivery?.();
        if (res?.ok) {
          this.mechanicNotice = res.message || `Ride delivered (-$${fee})!`;
          this.mechanicNoticeOk = true;
          this._playUiTone('notify');
        } else {
          this.mechanicNotice = res?.message || 'Cannot deliver ride right now.';
          this.mechanicNoticeOk = false;
          this._playUiTone('back');
        }
        this.mechanicNoticeUntil = performance.now() + 3600;
        this.dirty = true;
      });

      if (this.mechanicNotice && performance.now() < this.mechanicNoticeUntil) {
        ctx.fillStyle = this.mechanicNoticeOk ? '#5effb2' : '#ff8a9c';
        ctx.font = '700 17px Inter, system-ui, sans-serif';
        ctx.fillText(this.mechanicNotice.slice(0, 42), CANVAS_W * 0.5, 694);
      }
    }

    // Hang up button
    this._roundRect(ctx, 110, 760, CANVAS_W - 220, 88, 44);
    ctx.fillStyle = '#e02850';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px Inter, system-ui, sans-serif';
    ctx.fillText('End Call', CANVAS_W * 0.5, 804);
    this._drawFocusOutline(ctx, 'btn_hangup', 110, 760, CANVAS_W - 220, 88, 44, '#ff6c8d');
    this._registerHitbox('btn_hangup', 110, 760, CANVAS_W - 220, 88, () => {
      this.navigateTo('contact_detail', { contactId: c.id });
    });
    ctx.restore();
  }

  _renderSettings(ctx, wp) {
    this._drawAppHeader(ctx, 'Settings', 'Wallpapers & Display', wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    let cy = 180 - this.scrollY;
    ctx.textAlign = 'left';
    ctx.fillStyle = wp.accent;
    ctx.font = '700 19px Inter, system-ui, sans-serif';
    ctx.fillText('SELECT WALLPAPER', 30, cy + 12);
    cy += 34;

    const cardW = 152;
    const cardH = 196;
    const gap = 14;
    const startX = 28;

    PHONE_WALLPAPERS.forEach((item, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = startX + col * (cardW + gap);
      const y = cy + row * (cardH + gap);
      const selected = this.state.wallpaperId === item.id;

      // Mini wallpaper gradient preview
      this._roundRect(ctx, x, y, cardW, cardH, 20);
      const g = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
      g.addColorStop(0, item.bgTop);
      g.addColorStop(0.5, item.bgMid);
      g.addColorStop(1, item.orbA);
      ctx.fillStyle = g;
      ctx.fill();

      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = selected ? 4 : 1.5;
      ctx.stroke();

      // Label bar at bottom of swatch
      ctx.fillStyle = 'rgba(6, 8, 16, 0.78)';
      ctx.fillRect(x + 4, y + cardH - 46, cardW - 8, 40);

      ctx.fillStyle = selected ? '#5effb2' : '#ffffff';
      ctx.font = '700 15px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.name, x + cardW * 0.5, y + cardH - 26);

      if (selected) {
        ctx.fillStyle = '#5effb2';
        ctx.beginPath();
        ctx.arc(x + cardW - 22, y + 22, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#07120d';
        ctx.font = '800 16px Inter, system-ui, sans-serif';
        ctx.fillText('✓', x + cardW - 22, y + 23);
      }

      const id = `wp_${item.id}`;
      this._drawFocusOutline(ctx, id, x, y, cardW, cardH, 20, item.accent);
      this._registerHitbox(id, x, y, cardW, cardH, () => {
        this.state.wallpaperId = item.id;
        this._saveState();
        this.dirty = true;
      });
    });

    cy += 2 * (cardH + gap) + 22;

    // Brightness toggle
    const bLabel = this.state.brightness > 1.1 ? 'Bright (120%)' : (this.state.brightness < 0.85 ? 'Night Dim (75%)' : 'Standard (100%)');
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 76, 20);
    ctx.fillStyle = 'rgba(18, 24, 42, 0.92)';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.fillText('Screen Brightness', 48, cy + 39);
    ctx.textAlign = 'right';
    ctx.fillStyle = wp.accent;
    ctx.fillText(bLabel, CANVAS_W - 48, cy + 39);
    this._drawFocusOutline(ctx, 'set_bright', 28, cy, CANVAS_W - 56, 76, 20, wp.accent);
    this._registerHitbox('set_bright', 28, cy, CANVAS_W - 56, 76, () => {
      this.state.brightness = this.state.brightness < 0.9 ? 1.0 : (this.state.brightness < 1.1 ? 1.2 : 0.75);
      this._saveState();
      this.dirty = true;
    });
    cy += 92;

    // PS5 Haptics toggle
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 76, 20);
    ctx.fillStyle = 'rgba(18, 24, 42, 0.92)';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('DualSense Haptics & UI Tones', 48, cy + 39);
    ctx.textAlign = 'right';
    ctx.fillStyle = this.state.haptics ? '#5effb2' : '#ff7b93';
    ctx.fillText(this.state.haptics ? 'ON' : 'OFF', CANVAS_W - 48, cy + 39);
    this._drawFocusOutline(ctx, 'set_haptics', 28, cy, CANVAS_W - 56, 76, 20, wp.accent);
    this._registerHitbox('set_haptics', 28, cy, CANVAS_W - 56, 76, () => {
      this.state.haptics = !this.state.haptics;
      this._saveState();
      this.dirty = true;
    });
    cy += 96;

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderMapsApp(ctx, wp) {
    const md = (typeof this.getMapData === 'function' ? this.getMapData() : null) || {
      playerX: 0,
      playerZ: 0,
      playerYaw: 0,
      carX: 0,
      carZ: 0,
      isOnFoot: false,
      missionWaypoint: null,
      playerWaypoint: null,
      missionRoute: [],
      playerRoute: [],
      pois: []
    };
    const activeWp = md.playerWaypoint;
    const subTxt = activeWp
      ? `Blue Pin: ${String(activeWp.label || 'Custom Pin').slice(0, 22)}`
      : 'Tap map or POI for Blue GPS';
    this._drawAppHeader(ctx, 'Night Boulevard Maps', subTxt, wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    const mx = 28;
    const my = 172 - this.scrollY;
    const mw = CANVAS_W - 56;
    const mh = 340;

    // Interactive map canvas container (Google / Apple Maps daylight style)
    this._roundRect(ctx, mx, my, mw, mh, 22);
    ctx.fillStyle = '#eef1f5';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const minX = -1090;
    const maxX = 310;
    const minZ = -470;
    const maxZ = 470;
    const worldW = maxX - minX; // 1400
    const worldH = maxZ - minZ; // 940
    const scale = Math.min((mw - 18) / worldW, (mh - 18) / worldH);
    const mapDrawW = worldW * scale;
    const mapDrawH = worldH * scale;
    const originX = mx + (mw - mapDrawW) * 0.5;
    const originY = my + (mh - mapDrawH) * 0.5;
    const toPxX = (wx) => originX + (wx - minX) * scale;
    const toPxY = (wz) => originY + (wz - minZ) * scale;

    ctx.save();
    this._roundRect(ctx, mx + 2, my + 2, mw - 4, mh - 4, 20);
    ctx.clip();

    // Base Apple/Google Maps land
    ctx.fillStyle = '#eef1f5';
    ctx.fillRect(mx, my, mw, mh);

    // Countryside valley parks / greenspace
    ctx.fillStyle = '#ccecd6';
    ctx.fillRect(toPxX(-1090), originY, (895) * scale, mapDrawH);

    // Biscayne Bay water east
    ctx.fillStyle = '#9ecbfc';
    ctx.fillRect(toPxX(216), originY, (310 - 216) * scale, mapDrawH);

    // Silver Ring Circuit oval preview in west countryside
    ctx.strokeStyle = '#d3b870';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.ellipse(toPxX(-695), toPxY(2), 235 * scale, 165 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde293';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Countryside highway bridges
    ctx.strokeStyle = '#e0b963';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(toPxX(-100), toPxY(-195));
    ctx.lineTo(toPxX(-246), toPxY(-252));
    ctx.lineTo(toPxX(-520), toPxY(-215));
    ctx.moveTo(toPxX(-100), toPxY(195));
    ctx.lineTo(toPxX(-256), toPxY(260));
    ctx.lineTo(toPxX(-520), toPxY(235));
    ctx.stroke();
    ctx.strokeStyle = '#fde293';
    ctx.lineWidth = 4;
    ctx.stroke();

    // City grid blocks
    const cols = [[-188, -107], [-93, -9], [9, 93], [107, 188]];
    const rows = [[-188, -107], [-93, -8], [8, 93], [107, 188]];
    ctx.fillStyle = '#e2e6ed';
    rows.forEach(([z0, z1]) => {
      cols.forEach(([x0, x1]) => {
        ctx.fillRect(toPxX(x0), toPxY(z0), (x1 - x0) * scale, (z1 - z0) * scale);
      });
    });

    // City avenues & streets (grey casing + crisp white road fill)
    const drawStreets = (strokeStyle, lineWidth) => {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      [-195, -100, 0, 100, 207].forEach((ax) => {
        ctx.beginPath();
        ctx.moveTo(toPxX(ax), toPxY(-195));
        ctx.lineTo(toPxX(ax), toPxY(195));
        ctx.stroke();
      });
      [-195, -100, 0, 100, 195].forEach((sz) => {
        ctx.beginPath();
        ctx.moveTo(toPxX(-200), toPxY(sz));
        ctx.lineTo(toPxX(210), toPxY(sz));
        ctx.stroke();
      });
    };
    drawStreets('#cbd2dc', 6.4);
    drawStreets('#ffffff', 4.2);

    // POI dots with clean white rim
    const pois = Array.isArray(md.pois) ? md.pois : [];
    pois.forEach((p) => {
      const px = toPxX(p.x);
      const py = toPxY(p.z);
      ctx.fillStyle = p.color || '#ea4335';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Pink Mission GPS route + pin
    if (Array.isArray(md.missionRoute) && md.missionRoute.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(toPxX(md.missionRoute[0].x), toPxY(md.missionRoute[0].z));
      for (let i = 1; i < md.missionRoute.length; i += 1) {
        ctx.lineTo(toPxX(md.missionRoute[i].x), toPxY(md.missionRoute[i].z));
      }
      ctx.strokeStyle = '#b4238f';
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.strokeStyle = '#ff4ad8';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (md.missionWaypoint) {
      const mpx = toPxX(md.missionWaypoint.x);
      const mpy = toPxY(md.missionWaypoint.z);
      ctx.fillStyle = '#ff38a8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mpx, mpy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Google/Apple Maps Blue GPS route + red teardrop pin
    if (Array.isArray(md.playerRoute) && md.playerRoute.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(toPxX(md.playerRoute[0].x), toPxY(md.playerRoute[0].z));
      for (let i = 1; i < md.playerRoute.length; i += 1) {
        ctx.lineTo(toPxX(md.playerRoute[i].x), toPxY(md.playerRoute[i].z));
      }
      ctx.strokeStyle = '#1558b0';
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = '#1a73e8';
      ctx.lineWidth = 3.8;
      ctx.stroke();
    }
    if (activeWp) {
      const bpx = toPxX(activeWp.x);
      const bpy = toPxY(activeWp.z);
      ctx.fillStyle = 'rgba(234, 67, 53, 0.22)';
      ctx.beginPath();
      ctx.ellipse(bpx, bpy + 2, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea4335';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bpx, bpy - 10, 7, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.lineTo(bpx, bpy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bpx, bpy - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parked Car if on foot
    if (md.isOnFoot) {
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.fillRect(toPxX(md.carX) - 4, toPxY(md.carZ) - 4, 8, 8);
      ctx.strokeRect(toPxX(md.carX) - 4, toPxY(md.carZ) - 4, 8, 8);
    }

    // Google/Apple Maps blue directional puck
    ctx.save();
    ctx.translate(toPxX(md.playerX), toPxY(md.playerZ));
    ctx.fillStyle = 'rgba(26, 115, 232, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(-(md.playerYaw || 0));
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fillStyle = '#1a73e8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Frosted Google/Apple Maps pill at top-left
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    this._roundRect(ctx, mx + 10, my + 10, 248, 28, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '700 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ea4335';
    ctx.fillText('● Pin', mx + 22, my + 24);
    ctx.fillStyle = '#1a73e8';
    ctx.fillText('● Route', mx + 82, my + 24);
    ctx.fillStyle = '#d6249f';
    ctx.fillText('● Mission', mx + 156, my + 24);

    ctx.restore();

    this._drawFocusOutline(ctx, 'map_canvas', mx, my, mw, mh, 22, '#1a73e8');
    this._registerHitbox('map_canvas', mx, my, mw, mh, (tapPxX, tapPxY) => {
      if (Number.isFinite(tapPxX) && Number.isFinite(tapPxY)) {
        const wx = Math.max(minX + 20, Math.min(maxX - 20, minX + (tapPxX - originX) / scale));
        const wz = Math.max(minZ + 20, Math.min(maxZ - 20, minZ + (tapPxY - originY) / scale));
        this.onSetPlayerWaypoint({ x: wx, z: wz, label: 'Custom Pin', category: 'Custom' });
      } else {
        // Controller X on map canvas sets pin on nearest unselected POI or clears
        const firstPoi = pois[0];
        if (firstPoi) this.onSetPlayerWaypoint(firstPoi);
      }
      this.dirty = true;
    });

    let cy = my + mh + 14;

    // Status / Clear Route bar
    const barH = 56;
    if (activeWp) {
      const distWp = Math.max(1, Math.round(Math.hypot(activeWp.x - md.playerX, activeWp.z - md.playerZ)));
      this._roundRect(ctx, 28, cy, CANVAS_W - 216, barH, 16);
      ctx.fillStyle = 'rgba(18, 42, 72, 0.9)';
      ctx.fill();
      ctx.strokeStyle = '#3ea6ff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8ad0ff';
      ctx.font = '700 14px Inter, system-ui, sans-serif';
      ctx.fillText('BLUE GPS ACTIVE', 44, cy + 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px Inter, system-ui, sans-serif';
      ctx.fillText(`${String(activeWp.label || 'Pin').slice(0, 18)} · ${distWp}m`, 44, cy + 39);

      const clrX = CANVAS_W - 176;
      const clrW = 148;
      this._roundRect(ctx, clrX, cy, clrW, barH, 16);
      ctx.fillStyle = 'rgba(255, 74, 118, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#ff6a92';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd2df';
      ctx.font = '700 18px Inter, system-ui, sans-serif';
      ctx.fillText('Clear Pin', clrX + clrW * 0.5, cy + 29);
      this._drawFocusOutline(ctx, 'map_clear_wp', clrX, cy, clrW, barH, 16, '#ff6a92');
      this._registerHitbox('map_clear_wp', clrX, cy, clrW, barH, () => {
        this.onClearPlayerWaypoint();
        this.dirty = true;
      });
    } else {
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, barH, 16);
      ctx.fillStyle = 'rgba(18, 26, 46, 0.85)';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9ec8ff';
      ctx.font = '600 17px Inter, system-ui, sans-serif';
      ctx.fillText('Tap map above or pick a POI below for Blue GPS', CANVAS_W * 0.5, cy + 28);
    }
    cy += barH + 16;

    // POI List Header
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8daf5';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(`POINTS OF INTEREST (${pois.length})`, 32, cy + 12);
    cy += 32;

    pois.forEach((poi, idx) => {
      const ph = 78;
      const isSelected = Boolean(
        activeWp && Math.hypot((activeWp.x || 0) - poi.x, (activeWp.z || 0) - poi.z) < 6
      );
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, ph, 18);
      ctx.fillStyle = isSelected ? 'rgba(20, 48, 82, 0.94)' : 'rgba(18, 24, 42, 0.88)';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#3ea6ff' : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = isSelected ? 2.4 : 1.2;
      ctx.stroke();

      // Category color dot
      ctx.beginPath();
      ctx.arc(54, cy + ph * 0.5, 9, 0, Math.PI * 2);
      ctx.fillStyle = poi.color || '#3ea6ff';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText(String(poi.label || 'Location').slice(0, 26), 78, cy + 27);

      const distM = Math.max(1, Math.round(Math.hypot(poi.x - md.playerX, poi.z - md.playerZ)));
      ctx.fillStyle = isSelected ? '#8ad0ff' : 'rgba(200, 218, 244, 0.72)';
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText(`${poi.category || 'City'} · ${distM}m away`, 78, cy + 54);

      ctx.textAlign = 'right';
      ctx.fillStyle = isSelected ? '#3ea6ff' : '#9ec8ff';
      ctx.font = '800 15px Inter, system-ui, sans-serif';
      ctx.fillText(isSelected ? 'ACTIVE' : 'SET GPS', CANVAS_W - 48, cy + ph * 0.5);

      const id = `map_poi_${idx}`;
      this._drawFocusOutline(ctx, id, 28, cy, CANVAS_W - 56, ph, 18, '#3ea6ff');
      this._registerHitbox(id, 28, cy, CANVAS_W - 56, ph, () => {
        this.onSetPlayerWaypoint(poi);
        this.dirty = true;
      });
      cy += ph + 12;
    });

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderRadioApp(ctx, wp) {
    const r = this.getRadioState() || {
      enabled: false,
      stationIndex: 0,
      bassBoost: true,
      volume: 0.72,
      acousticMode: 'IN-CAR CLEAR'
    };
    this._drawAppHeader(ctx, 'Car Audio', r.acousticMode || 'Bluetooth Link', wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    let cy = 180 - this.scrollY;

    // Power + Bass Boost row
    const btnW = (CANVAS_W - 72) * 0.5;
    this._roundRect(ctx, 28, cy, btnW, 82, 20);
    ctx.fillStyle = r.enabled ? '#127d58' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.enabled ? 'Radio: ON' : 'Radio: OFF', 28 + btnW * 0.5, cy + 41);
    this._drawFocusOutline(ctx, 'rad_power', 28, cy, btnW, 82, 20, '#5effb2');
    this._registerHitbox('rad_power', 28, cy, btnW, 82, () => {
      this.onRadioCommand('toggle');
      this.dirty = true;
    });

    const bx = 44 + btnW;
    this._roundRect(ctx, bx, cy, btnW, 82, 20);
    ctx.fillStyle = r.bassBoost ? '#9c1b6c' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(r.bassBoost ? 'Sub Bass: +BOOST' : 'Sub Bass: Normal', bx + btnW * 0.5, cy + 41);
    this._drawFocusOutline(ctx, 'rad_bass', bx, cy, btnW, 82, 20, '#ff49c1');
    this._registerHitbox('rad_bass', bx, cy, btnW, 82, () => {
      this.onRadioCommand('bass');
      this.dirty = true;
    });
    cy += 98;

    // Volume Control Bar
    const volRatio = Math.max(0, Math.min(1, Number.isFinite(Number(r.volume)) ? Number(r.volume) : 0.72));
    const volPct = Math.round(volRatio * 100);
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 76, 20);
    ctx.fillStyle = 'rgba(18, 26, 46, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(75, 232, 255, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const vBtnW = 74;
    const vBtnH = 52;
    const vDownX = 40;
    const vUpX = CANVAS_W - 40 - vBtnW;
    const vBtnY = cy + 12;

    this._roundRect(ctx, vDownX, vBtnY, vBtnW, vBtnH, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('-', vDownX + vBtnW * 0.5, vBtnY + vBtnH * 0.5);
    this._drawFocusOutline(ctx, 'rad_vol_down', vDownX, vBtnY, vBtnW, vBtnH, 14, wp.accent);
    this._registerHitbox('rad_vol_down', vDownX, vBtnY, vBtnW, vBtnH, () => {
      this.onRadioCommand('volumeDelta', -0.1);
      this.dirty = true;
    });

    this._roundRect(ctx, vUpX, vBtnY, vBtnW, vBtnH, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('+', vUpX + vBtnW * 0.5, vBtnY + vBtnH * 0.5);
    this._drawFocusOutline(ctx, 'rad_vol_up', vUpX, vBtnY, vBtnW, vBtnH, 14, wp.accent);
    this._registerHitbox('rad_vol_up', vUpX, vBtnY, vBtnW, vBtnH, () => {
      this.onRadioCommand('volumeDelta', 0.1);
      this.dirty = true;
    });

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(`VOLUME: ${volPct}%`, CANVAS_W * 0.5, cy + 26);

    const vBarX = vDownX + vBtnW + 18;
    const vBarW = vUpX - vBarX - 18;
    const vBarY = cy + 46;
    this._roundRect(ctx, vBarX, vBarY, vBarW, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    if (volRatio > 0.01) {
      this._roundRect(ctx, vBarX, vBarY, Math.max(12, vBarW * volRatio), 12, 6);
      ctx.fillStyle = r.station?.accent || '#4be8ff';
      ctx.fill();
    }
    cy += 94;

    RADIO_STATIONS.forEach((st, idx) => {
      const active = r.stationIndex === idx && r.enabled;
      const isTrackStation = Array.isArray(st.tracks);
      const hasTracks = isTrackStation && st.tracks.length > 0;
      const sh = active && hasTracks ? 136 : 104;
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, sh, 20);
      ctx.fillStyle = active ? 'rgba(24, 44, 72, 0.94)' : 'rgba(18, 24, 42, 0.88)';
      ctx.fill();
      ctx.strokeStyle = active ? st.accent : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = st.accent;
      ctx.font = '800 28px Inter, system-ui, sans-serif';
      ctx.fillText(st.freq, 50, cy + 38);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 23px Inter, system-ui, sans-serif';
      ctx.fillText(st.name, 148, cy + 38);

      ctx.fillStyle = 'rgba(205, 220, 245, 0.72)';
      ctx.font = '500 17px Inter, system-ui, sans-serif';
      let subText = st.genre;
      if (active && hasTracks) {
        const trackTitle = String(r.trackTitle || `Track ${(r.trackIndex || 0) + 1}`).trim();
        const clipped = trackTitle.length > 26 ? `${trackTitle.slice(0, 24)}..` : trackTitle;
        subText = `${clipped} (${(r.trackIndex || 0) + 1}/${st.tracks.length})`;
      } else if (hasTracks) {
        subText = `${st.genre} · ${st.tracks.length} ${st.tracks.length === 1 ? 'Song' : 'Songs'}`;
      } else if (isTrackStation) {
        subText = `${st.genre} · Upload in Asset Manager`;
      }
      ctx.fillText(subText, 148, cy + 72);

      const id = `rad_st_${idx}`;
      this._drawFocusOutline(ctx, id, 28, cy, CANVAS_W - 56, active && hasTracks ? 92 : sh, 20, st.accent);
      this._registerHitbox(id, 28, cy, CANVAS_W - 56, active && hasTracks ? 92 : sh, () => {
        this.onRadioCommand('station', idx);
        this.dirty = true;
      });

      if (active && hasTracks) {
        const prevId = `rad_prev_track_${idx}`;
        const prevX = 148;
        const trackY = cy + 94;
        const btnW = 140;
        const btnH = 30;
        this._roundRect(ctx, prevX, trackY, btnW, btnH, 10);
        ctx.fillStyle = 'rgba(255, 122, 56, 0.2)';
        ctx.fill();
        ctx.fillStyle = '#ffd6bf';
        ctx.font = '700 14px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('<<  Prev Song', prevX + btnW * 0.5, trackY + 15);
        this._drawFocusOutline(ctx, prevId, prevX, trackY, btnW, btnH, 10, st.accent);
        this._registerHitbox(prevId, prevX, trackY, btnW, btnH, () => {
          this.onRadioCommand('prevTrack');
          this.dirty = true;
        });

        const skipId = `rad_next_track_${idx}`;
        const skipX = prevX + btnW + 12;
        this._roundRect(ctx, skipX, trackY, btnW, btnH, 10);
        ctx.fillStyle = 'rgba(255, 122, 56, 0.24)';
        ctx.fill();
        ctx.fillStyle = '#ffd6bf';
        ctx.fillText('Next Song  >>', skipX + btnW * 0.5, trackY + 15);
        this._drawFocusOutline(ctx, skipId, skipX, trackY, btnW, btnH, 10, st.accent);
        this._registerHitbox(skipId, skipX, trackY, btnW, btnH, () => {
          this.onRadioCommand('nextTrack');
          this.dirty = true;
        });
      }

      cy += sh + 14;
    });

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderCrewApp(ctx, wp) {
    const mp = this.getMultiplayerState() || {
      connected: false,
      connecting: true,
      modeLabel: 'Connecting...',
      roomId: 'night-boulevard',
      needsSignIn: false,
      cloudRulesPending: false,
      storyInstance: false,
      peers: []
    };

    if (mp.storyInstance) {
      this._drawAppHeader(ctx, 'Story Mode Solo', 'Private World Instance', wp);
      ctx.save();
      this._roundRect(ctx, 28, 194, CANVAS_W - 56, 220, 26);
      ctx.fillStyle = 'rgba(22, 16, 40, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 92, 224, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff8de6';
      ctx.font = '800 16px Inter, system-ui, sans-serif';
      ctx.fillText('PRIVATE STORY INSTANCE', 52, 234);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px Inter, system-ui, sans-serif';
      ctx.fillText('Story Mode · Taleel & Iris', 52, 274);

      ctx.fillStyle = 'rgba(215, 228, 250, 0.84)';
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      ctx.fillText('Online drivers & multiplayer are', 52, 322);
      ctx.fillText('isolated from Story chapters.', 52, 348);
      ctx.fillText('Enter Free Night Drive to join crew.', 52, 382);

      this._roundRect(ctx, 28, 434, CANVAS_W - 56, 78, 20);
      ctx.fillStyle = '#0e7490';
      ctx.fill();
      ctx.strokeStyle = 'rgba(94, 255, 178, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Enter Free Night Drive (Online)', CANVAS_W * 0.5, 474);
      this._drawFocusOutline(ctx, 'crew_freedrive', 28, 434, CANVAS_W - 56, 78, 20, '#5effb2');
      this._registerHitbox('crew_freedrive', 28, 434, CANVAS_W - 56, 78, () => {
        this.onMultiplayerCommand('freedrive');
        this.onClosePhone();
      });
      ctx.restore();
      return;
    }

    const total = 1 + (mp.peers?.length || 0);
    this._drawAppHeader(ctx, 'Global Server', `${mp.modeLabel || 'Lobby'} · ${total} Online`, wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    let cy = 180 - this.scrollY;

    // Global server status card
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 134, 22);
    ctx.fillStyle = mp.connected ? 'rgba(12, 46, 54, 0.92)' : 'rgba(26, 22, 40, 0.92)';
    ctx.fill();
    ctx.strokeStyle = mp.connected ? '#5effb288' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = mp.connected ? '#5effb2' : '#ffba66';
    ctx.font = '700 17px Inter, system-ui, sans-serif';
    ctx.fillText('GLOBAL PUBLIC SERVER', 50, cy + 36);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Inter, system-ui, sans-serif';
    ctx.fillText(mp.modeLabel || 'Connecting...', 50, cy + 74);

    ctx.fillStyle = 'rgba(205, 220, 245, 0.78)';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    const subHint = mp.connecting
      ? 'Joining global server automatically...'
      : mp.needsSignIn
        ? 'Sign in with Google for Cross-Device Cloud P2P'
        : (mp.cloudRulesPending ? 'Cloud Rules pending · Using Server Relay' : 'Everyone joins this server automatically');
    ctx.fillText(subHint, 50, cy + 108);
    cy += 152;

    if (mp.needsSignIn) {
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, 78, 20);
      ctx.fillStyle = '#1766e6';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 23px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sign In with Google (Cloud P2P)', CANVAS_W * 0.5, cy + 39);
      this._drawFocusOutline(ctx, 'crew_signin', 28, cy, CANVAS_W - 56, 78, 20, '#5effb2');
      this._registerHitbox('crew_signin', 28, cy, CANVAS_W - 56, 78, () => {
        this.onMultiplayerCommand('signin');
        this.dirty = true;
      });
      cy += 94;
    }

    // Reconnect button
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 70, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Reconnect to Global Server', CANVAS_W * 0.5, cy + 35);
    this._drawFocusOutline(ctx, 'crew_retry', 28, cy, CANVAS_W - 56, 70, 18, wp.accent);
    this._registerHitbox('crew_retry', 28, cy, CANVAS_W - 56, 70, () => {
      this.onMultiplayerCommand('retry');
      this.dirty = true;
    });
    cy += 84;

    // Silver Ring Race quick launch
    this._roundRect(ctx, 28, cy, CANVAS_W - 56, 70, 18);
    ctx.fillStyle = 'rgba(255, 206, 92, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 206, 92, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Silver Ring Circuit Race', CANVAS_W * 0.5, cy + 35);
    this._drawFocusOutline(ctx, 'crew_race', 28, cy, CANVAS_W - 56, 70, 18, '#ffd466');
    this._registerHitbox('crew_race', 28, cy, CANVAS_W - 56, 70, () => {
      this.onMultiplayerCommand('race');
      this.onClosePhone();
    });
    cy += 90;

    // Active Remote Drivers
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8daf5';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(`ONLINE DRIVERS (${mp.peers?.length || 0})`, 32, cy + 12);
    cy += 34;

    const peers = Array.isArray(mp.peers) ? mp.peers : [];
    if (peers.length === 0) {
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, 118, 20);
      ctx.fillStyle = 'rgba(18, 24, 42, 0.85)';
      ctx.fill();
      ctx.fillStyle = 'rgba(205, 220, 245, 0.78)';
      ctx.font = '600 19px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No other drivers online yet.', CANVAS_W * 0.5, cy + 46);
      ctx.fillStyle = wp.accent;
      ctx.font = '500 16px Inter, system-ui, sans-serif';
      ctx.fillText('Anyone who enters 3D Drive joins here automatically!', CANVAS_W * 0.5, cy + 78);
      cy += 134;
    } else {
      peers.forEach((p, idx) => {
        const ph = 98;
        this._roundRect(ctx, 28, cy, CANVAS_W - 56, ph, 20);
        ctx.fillStyle = 'rgba(18, 24, 42, 0.92)';
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 22px Inter, system-ui, sans-serif';
        ctx.fillText(String(p.name || 'Driver').slice(0, 18), 48, cy + 36);

        ctx.fillStyle = p.webrtcConnected ? '#5effb2' : wp.accent;
        ctx.font = '600 17px Inter, system-ui, sans-serif';
        const stateTag = p.isOnFoot ? 'On Foot' : 'Driving';
        ctx.fillText(`${stateTag} · ${Math.max(1, Math.round(p.dist || 0))}m away`, 48, cy + 68);

        // Warp / Meet button
        this._roundRect(ctx, CANVAS_W - 170, cy + 20, 124, 58, 16);
        ctx.fillStyle = '#147a94';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 19px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Warp', CANVAS_W - 108, cy + 50);

        const id = `crew_warp_${idx}`;
        this._drawFocusOutline(ctx, id, 28, cy, CANVAS_W - 56, ph, 20, '#5effb2');
        this._registerHitbox(id, 28, cy, CANVAS_W - 56, ph, () => {
          this.onMultiplayerCommand('warp', p.id);
          this.onClosePhone();
        });
        cy += ph + 14;
      });
    }

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  _renderRideShareApp(ctx, wp) {
    const rs = this.getRideShareState?.() || { state: 'idle' };
    const mapData = this.getMapData?.() || { playerX: 0, playerZ: 0, pois: [] };
    const pois = Array.isArray(mapData.pois) ? mapData.pois : [];
    const px = Number(mapData.playerX) || 0;
    const pz = Number(mapData.playerZ) || 0;

    let subHead = 'Pick a drop-off destination';
    if (rs.state === 'enroute_pickup') subHead = `Driver ${rs.distToPlayer || 0}m away`;
    else if (rs.state === 'waiting_pickup') subHead = 'Driver waiting outside · Press [E]';
    else if (rs.state === 'enroute_dest') subHead = `${rs.distToDest || 0}m to ${rs.destination?.label || 'Dest'}`;

    this._drawAppHeader(ctx, 'RideShare', subHead, wp);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 158, CANVAS_W, CANVAS_H - 274);
    ctx.clip();

    let cy = 178 - this.scrollY;

    // Active ride status card
    if (rs.state && rs.state !== 'idle' && rs.state !== 'departing') {
      const cardH = 166;
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, cardH, 22);
      ctx.fillStyle = 'rgba(10, 44, 48, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#3cf2d6';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#5effd8';
      ctx.font = '800 15px Inter, system-ui, sans-serif';
      const statusLabel = rs.state === 'waiting_pickup'
        ? 'CHAUFFEUR AT CURB · WALK UP & PRESS [E]'
        : (rs.state === 'enroute_dest' ? 'EN ROUTE TO DESTINATION' : 'DISPATCHED · APPROACHING PICKUP');
      ctx.fillText(statusLabel, 48, cy + 32);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px Inter, system-ui, sans-serif';
      ctx.fillText(String(rs.destination?.label || 'City Destination').slice(0, 26), 48, cy + 68);

      ctx.fillStyle = 'rgba(210, 232, 245, 0.82)';
      ctx.font = '600 17px Inter, system-ui, sans-serif';
      const infoTxt = rs.state === 'enroute_dest'
        ? `${rs.driverName || 'Devon'} · ${rs.distToDest || 0}m left · [G] Step Out`
        : `${rs.driverName || 'Devon'} · ${rs.distToPlayer || 0}m · Fare $${rs.fare || 12}`;
      ctx.fillText(infoTxt, 48, cy + 100);

      // Cancel / Step Out action button
      this._roundRect(ctx, 48, cy + 116, 200, 38, 12);
      ctx.fillStyle = 'rgba(255, 75, 102, 0.25)';
      ctx.fill();
      ctx.fillStyle = '#ff9cab';
      ctx.font = '700 16px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(rs.state === 'enroute_dest' ? 'Exit Ride Now' : 'Cancel Ride', 148, cy + 135);
      this._drawFocusOutline(ctx, 'ride_cancel', 48, cy + 116, 200, 38, 12, '#ff6a82');
      this._registerHitbox('ride_cancel', 48, cy + 116, 200, 38, () => {
        this.onCancelRideShare?.();
        this.rideNotice = 'RideShare cancelled.';
        this.rideNoticeOk = true;
        this.rideNoticeUntil = performance.now() + 2600;
        this.dirty = true;
      });

      cy += cardH + 18;
    }

    // Metro Bus 04 Flat-Fare Transit Quick Card
    const busSnap = this.getBusState?.() || null;
    if (busSnap && Array.isArray(busSnap.stops) && busSnap.stops.length) {
      const busCardH = 122;
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, busCardH, 20);
      ctx.fillStyle = 'rgba(18, 30, 56, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#ffbf3f';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffbf3f';
      ctx.font = '800 14px Inter, system-ui, sans-serif';
      ctx.fillText('METRO BUS 04 · $2.00 FLAT FARE', 46, cy + 28);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      const busLine = busSnap.isRiding
        ? `Riding -> ${busSnap.destStop?.name || 'City Loop'}`
        : `Nearest Stop: ${busSnap.nearStop?.name || 'Westside'} (${busSnap.nearStopDist}m)`;
      ctx.fillText(busLine.slice(0, 32), 46, cy + 62);

      ctx.fillStyle = 'rgba(205, 224, 248, 0.78)';
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText(
        busSnap.isRiding
          ? `${busSnap.distToDest}m left · [C] View · [G] Step Off`
          : `Next Bus ~${busSnap.nextBusEta}s · Press [E] at shelter to board`,
        46,
        cy + 94
      );

      if (!busSnap.isRiding) {
        this._roundRect(ctx, CANVAS_W - 158, cy + 32, 114, 58, 14);
        ctx.fillStyle = '#d99316';
        ctx.fill();
        ctx.fillStyle = '#0b111e';
        ctx.font = '800 16px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Hail Bus', CANVAS_W - 101, cy + 62);
        this._drawFocusOutline(ctx, 'bus_hail_btn', CANVAS_W - 158, cy + 32, 114, 58, 14, '#ffbf3f');
        this._registerHitbox('bus_hail_btn', CANVAS_W - 158, cy + 32, 114, 58, () => {
          const res = this.onHailMetroBus?.(busSnap.nearStopIndex);
          this.rideNotice = res?.message || 'Metro Bus 04 dispatched to nearest shelter!';
          this.rideNoticeOk = true;
          this.rideNoticeUntil = performance.now() + 3400;
          this._playUiTone('notify');
          this.dirty = true;
        });
      }
      cy += busCardH + 16;
    }

    if (this.rideNotice && performance.now() < this.rideNoticeUntil) {
      ctx.textAlign = 'left';
      ctx.fillStyle = this.rideNoticeOk ? '#5effb2' : '#ff8a9c';
      ctx.font = '700 16px Inter, system-ui, sans-serif';
      ctx.fillText(this.rideNotice.slice(0, 44), 32, cy + 14);
      cy += 34;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8daf5';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText('DESTINATIONS · TAP TO ORDER CAR', 32, cy + 12);
    cy += 36;

    pois.forEach((poi, idx) => {
      const dist = Math.round(Math.hypot((poi.x || 0) - px, (poi.z || 0) - pz));
      const fare = Math.max(8, Math.min(36, Math.round(7 + (dist / 1000) * 22)));
      const rowH = 98;
      this._roundRect(ctx, 28, cy, CANVAS_W - 56, rowH, 20);
      ctx.fillStyle = 'rgba(18, 24, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(54, cy + 49, 10, 0, Math.PI * 2);
      ctx.fillStyle = poi.color || '#3cf2d6';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px Inter, system-ui, sans-serif';
      ctx.fillText(String(poi.label || 'Destination').slice(0, 21), 78, cy + 36);

      ctx.fillStyle = 'rgba(195, 214, 242, 0.72)';
      ctx.font = '500 16px Inter, system-ui, sans-serif';
      ctx.fillText(`${poi.category || 'City'} · ${dist}m`, 78, cy + 68);

      // Order button pill
      this._roundRect(ctx, CANVAS_W - 166, cy + 22, 120, 54, 15);
      ctx.fillStyle = dist < 16 ? 'rgba(255,255,255,0.08)' : '#0f8c7e';
      ctx.fill();
      ctx.fillStyle = dist < 16 ? 'rgba(200,215,235,0.5)' : '#ffffff';
      ctx.font = '800 18px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dist < 16 ? 'Here' : `Go $${fare}`, CANVAS_W - 106, cy + 49);

      const id = `ride_poi_${idx}`;
      this._drawFocusOutline(ctx, id, 28, cy, CANVAS_W - 56, rowH, 20, '#3cf2d6');
      this._registerHitbox(id, 28, cy, CANVAS_W - 56, rowH, () => {
        const res = this.onRequestRideShare?.(poi);
        if (res?.ok) {
          this.rideNotice = `Ride ordered ($${res.fare}) · Devon on the way!`;
          this.rideNoticeOk = true;
          this._playUiTone('notify');
        } else {
          this.rideNotice = res?.message || 'Could not order ride.';
          this.rideNoticeOk = false;
          this._playUiTone('back');
        }
        this.rideNoticeUntil = performance.now() + 3400;
        this.dirty = true;
      });

      cy += rowH + 14;
    });

    this.maxScrollY = Math.max(0, (cy + this.scrollY) - (CANVAS_H - 124));
    ctx.restore();
  }

  dispose() {
    this.disposed = true;
    this.pendingTimers.forEach((id) => clearTimeout(id));
    this.pendingTimers = [];
    if (this.phoneGroup?.parent) {
      this.phoneGroup.parent.remove(this.phoneGroup);
    }
    this.phoneGroup?.traverse?.((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    if (this.screenTexture) {
      this.screenTexture.dispose();
      this.screenTexture = null;
    }
    this.phoneGroup = null;
    this.screenMesh = null;
    this.screenMat = null;
  }
}
