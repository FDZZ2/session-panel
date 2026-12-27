'use strict';
// Modern cutaway pixel-art office scene.
// Pure layout in plan(); cached static background + lightweight animated paint().
const Office = (() => {
  // Hue-shifted warm palette ramps (calmer than the characters).
  const PAL = {
    light: {
      wallTop: '#e3e8df', wallMid: '#d8e0d5', wallLow: '#cbd5c8', wallLine: '#bcc8b9',
      soffit: '#4d5b55', soffitL: '#65756e', soffitD: '#35413c',
      planks: ['#d4b28a', '#cfa97f', '#cba67c'], seam: '#c09c74',
      floorGradA: 'rgba(255,248,228,0.14)', floorGradB: 'rgba(92,58,28,0.10)',
      sunBeam: 'rgba(255,248,214,0.22)', sunBeam2: 'rgba(255,248,214,0.12)',
      ao: 'rgba(34,26,20,0.18)', aoSoft: 'rgba(34,26,20,0.08)', shade: 'rgba(30,22,16,0.18)',
      mullion: '#3a4748', mullionL: '#5c6c6e', mullionD: '#242f30',
      glassLine: 'rgba(255,255,255,0.10)',
      skyTop: '#6cb0d8', skyMid: '#9cd0eb', skyLow: '#cde6f2', cloud: '#f8fbfa', cloudS: '#d2e5ee',
      cityFar: '#8fb5bf', cityMid: '#7299a6', cityNear: '#577c8c', cityWin: '#eef6f8',
      frame: '#604535', sill: '#eee9df', sillS: '#b6aea0',
      wood: ['#543623', '#6e472e', '#8b5c3c', '#a8754f', '#c29067', '#d6aa82'],
      oak: ['#8d6c49', '#a9855d', '#c19e74', '#d5b68f'],
      teal: ['#193b3f', '#26585c', '#367378', '#4b8e91', '#69a7a8'],
      terra: ['#6c2f24', '#944333', '#b85c47', '#d17860', '#e3a28d'],
      cream: ['#bfb4a0', '#dad0be', '#ede5d6', '#f9f4ea'],
      sage: ['#24462c', '#36633e', '#4c8052', '#699f68', '#8dbe84'],
      metal: ['#313e45', '#4c5c64', '#697c84', '#899ba3', '#aebdc4'],
      rug: ['#7c3629', '#a64d3b', '#c2654f', '#d8886e', '#ece2d4'],
      waitRug: ['#9e6305', '#d48d0d', '#ffb524', '#ffd066', '#ffe4a3'],
      brass: ['#7a5518', '#b08228', '#d9aa40', '#f0d480'],
      lampCore: 'rgba(255,232,168,0.28)', lampMid: 'rgba(255,222,140,0.11)', lampRim: '#ffe8a8',
      paper: '#faf5ec', paperS: '#dbd1be', screen: '#21333b',
      chart1: '#4aa0a3', chart2: '#d46f57', chart3: '#e0ac38',
      fridge: '#d8dfdd', fridgeL: '#f0f4f2', fridgeS: '#9ca8a6', water: '#91cde6', waterL: '#d2eef8', led: '#e05d3c', ledOk: '#4da866',
    },
    dark: {
      wallTop: '#162026', wallMid: '#1c2930', wallLow: '#213038', wallLine: '#141e24',
      soffit: '#151f24', soffitL: '#2a3a42', soffitD: '#0b1114',
      planks: ['#4c392b', '#493629', '#453326'], seam: '#3d2d21',
      floorGradA: 'rgba(255,212,140,0.06)', floorGradB: 'rgba(0,0,0,0.22)',
      sunBeam: 'rgba(255,194,102,0.16)', sunBeam2: 'rgba(255,194,102,0.08)',
      ao: 'rgba(0,0,0,0.34)', aoSoft: 'rgba(0,0,0,0.18)', shade: 'rgba(0,0,0,0.34)',
      mullion: '#141d21', mullionL: '#32424a', mullionD: '#0b1013',
      glassLine: 'rgba(255,255,255,0.10)',
      skyTop: '#0a1224', skyMid: '#12203e', skyLow: '#1e325a', cloud: '#e2ddc0', cloudS: '#9ea5b8',
      cityFar: '#162742', cityMid: '#101d35', cityNear: '#0b1426', cityWin: '#f0cb78',
      frame: '#2d221c', sill: '#464e4f', sillS: '#1d2224',
      wood: ['#261912', '#3a261a', '#523625', '#6b4831', '#845b40', '#9c7153'],
      oak: ['#473527', '#5c4533', '#73563f', '#8a684d'],
      teal: ['#0d2428', '#183c40', '#25555a', '#356f74', '#4e8a8e'],
      terra: ['#3b1913', '#5c281e', '#78372b', '#964b3b', '#b56854'],
      cream: ['#6e675c', '#8c8375', '#aa9f90', '#cbc0b0'],
      sage: ['#14281a', '#213e28', '#305737', '#437048', '#5c8c5e'],
      metal: ['#151c20', '#263036', '#3d4c54', '#586973', '#778992'],
      rug: ['#3f1c15', '#5e2a20', '#78392c', '#944f3e', '#a89c8d'],
      waitRug: ['#704504', '#a36a0b', '#d9951a', '#edb13d', '#fad06e'],
      brass: ['#4d3612', '#75541c', '#a3782a', '#cca04c'],
      lampCore: 'rgba(255,196,104,0.30)', lampMid: 'rgba(255,180,82,0.12)', lampRim: '#ffd88a',
      paper: '#cfc7b6', paperS: '#9e9584', screen: '#14252d',
      chart1: '#4aa8ac', chart2: '#d96e54', chart3: '#e8b546',
      fridge: '#606d70', fridgeL: '#7e8c90', fridgeS: '#3d484b', water: '#3d7994', waterL: '#67a4bf', led: '#e05b3c', ledOk: '#4ba360',
    },
  };

  // Warm, distinct theme colors for every room type.
  const ROOM_THEMES = {
    ledger:    { wall: '#d5ead2', wain: '#b4d0b0', floor: '#a8bfa5', rug: '#6a9c6f' },
    blueprint: { wall: '#cce0f4', wain: '#a6c0de', floor: '#9eb6cf', rug: '#537ea8' },
    web:       { wall: '#cee9f4', wain: '#a5cce0', floor: '#9dc0d1', rug: '#4e91ad' },
    trophy:    { wall: '#f5eac6', wain: '#dbc994', floor: '#ccb989', rug: '#c49d46' },
    monitor:   { wall: '#caeade', wain: '#a0cfc0', floor: '#98c2b4', rug: '#479c87' },
    library:   { wall: '#e0d4f0', wain: '#beaed6', floor: '#b4a5cc', rug: '#8165a6' },
    drafting:  { wall: '#f5dad0', wain: '#dab3a4', floor: '#cca799', rug: '#c47962' },
    house:     { wall: '#f5dae2', wain: '#dab1be', floor: '#cca6b3', rug: '#b87285' },
    map:       { wall: '#f0e5c6', wain: '#d1c198', floor: '#c4b48f', rug: '#b59457' },
    plain:     { wall: '#d5e3dc', wain: '#b4c9be', floor: '#a8bcb2', rug: '#6d9483' },
    space:     { wall: '#1d2952', wain: '#151e3d', floor: '#253363', rug: '#3b4e8a', night: true },
    clock:     { wall: '#f2e6cf', wain: '#7a5236', floor: '#966d4a', rug: '#3a6e6b', boss: true },
  };

  let bgCanvas = null, sprite = null; // made with the first drawing
  let bgKey = '';

  const ri = (n) => Math.round(n), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const hash = (a, b) => (((a * 374761393 + b * 668265263) ^ (a * 1274126177)) >>> 0) / 4294967295;
  const rect = (ctx, col, x, y, w, h) => { const rw = ri(w), rh = ri(h); if (rw > 0 && rh > 0) { ctx.fillStyle = col; ctx.fillRect(ri(x), ri(y), rw, rh); } };
  const box = (ctx, border, fill, x, y, w, h) => { rect(ctx, border, x, y, w, h); rect(ctx, fill, x + 1, y + 1, w - 2, h - 2); };
  const shadow = (ctx, col, x, y, w, h) => { rect(ctx, col, x + 1, y, w - 2, h); rect(ctx, col, x, y + 1, w, Math.max(1, h - 2)); };

  function gradV(ctx, x, y, w, h, stops) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    for (const [t, col] of stops) g.addColorStop(t, col);
    ctx.fillStyle = g; ctx.fillRect(ri(x), ri(y), ri(w), ri(h));
  }
  function radialPool(ctx, cx, cy, rx, ry, colInner, colOuter) {
    ctx.save(); ctx.translate(ri(cx), ri(cy)); ctx.scale(1, ry / Math.max(1, rx));
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, colInner); g.addColorStop(0.55, colOuter); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function mulHex(hex, m) {
    const r = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * m)));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * m)));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * m)));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  function roomPalette(rm, dark) {
    const t = ROOM_THEMES[rm.type] || ROOM_THEMES.plain;
    let wall = t.wall, wain = t.wain, fl = t.floor, rug = t.rug;
    if (dark && !t.night) {
      wall = mulHex(wall, 0.34); wain = mulHex(wain, 0.32); fl = mulHex(fl, 0.32); rug = mulHex(rug, 0.42);
    }
    if (!rm.occupied) {
      const f = dark ? 0.62 : 0.65;
      wall = mulHex(wall, f); wain = mulHex(wain, f); fl = mulHex(fl, f); rug = mulHex(rug, f);
    }
    return { wall, wain, floor: fl, rug, night: Boolean(t.night) };
  }

  // Pure layout solver (keeps character positions identical to approved review layout).
  function plan(chats, W, H, foot) {
    const phone = W < 260, floor = ri(H * (phone ? 0.37 : 0.42)), base = ri(H - foot);
    const by = (s) => chats.filter((c) => c.state === s && !c.boss), waitList = chats.filter((c) => c.state === 'waiting');
    const boss = chats.find((c) => c.boss), workers = by('working');

    const pad = phone ? 4 : 8, wallT = 3, availW = Math.max(60, W - pad * 2);
    const targetRooms = phone ? 2 : Math.max(2, Math.round(availW / 96)), maxRooms = Math.max(1, Math.floor((availW - wallT) / 56));
    const roomCount = Math.min(maxRooms, Math.max(targetRooms, Math.min(workers.length, maxRooms)));
    const innerTotal = availW - wallT * (roomCount + 1), baseW = Math.floor(innerTotal / roomCount);
    const restW = roomCount > 1 ? Math.floor((innerTotal - baseW) / (roomCount - 1)) : innerTotal;
    const roomH = clamp(floor - 62, 54, 86), roomY = floor - roomH;
    const emptyTypes = ['library', 'plain', 'ledger', 'drafting', 'map', 'web'], rooms = [];
    for (let i = 0, rx = pad + wallT; i < roomCount; i++) {
      const w = i === 0 && roomCount > 1 ? baseW : (i === roomCount - 1 ? pad + availW - wallT - rx : restW);
      const c = i < workers.length ? workers[i] : null;
      const type = c && c.look && c.look.room ? c.look.room : (i === 0 ? 'clock' : emptyTypes[(i - 1) % emptyTypes.length]);
      const plate = c && c.look && c.look.kind === 'project' && Gear.COLORS[c.look.color] ? Gear.COLORS[c.look.color].main : null;
      rooms.push({ i, x: rx, y: roomY, w: Math.max(40, w), h: roomH, occupied: Boolean(c), c, type, plate, doorRight: i % 2 === 0 });
      rx += w + wallT;
    }

    const out = [];
    for (const rm of rooms) if (rm.c) out.push({ c: rm.c, x: ri(rm.x + rm.w / 2) - 20, y: floor - 39, z: 1, room: { x: rm.x, y: rm.y, w: rm.w, h: rm.h }, tag: { x: ri(rm.x + rm.w / 2), y: floor - 2 } });

    const big = Math.min(3, waitList.length);
    const span = big ? Math.min(phone ? 88 : 112, Math.floor((W - (phone ? 24 : 20)) / big)) : 104, rugW = big ? span * big + 12 : 0;
    const from = big ? ri(clamp((phone ? W / 2 : W * 0.66) - (span * big) / 2, 8, W - span * big - 8)) : ri(W * 0.66);
    const waitY = ri(Math.min(base - 75, Math.max(base - 78, floor + 46)));
    waitList.slice(0, 3).forEach((c, i) => out.push({ c, x: ri(from + span * i + span / 2 - 40), y: waitY, z: 2 }));

    const showSofa = !phone || big === 0, sofaW = phone ? Math.min(82, W - 24) : (W < 360 ? 78 : 88);
    const sofaX = phone ? ri((W - sofaW) / 2) : (W < 320 ? 12 : 22), sofaY = floor + (phone ? 12 : 14);
    const sofa = showSofa ? { x: sofaX, y: sofaY, w: sofaW, h: 28 } : null;
    const idle = by('idle'), seated = showSofa ? idle.slice(0, 2) : [];
    const sofaXs = seated.length === 1 ? [sofaX + ri(sofaW / 2 - 20)] : [sofaX + 5, sofaX + sofaW - 45];
    seated.forEach((c, i) => out.push({ c, x: sofaXs[i], y: sofaY - 12, z: 1, sit: true, tag: { x: sofaXs[i] + 20, y: sofaY + 26 } }));

    const leftEdge = big ? Math.max(sofaX + sofaW + 16, from - 14) : Math.min(200, W - 120);
    const loungeRug = showSofa ? { x: Math.max(6, sofaX - 10), y: sofaY + 30, w: clamp(leftEdge - Math.max(6, sofaX - 10), sofaW + 12, phone ? W - 16 : 196), h: clamp(base - (sofaY + 30) - 10, 34, 52) } : null;
    // The BOSS has no room: it sits at a big desk in the middle of the floor, where it can see everybody.
    const chief = boss ? (loungeRug && !phone ? { x: ri(loungeRug.x + loungeRug.w / 2) - 20, y: Math.min(sofaY + 25, base - 48) } : { x: big ? 16 : ri(W / 2) - 20, y: big ? floor - 1 + clamp(waitY - floor - 74, 0, 4) : floor + 40 }) : null; // below the tag of the room, if there is space above the bubbles
    const byChief = (x, y) => chief && Math.abs(x - chief.x) < 46 && Math.abs(y - chief.y) < 34;
    if (chief && boss.state !== 'waiting') out.push({ c: boss, ...chief, z: 1, chief: true, tag: { x: chief.x + 20, y: chief.y + 35 } });
    const table = loungeRug && !phone && !chief ? { x: ri(sofaX + sofaW / 2 - 22), y: sofaY + 35, w: 44, h: 14 } : null;

    // More people working than rooms: the others work at a desk on the floor, before those who only rest.
    const overflow = workers.slice(roomCount), atDesk = new Set(overflow);
    const rest = phone && big ? overflow : [...overflow, ...by('done'), ...idle.slice(seated.length)], anchors = [];
    let places = 4;
    if (phone && big) {
      if (waitY - 28 >= floor + 42) for (let i = 0; i < 4; i++) anchors.push({ x: 8 + i * 44, y: floor + 2 });
    } else if (phone) {
      for (let i = 0; i < 4; i++) anchors.push({ x: 12 + i * 38, y: floor + 44 + (i % 2) * 8 });
    } else {
      const fLow = Math.min(base - 42, sofaY + 50), fMid = Math.min(base - 44, sofaY + 36), fRight = Math.min(base - 46, sofaY + 32);
      const waitBox = big ? { x: from - 10, y: waitY - 12, w: span * big + 20, h: 90 } : null;
      const rightCoffee = (!big || W - (from + span * big) >= 62) ? { x: W - (W >= 500 ? 100 : 70), y: floor + 8, w: W >= 500 ? 96 : 66, h: 40 } : null;
      for (const [ax, ay] of [[sofaX + sofaW + 8, fMid], [Math.max(4, sofaX - 18), fLow - 2], [sofaX + sofaW + 46, fLow + 2], [sofaX + 18, fLow + 4], [W - 146, fRight], [W - 102, fLow - 4], [W - 188, fLow + 2], [W - 230, fRight + 4], [W - 60, fLow]]) {
        const cx = ri(clamp(ax, 4, W - 44)), cy = ri(clamp(ay, floor + 10, base - 42));
        if (waitBox && cx + 36 > waitBox.x && cx + 4 < waitBox.x + waitBox.w && cy + 36 > waitBox.y) continue;
        if (rightCoffee && cx + 34 > rightCoffee.x && cy < rightCoffee.y + rightCoffee.h && cy + 36 > rightCoffee.y) continue;
        if (sofa && cx + 34 > sofa.x + 2 && cx + 6 < sofa.x + sofa.w - 2 && cy < sofa.y + sofa.h - 4 && cy + 20 > sofa.y) continue;
        if (table && cx + 32 > table.x && cx + 8 < table.x + table.w && cy + 36 > table.y && cy + 16 < table.y + table.h) continue;
        if (byChief(cx, cy)) continue;
        if (anchors.some((a) => Math.abs(a.x - cx) < 34 && Math.abs(a.y - cy) < 22)) continue;
        anchors.push({ x: cx, y: cy });
      }
      places = anchors.length;
      for (let sx = 10; anchors.length < rest.length && sx < W - 44; sx += 40) if (!(waitBox && sx + 36 > waitBox.x && sx + 4 < waitBox.x + waitBox.w)) anchors.push({ x: sx, y: ri(clamp(fLow, floor + 10, base - 42)) });
    }
    const free = anchors.filter((a) => !byChief(a.x, a.y));
    // Everybody keeps a fixed place, unless they do not all fit: then the latest ones go first and the others are only on the list.
    if (rest.length > places) rest.sort((a, b) => atDesk.has(b) - atDesk.has(a) || (b.ts || 0) - (a.ts || 0));
    rest.forEach((c, i) => { if (free[i]) out.push({ c, x: ri(free[i].x), y: ri(free[i].y), z: 1, ...(atDesk.has(c) ? { desk: true } : {}), tag: { x: ri(free[i].x + 20), y: ri(free[i].y + 38) } }); });

    const rugEnd = big ? from + span * big + 6 : 0, rightGap = big ? W - rugEnd : 999;
    const coffeeCorner = !phone && rightGap >= 62 ? { x: W - (W >= 500 ? 96 : 64), y: floor + 10, w: W >= 500 ? 52 : 48, fridge: W >= 500, slim: false }
      : (!phone && rightGap >= 28 ? { x: W - 34, y: floor + 12, w: 28, fridge: false, slim: true } : null);
    const winX = Math.max(ri(W * 0.65), 160), winW = W >= 260 ? W - winX - (W >= 420 ? 54 : 14) : 0, winH = Math.min(48, Math.max(28, roomY - 16));
    const windowBox = W >= 260 && winW >= 58 && winH >= 26 ? { x: winX, y: ri((roomY - winH) / 2) - 1, w: winW, h: winH } : null;
    const wallClock = W >= 420 && windowBox ? { x: windowBox.x + windowBox.w + 18, y: windowBox.y + ri(windowBox.h / 2) - 10 } : null;
    const rug = big ? { x: from - 6, y: waitY + 56, w: rugW, h: 18 } : null;
    const planKey = [W, H, chief ? 1 : 0, floor, base, big, from, span, roomCount, roomY, roomH, rooms.map((r) => `${r.w}${r.occupied ? 1 : 0}${r.type}${r.plate || ''}`).join(','), sofa ? `${sofa.x},${sofa.y},${sofa.w}` : 'n', coffeeCorner ? `${coffeeCorner.x},${coffeeCorner.w},${coffeeCorner.slim ? 1 : 0}` : 'n', windowBox ? `${windowBox.x},${windowBox.y},${windowBox.w},${windowBox.h}` : 'n'].join('|');
    // With too many people for the space, the ones that would overlap stay only in the list of chats.
    const touch = (a, b) => a.x + 10 * a.z < b.x + 30 * b.z && b.x + 10 * b.z < a.x + 30 * a.z && a.y + 14 * a.z < b.y + 33 * b.z && b.y + 14 * b.z < a.y + 33 * a.z;
    const fixed = (o) => o.room || o.chief || o.z === 2, placed = out.filter(fixed);
    const loose = out.filter((x) => !fixed(x));
    for (const o of [...loose.filter((x) => x.desk), ...loose.filter((x) => x.sit), ...loose.filter((x) => !x.desk && !x.sit)]) {
      if (placed.some((x) => touch(x, o))) out.splice(out.indexOf(o), 1); else placed.push(o);
    }
    return { floor, base, phone, out, span, from, wait: big, waitY, rug, rooms, roomY, roomH, sofa, loungeRug, table, chief, coffeeCorner, windowBox, wallClock, planKey };
  }

  // ---------- Static Background Drawing ----------

  function drawWall(ctx, W, p, c) {
    gradV(ctx, 0, 0, W, p.floor, [[0, c.wallTop], [0.55, c.wallMid], [1, c.wallLow]]);
    ctx.fillStyle = c.wallLine; ctx.globalAlpha = 0.20;
    for (let x = 32; x < W; x += 48) ctx.fillRect(x, 0, 1, p.roomY);
    ctx.globalAlpha = 1; rect(ctx, c.aoSoft, 0, 0, W, 2);
    if (p.windowBox) {
      const w = p.windowBox;
      rect(ctx, c.ao, w.x + 2, w.y + 3, w.w, w.h + 2); box(ctx, c.mullionD, c.mullion, w.x, w.y, w.w, w.h);
      rect(ctx, c.mullionL, w.x + 1, w.y + 1, w.w - 2, 1); rect(ctx, c.sillS, w.x - 3, w.y + w.h, w.w + 6, 3); rect(ctx, c.sill, w.x - 3, w.y + w.h - 1, w.w + 6, 2);
      const px = w.x + w.w - 11, py = w.y + w.h - 5;
      rect(ctx, c.terra[0], px, py, 6, 4); rect(ctx, c.terra[2], px + 1, py, 4, 3); rect(ctx, c.terra[3], px + 1, py, 4, 1);
      rect(ctx, c.sage[2], px, py - 3, 2, 3); rect(ctx, c.sage[3], px + 2, py - 4, 2, 4); rect(ctx, c.sage[2], px + 4, py - 2, 2, 2);
    }
    if (p.wallClock) {
      const k = p.wallClock; rect(ctx, c.ao, k.x + 1, k.y + 2, 20, 20);
      rect(ctx, c.frame, k.x + 3, k.y, 14, 20); rect(ctx, c.frame, k.x, k.y + 3, 20, 14); rect(ctx, c.frame, k.x + 1, k.y + 1, 18, 18);
      rect(ctx, c.cream[3], k.x + 3, k.y + 3, 14, 14); rect(ctx, c.cream[2], k.x + 2, k.y + 5, 16, 10); rect(ctx, c.cream[2], k.x + 5, k.y + 2, 10, 16);
      rect(ctx, c.metal[2], k.x + 9, k.y + 3, 2, 1); rect(ctx, c.metal[2], k.x + 9, k.y + 16, 2, 1); rect(ctx, c.metal[2], k.x + 3, k.y + 9, 1, 2); rect(ctx, c.metal[2], k.x + 16, k.y + 9, 1, 2);
    } else if (p.windowBox && W - (p.windowBox.x + p.windowBox.w) >= 22) {
      const fx = p.windowBox.x + p.windowBox.w + 4, fy = p.windowBox.y + 6;
      rect(ctx, c.ao, fx + 1, fy + 1, 12, 16); box(ctx, c.frame, c.cream[3], fx, fy, 12, 16);
      rect(ctx, c.teal[2], fx + 2, fy + 2, 8, 6); rect(ctx, c.terra[2], fx + 2, fy + 9, 5, 5); rect(ctx, c.brass[2], fx + 8, fy + 9, 2, 5);
    }
  }

  // Smooth long-plank wood parquet seen from above (rare staggered end joints, no bevels).
  function drawFloor(ctx, W, H, p, c, dark) {
    const F = p.floor;
    for (let y = F, row = 0; y < H; row++) {
      const prog = clamp((y - F) / Math.max(1, H - F), 0, 1), ph = ri(7 + prog * 4);
      const step = ri(92 + prog * 68), off = (row * 67 + (row % 3) * 31) % step;
      rect(ctx, c.planks[row % c.planks.length], 0, y, W, ph);
      for (let x = -off; x < W; x += step) {
        const idx = Math.floor(hash(x + 19, row * 7) * c.planks.length) % c.planks.length;
        rect(ctx, c.planks[idx], x + 1, y, step - 1, ph - 1);
        rect(ctx, c.seam, x, y, 1, ph);
      }
      rect(ctx, c.seam, 0, y + ph - 1, W, 1);
      y += ph;
    }
    // Single smooth vertical gradient (lighter near rooms, deeper in foreground).
    gradV(ctx, 0, F, W, H - F, [[0, c.floorGradA], [0.5, 'rgba(0,0,0,0)'], [1, c.floorGradB]]);
    // Two large soft slanted daylight patches (dark mode: warm floor lamp pools).
    if (!dark && p.windowBox) {
      const wx = p.windowBox.x;
      for (const [ox, wTop, wBot, col] of [[wx - 18, 86, 130, c.sunBeam], [wx + 48, 52, 86, c.sunBeam2]]) {
        const g = ctx.createLinearGradient(ox, F, ox - 58, H);
        g.addColorStop(0, col); g.addColorStop(0.68, col.replace(/[\d.]+\)$/, '0.06)')); g.addColorStop(1, 'rgba(255,248,214,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ox, F); ctx.lineTo(ox + wTop, F); ctx.lineTo(ox + wBot - 68, H); ctx.lineTo(ox - 68, H); ctx.closePath(); ctx.fill();
      }
    } else if (dark) {
      for (const rm of p.rooms) if (rm.occupied) radialPool(ctx, rm.x + rm.w * 0.5, F + 8, rm.w * 0.42, 26, c.lampCore, c.lampMid);
      if (p.sofa) radialPool(ctx, Math.max(12, p.sofa.x - 8), p.sofa.y + 18, 66, 48, c.sunBeam, c.sunBeam2);
      if (p.coffeeCorner) radialPool(ctx, p.coffeeCorner.x + p.coffeeCorner.w * 0.5, p.coffeeCorner.y + 22, 54, 38, c.sunBeam, c.sunBeam2);
    }
    gradV(ctx, 0, F, W, 12, [[0, c.ao], [0.45, c.aoSoft], [1, 'rgba(0,0,0,0)']]);
    rect(ctx, c.mullionD, 0, F - 1, W, 2);
  }

  function drawPlant(ctx, x, footY, kind, c, skipTop) {
    shadow(ctx, c.shade, x - 2, footY - 1, 16, 3);
    rect(ctx, c.terra[0], x + 1, footY - 2, 10, 2); rect(ctx, c.terra[0], x + 2, footY - 11, 8, 9);
    rect(ctx, c.terra[2], x + 3, footY - 10, 6, 8); rect(ctx, c.terra[3], x + 3, footY - 10, 2, 7);
    rect(ctx, c.terra[1], x + 8, footY - 10, 1, 8); rect(ctx, c.terra[0], x + 1, footY - 12, 10, 3);
    rect(ctx, c.terra[2], x + 2, footY - 11, 8, 1); rect(ctx, c.terra[4], x + 2, footY - 11, 3, 1);
    if (skipTop) return;
    if (kind === 'snake') {
      for (const [bx, bh, bw] of [[2, 22, 2], [4, 30, 2], [7, 26, 2], [9, 20, 1]]) { rect(ctx, c.sage[0], x + bx, footY - 12 - bh, bw, bh); rect(ctx, c.sage[2], x + bx, footY - 11 - bh, Math.max(1, bw - 1), bh - 1); rect(ctx, c.sage[4], x + bx, footY - 11 - bh, 1, 4); }
    } else if (kind === 'monstera') {
      rect(ctx, c.wood[0], x + 5, footY - 24, 2, 12);
      for (const [ox, oy, w, h, t] of [[-1, -26, 7, 6, 2], [6, -28, 7, 6, 3], [2, -34, 8, 7, 3], [-3, -20, 6, 5, 1], [7, -21, 7, 5, 2]]) { rect(ctx, c.sage[0], x + ox, footY + oy, w, h); rect(ctx, c.sage[t], x + ox + 1, footY + oy + 1, w - 2, h - 2); rect(ctx, c.sage[4], x + ox + 1, footY + oy + 1, Math.max(1, w - 4), 1); }
    } else if (kind === 'tall') {
      rect(ctx, c.wood[0], x + 5, footY - 40, 2, 28); rect(ctx, c.wood[2], x + 5, footY - 38, 1, 24);
      for (const [ox, oy, w, h, t] of [[-2, -26, 7, 6, 2], [7, -28, 7, 6, 2], [-3, -34, 8, 6, 3], [6, -36, 8, 6, 3], [0, -42, 7, 6, 3], [5, -44, 7, 6, 4], [2, -49, 8, 6, 3]]) { rect(ctx, c.sage[0], x + ox, footY + oy, w, h); rect(ctx, c.sage[t], x + ox + 1, footY + oy + 1, w - 2, h - 2); rect(ctx, c.sage[4], x + ox + 1, footY + oy + 1, Math.max(1, w - 4), 1); }
    } else drawFiddleCrown(ctx, x, footY, 0, c);
  }
  function drawFiddleCrown(ctx, x, footY, sw, c) {
    rect(ctx, c.wood[1], x + 5, footY - 28, 2, 16); rect(ctx, c.wood[2], x + 5, footY - 27, 1, 14);
    for (const [ox, oy, w, h] of [[0, -24, 6, 5], [7, -25, 6, 5], [sw - 1, -31, 7, 6], [6 + sw, -33, 7, 6], [2 + sw, -38, 7, 6]]) { rect(ctx, c.sage[0], x + ox, footY + oy, w, h); rect(ctx, c.sage[2], x + ox + 1, footY + oy + 1, w - 2, h - 2); rect(ctx, c.sage[3], x + ox + 1, footY + oy + 1, w - 3, 1); }
  }
  function drawBooks(ctx, x, y, maxW, h, c, seed) {
    const cols = [c.terra[2], c.teal[3], c.brass[2], c.cream[2], c.sage[2], c.metal[2]];
    for (let bx = x, i = 0; bx < x + maxW - 2; i++) {
      const bw = 2 + (hash(seed, i) > 0.55 ? 1 : 0), bh = ri(h * (0.68 + hash(i, seed) * 0.32));
      rect(ctx, cols[(seed + i * 5) % cols.length], bx, y + h - bh, bw, bh);
      if (bh >= 6) rect(ctx, c.cream[3], bx, y + h - bh + 2, bw, 1);
      bx += bw + 1;
    }
  }
  // Larger desk (~28-34 wide) with big 16x12 monitor showing colored lines + proper office chair.
  function drawRoomWorkstation(ctx, x, fY, w, c, dual, chairSide) {
    const dw = Math.min(34, w), monW = Math.min(16, dw - 6), monH = 12;
    shadow(ctx, c.shade, x, fY - 1, dw, 3);
    rect(ctx, c.metal[0], x + 2, fY - 18, 2, 18); rect(ctx, c.metal[0], x + dw - 4, fY - 18, 2, 18);
    rect(ctx, c.wood[1], x + 3, fY - 15, dw - 6, 6);
    rect(ctx, c.wood[0], x, fY - 21, dw, 4); rect(ctx, c.wood[3], x + 1, fY - 20, dw - 2, 2); rect(ctx, c.wood[4], x + 1, fY - 20, dw - 2, 1);
    const drawMon = (mx) => {
      rect(ctx, c.metal[0], mx + Math.floor(monW / 2) - 1, fY - 24, 3, 3); rect(ctx, c.metal[0], mx + Math.floor(monW / 2) - 3, fY - 22, 7, 1);
      box(ctx, c.metal[0], c.screen, mx, fY - 24 - monH, monW, monH);
      rect(ctx, c.chart1, mx + 2, fY - 24 - monH + 2, Math.max(4, monW - 7), 2);
      rect(ctx, c.chart3, mx + 2, fY - 24 - monH + 5, Math.max(3, monW - 9), 2);
      rect(ctx, c.chart2, mx + 2, fY - 24 - monH + 8, Math.max(4, monW - 6), 2);
    };
    if (dual && dw >= 28) { drawMon(x + 1); const m2 = x + dw - 11; box(ctx, c.metal[0], c.screen, m2, fY - 33, 10, 9); rect(ctx, c.chart1, m2 + 2, fY - 30, 5, 2); rect(ctx, c.chart3, m2 + 2, fY - 27, 6, 2); }
    else drawMon(x + Math.floor((dw - monW) / 2));
    // Proper office chair with backrest & casters sitting beside the desk.
    const chx = chairSide === 'right' ? x + dw - 7 : x - 2;
    rect(ctx, c.metal[0], chx + 1, fY - 2, 8, 2); rect(ctx, c.metal[1], chx + 4, fY - 8, 2, 6);
    box(ctx, c.teal[0], c.teal[2], chx, fY - 12, 10, 4);
    box(ctx, c.teal[0], c.teal[1], chx + 1, fY - 24, 8, 12); rect(ctx, c.teal[3], chx + 2, fY - 23, 6, 2);
  }

  // Room-specific tall props & upper wall art (kept outside center 40 px character lane).
  function drawRoomDecor(ctx, rm, c) {
    const fY = rm.y + rm.h - 10, clearL = ri(rm.x + rm.w / 2) - 20, clearR = clearL + 40;
    const lW = Math.max(18, clearL - rm.x), rW = Math.max(18, rm.x + rm.w - clearR);
    const lx = rm.x + 2, rx = rm.x + rm.w - Math.min(rW, 24), t = rm.type;
    const deskRight = (t === 'ledger' || t === 'library' || t === 'trophy' || t === 'map' || t === 'plain');
    const tallH = Math.min(50, Math.max(34, rm.h - 20));

    // Tall signature prop on the theme side + wall art/shelf above desk side.
    if (t === 'ledger') {
      const cw = Math.min(20, lW);
      box(ctx, c.metal[0], c.metal[2], lx, fY - 36, cw, 36);
      for (let dy = 0; dy < 4; dy++) { rect(ctx, c.metal[1], lx + 1, fY - 34 + dy * 8, cw - 2, 7); rect(ctx, c.metal[3], lx + 2, fY - 34 + dy * 8, cw - 4, 1); rect(ctx, c.brass[2], lx + Math.floor(cw / 2) - 2, fY - 31 + dy * 8, 4, 1); }
      // Plant on top of filing cabinet.
      rect(ctx, c.terra[2], lx + 4, fY - 41, 8, 5); rect(ctx, c.sage[2], lx + 2, fY - 47, 5, 6); rect(ctx, c.sage[3], lx + 6, fY - 49, 5, 8);
      box(ctx, c.metal[1], c.paper, rm.x + rm.w - 22, rm.y + 10, 18, 13);
      rect(ctx, c.chart1, rm.x + rm.w - 19, rm.y + 17, 3, 4); rect(ctx, c.chart2, rm.x + rm.w - 15, rm.y + 13, 3, 8); rect(ctx, c.chart3, rm.x + rm.w - 11, rm.y + 15, 3, 6);
    } else if (t === 'blueprint') {
      box(ctx, c.metal[1], '#395d7a', lx, rm.y + 10, 22, 16);
      rect(ctx, '#c9e0ee', lx + 3, rm.y + 13, 16, 1); rect(ctx, '#c9e0ee', lx + 3, rm.y + 13, 1, 10); rect(ctx, '#c9e0ee', lx + 3, rm.y + 22, 12, 1); rect(ctx, '#c9e0ee', lx + 11, rm.y + 14, 1, 8);
      box(ctx, c.wood[0], c.wood[2], rx + 2, fY - 24, 16, 24);
      rect(ctx, c.paper, rx + 4, fY - 36, 4, 13); rect(ctx, c.paperS, rx + 9, fY - 33, 4, 10); rect(ctx, '#6b94b3', rx + 12, fY - 39, 3, 16);
    } else if (t === 'web') {
      box(ctx, c.frame, c.cream[3], lx + 1, rm.y + 10, 18, 13); rect(ctx, c.teal[3], lx + 3, rm.y + 12, 14, 4); rect(ctx, c.terra[2], lx + 3, rm.y + 17, 8, 3);
      drawPlant(ctx, rx + 4, fY, 'tall', c, false);
    } else if (t === 'trophy') {
      const cw = Math.min(22, lW);
      box(ctx, c.wood[0], c.wood[1], lx, fY - 44, cw, 44);
      for (let sh = 0; sh < 3; sh++) { const sy = fY - 41 + sh * 13; rect(ctx, c.wood[0], lx + 2, sy, cw - 4, 10); rect(ctx, c.brass[2], lx + 4, sy + 2, 5, 8); rect(ctx, c.metal[3], lx + 11, sy + 4, 5, 6); }
      box(ctx, c.frame, c.paper, rm.x + rm.w - 20, rm.y + 11, 16, 12); rect(ctx, c.brass[2], rm.x + rm.w - 8, rm.y + 18, 3, 3);
    } else if (t === 'monitor') {
      box(ctx, c.metal[0], c.screen, lx, rm.y + 8, 22, 11); box(ctx, c.metal[0], c.screen, lx, rm.y + 21, 22, 11);
      const sw = Math.min(18, rW);
      box(ctx, c.metal[0], c.metal[1], rm.x + rm.w - sw - 2, fY - 44, sw, 44);
      for (let i = 0; i < 6; i++) rect(ctx, c.metal[0], rm.x + rm.w - sw, fY - 36 + i * 6, sw - 4, 2);
      rect(ctx, c.ledOk, rm.x + rm.w - sw + 1, fY - 41, 2, 2); rect(ctx, c.chart3, rm.x + rm.w - sw + 5, fY - 41, 2, 2);
    } else if (t === 'library') {
      const bw = Math.min(24, lW);
      box(ctx, c.wood[0], c.wood[1], lx, fY - tallH, bw, tallH);
      for (let sh = 0; sh < 4; sh++) { const sy = fY - tallH + 3 + sh * Math.floor((tallH - 6) / 4); rect(ctx, c.wood[0], lx + 2, sy, bw - 4, 8); drawBooks(ctx, lx + 2, sy, bw - 4, 8, c, sh + 1); }
      box(ctx, c.frame, c.cream[2], rm.x + rm.w - 20, rm.y + 10, 16, 15); rect(ctx, c.sage[2], rm.x + rm.w - 17, rm.y + 13, 10, 5); rect(ctx, c.terra[2], rm.x + rm.w - 14, rm.y + 18, 5, 4);
    } else if (t === 'drafting') {
      rect(ctx, c.metal[0], lx + 2, fY - 22, 2, 22); rect(ctx, c.metal[0], lx + 20, fY - 22, 2, 22);
      box(ctx, c.wood[0], c.paper, lx, fY - 38, 24, 18); rect(ctx, c.chart1, lx + 3, fY - 33, 13, 2); rect(ctx, c.chart1, lx + 3, fY - 29, 9, 1); rect(ctx, c.terra[2], lx + 14, fY - 27, 6, 4);
      box(ctx, c.wood[1], c.oak[2], rx, rm.y + 12, 18, 16); rect(ctx, c.waitRug[3], rx + 3, rm.y + 15, 4, 4); rect(ctx, c.paper, rx + 9, rm.y + 16, 6, 5);
    } else if (t === 'space') {
      box(ctx, c.mullionD, '#101933', lx, rm.y + 10, 22, 30); rect(ctx, '#e8ba78', lx + 5, rm.y + 20, 7, 7); rect(ctx, '#f5deac', lx + 2, rm.y + 23, 13, 1);
      rect(ctx, c.metal[0], rx + 8, fY - 24, 2, 24); rect(ctx, c.metal[0], rx + 3, fY - 12, 2, 12); rect(ctx, c.metal[0], rx + 13, fY - 12, 2, 12);
      rect(ctx, c.brass[2], rx + 2, fY - 31, 16, 5); rect(ctx, c.brass[3], rx + 12, fY - 33, 6, 3);
    } else if (t === 'house') {
      box(ctx, c.wood[0], c.wood[2], lx, fY - 24, 22, 24);
      rect(ctx, c.paper, lx + 3, fY - 38, 16, 14); rect(ctx, c.paperS, lx + 14, fY - 38, 5, 14);
      rect(ctx, c.terra[2], lx + 1, fY - 41, 20, 4); rect(ctx, c.terra[1], lx + 4, fY - 45, 14, 4); rect(ctx, c.teal[2], lx + 7, fY - 31, 4, 7);
      box(ctx, c.frame, c.paper, rx, rm.y + 12, 18, 17); rect(ctx, c.terra[2], rx + 2, rm.y + 14, 6, 5); rect(ctx, c.sage[2], rx + 10, rm.y + 14, 6, 5); rect(ctx, c.wood[2], rx + 2, rm.y + 21, 6, 5); rect(ctx, c.metal[2], rx + 10, rm.y + 21, 6, 5);
    } else if (t === 'map') {
      box(ctx, c.wood[1], '#ede4cc', lx, rm.y + 10, 24, 22);
      rect(ctx, '#9bc088', lx + 3, rm.y + 13, 7, 6); rect(ctx, '#8ec0d4', lx + 13, rm.y + 20, 8, 8); rect(ctx, c.paper, lx + 9, rm.y + 13, 2, 16);
      rect(ctx, c.terra[2], lx + 6, rm.y + 17, 2, 2); rect(ctx, c.waitRug[2], lx + 16, rm.y + 15, 2, 2); rect(ctx, c.terra[2], lx + 12, rm.y + 25, 2, 2);
      box(ctx, c.wood[0], c.wood[2], lx + 2, fY - 22, 18, 22); rect(ctx, c.teal[3], lx + 7, fY - 30, 8, 8);
    } else {
      box(ctx, c.metal[2], c.cream[3], lx, rm.y + 10, 24, 18); rect(ctx, c.waitRug[3], lx + 3, rm.y + 13, 4, 4); rect(ctx, c.teal[4], lx + 9, rm.y + 14, 4, 4); rect(ctx, c.terra[3], lx + 16, rm.y + 13, 4, 4);
      rect(ctx, c.metal[3], lx + 3, rm.y + 21, 14, 1); rect(ctx, c.metal[3], lx + 3, rm.y + 24, 10, 1);
      rect(ctx, c.wood[0], lx + 2, fY - 24, 18, 3); rect(ctx, c.sage[2], lx + 5, fY - 32, 6, 8); drawBooks(ctx, lx + 12, fY - 32, 7, 8, c, 9);
    }

    if (t !== 'drafting' && t !== 'space' && t !== 'house') {
      const dw = Math.min(34, (deskRight ? rW : lW) + 6);
      const dx = deskRight ? rm.x + rm.w - dw - 2 : lx;
      drawRoomWorkstation(ctx, dx, fY, dw, c, t === 'web', deskRight ? 'left' : 'right');
    }
  }

  function drawRoomsBack(ctx, p, c, dark) {
    const r0 = p.rooms[0], rL = p.rooms[p.rooms.length - 1], tx = r0.x - 3, tw = rL.x + rL.w + 3 - tx;
    rect(ctx, c.soffitD, tx, p.roomY - 5, tw, 5); rect(ctx, c.soffit, tx, p.roomY - 4, tw, 3); rect(ctx, c.soffitL, tx, p.roomY - 4, tw, 1);
    for (const rm of p.rooms) {
      const rp = roomPalette(rm, dark), fY = rm.y + rm.h - 10;
      // Theme upper wall + wainscot + room floor + cozy center rug.
      rect(ctx, rp.wall, rm.x, rm.y, rm.w, fY - rm.y);
      rect(ctx, rp.wain, rm.x, fY - 22, rm.w, 22);
      rect(ctx, 'rgba(255,255,255,0.22)', rm.x, fY - 22, rm.w, 1);
      rect(ctx, 'rgba(0,0,0,0.12)', rm.x, fY - 21, rm.w, 1);
      rect(ctx, rp.floor, rm.x, fY, rm.w, 10);
      rect(ctx, 'rgba(0,0,0,0.14)', rm.x, fY, rm.w, 1);
      const rugW = Math.min(48, rm.w - 14), rugX = ri(rm.x + (rm.w - rugW) / 2);
      rect(ctx, rp.rug, rugX, fY + 2, rugW, 6);
      rect(ctx, 'rgba(255,255,255,0.16)', rugX + 2, fY + 3, rugW - 4, 1);
      rect(ctx, c.aoSoft, rm.x, rm.y, rm.w, 3);

      drawRoomDecor(ctx, rm, c);

      // Hanging pendant lamp + smooth linear-gradient light cone (no dots!).
      const midX = ri(rm.x + rm.w / 2);
      rect(ctx, c.mullionD, midX, rm.y, 1, 7);
      rect(ctx, c.brass[1], midX - 5, rm.y + 7, 11, 2); rect(ctx, c.brass[2], midX - 3, rm.y + 6, 7, 1);
      if (rm.occupied) {
        rect(ctx, c.lampRim, midX - 3, rm.y + 9, 7, 1);
        const cone = ctx.createLinearGradient(0, rm.y + 9, 0, rm.y + rm.h);
        cone.addColorStop(0, c.lampCore); cone.addColorStop(0.45, c.lampMid); cone.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(midX - 5, rm.y + 9); ctx.lineTo(midX + 6, rm.y + 9);
        ctx.lineTo(rm.x + rm.w - 3, rm.y + rm.h); ctx.lineTo(rm.x + 3, rm.y + rm.h); ctx.closePath(); ctx.fill();
      }
      rect(ctx, c.aoSoft, rm.x, rm.y, 2, rm.h); rect(ctx, c.aoSoft, rm.x + rm.w - 2, rm.y, 2, rm.h);
    }
    for (let i = 0; i <= p.rooms.length; i++) { const wx = i === 0 ? r0.x - 3 : p.rooms[i - 1].x + p.rooms[i - 1].w; rect(ctx, c.mullionD, wx, p.roomY - 1, 3, p.roomH + 1); rect(ctx, c.mullion, wx + 1, p.roomY, 1, p.roomH); }
  }

  // Metal frame + two thin solid diagonal glass lines at 10% white (never over characters).
  function drawRoomsGlassTrim(ctx, p, c) {
    for (const rm of p.rooms) {
      const clearL = rm.c ? ri(rm.x + rm.w / 2) - 20 : rm.x + rm.w + 1, clearR = rm.c ? clearL + 40 : rm.x + rm.w + 1;
      rect(ctx, c.mullionD, rm.x, rm.y, rm.w, 2);
      if (rm.plate) {
        const sideW = rm.c ? Math.min(clearL - rm.x, rm.x + rm.w - clearR) - 2 : 8, plateW = Math.min(8, Math.max(0, sideW));
        const pCol = rm.plate, pBorder = c.mullionD;
        if (plateW >= 5) { const px = rm.doorRight ? rm.x + 1 : rm.x + rm.w - 1 - plateW; rect(ctx, pBorder, px, rm.y + 5, plateW, 4); rect(ctx, pCol, px + 1, rm.y + 6, plateW - 2, 2); }
        else rect(ctx, pCol, rm.doorRight ? rm.x + 2 : rm.x + rm.w - 12, rm.y - 4, 10, 2);
      }
      const drawPanel = (px, pw, isDoor) => {
        if (pw < 5) return;
        rect(ctx, isDoor ? c.mullion : c.mullionL, px === rm.x ? px + pw - 1 : px, rm.y + 2, 1, rm.h - 2);
        if (isDoor) rect(ctx, c.mullionL, px === rm.x ? px + pw - 3 : px + 2, rm.y + Math.floor(rm.h * 0.52), 1, 7);
        if (pw >= 12) {
          ctx.save(); ctx.strokeStyle = c.glassLine; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(px + 2, rm.y + 12); ctx.lineTo(px + 10, rm.y + 4);
          ctx.moveTo(px + 5, rm.y + 16); ctx.lineTo(px + 12, rm.y + 9); ctx.stroke(); ctx.restore();
        }
      };
      const lw = Math.min(clearL - rm.x, rm.c ? rm.w : Math.floor(rm.w * 0.56)), dx = rm.c ? clearR : rm.x + lw, dw = rm.x + rm.w - dx;
      drawPanel(rm.x, lw, !rm.doorRight); drawPanel(dx, dw, rm.doorRight);
      rect(ctx, c.mullion, rm.x, rm.y + rm.h - 1, Math.max(0, lw), 1); if (!rm.c) rect(ctx, c.mullion, dx, rm.y + rm.h - 1, dw, 1);
    }
  }

  function drawNoticeBoard(ctx, x, y, c) {
    shadow(ctx, c.shade, x + 1, y + 30, 28, 3);
    rect(ctx, c.wood[0], x + 3, y + 20, 2, 12); rect(ctx, c.wood[0], x + 23, y + 20, 2, 12); rect(ctx, c.wood[1], x + 3, y + 26, 22, 2);
    box(ctx, c.wood[0], c.oak[2], x, y, 28, 22);
    rect(ctx, c.waitRug[3], x + 3, y + 4, 5, 5); rect(ctx, c.paper, x + 10, y + 3, 7, 8); rect(ctx, c.teal[4], x + 19, y + 5, 5, 5);
    rect(ctx, c.terra[3], x + 4, y + 12, 6, 6); rect(ctx, c.paper, x + 13, y + 13, 10, 5); rect(ctx, c.metal[3], x + 15, y + 15, 6, 1);
  }

  function drawArmchair(ctx, x, y, c) {
    shadow(ctx, c.shade, x, y + 24, 28, 4);
    rect(ctx, c.wood[0], x + 4, y + 22, 3, 4); rect(ctx, c.wood[0], x + 21, y + 22, 3, 4);
    box(ctx, c.terra[0], c.terra[2], x + 3, y, 22, 13); rect(ctx, c.terra[3], x + 4, y + 1, 20, 3);
    box(ctx, c.terra[0], c.terra[1], x + 3, y + 12, 22, 10); rect(ctx, c.terra[3], x + 6, y + 13, 16, 6);
    box(ctx, c.terra[0], c.terra[2], x, y + 6, 6, 16); box(ctx, c.terra[0], c.terra[2], x + 22, y + 6, 6, 16);
    box(ctx, c.cream[0], c.cream[2], x + 9, y + 7, 10, 7); rect(ctx, c.cream[3], x + 10, y + 8, 6, 2);
  }

  function drawRoundSideTable(ctx, x, y, c) {
    shadow(ctx, c.shade, x + 1, y + 14, 12, 3);
    rect(ctx, c.wood[0], x + 3, y + 8, 2, 7); rect(ctx, c.wood[0], x + 9, y + 8, 2, 7);
    rect(ctx, c.wood[0], x + 1, y + 3, 12, 5); rect(ctx, c.wood[3], x, y + 4, 14, 3); rect(ctx, c.wood[4], x + 2, y + 3, 10, 2);
    rect(ctx, c.cream[3], x + 5, y, 4, 4); rect(ctx, c.wood[0], x + 6, y + 1, 2, 1);
  }

  function drawFurniture(ctx, W, H, p, c) {
    const F = p.floor;
    if (p.loungeRug) {
      const r = p.loungeRug; shadow(ctx, c.shade, r.x + 1, r.y + 2, r.w, r.h); box(ctx, c.rug[0], c.rug[2], r.x, r.y, r.w, r.h);
      rect(ctx, c.rug[4], r.x + 3, r.y + 3, r.w - 6, r.h - 6); rect(ctx, c.rug[2], r.x + 4, r.y + 4, r.w - 8, r.h - 8);
      ctx.fillStyle = c.rug[3]; for (let rx = r.x + 9; rx < r.x + r.w - 9; rx += 14) { ctx.fillRect(rx, r.y + ri(r.h / 2) - 1, 3, 2); ctx.fillRect(rx + 1, r.y + ri(r.h / 2) - 2, 1, 4); }
      ctx.fillStyle = c.rug[4]; for (let fy = r.y + 2; fy < r.y + r.h - 2; fy += 3) { ctx.fillRect(r.x - 2, fy, 2, 1); ctx.fillRect(r.x + r.w, fy, 2, 1); }
    }
    if (p.sofa) {
      const s = p.sofa; shadow(ctx, c.shade, s.x - 2, s.y + s.h - 1, s.w + 4, 4);
      rect(ctx, c.wood[0], s.x + 4, s.y + s.h - 2, 3, 4); rect(ctx, c.wood[0], s.x + s.w - 7, s.y + s.h - 2, 3, 4);
      box(ctx, c.teal[0], c.teal[2], s.x + 4, s.y, s.w - 8, 15); rect(ctx, c.teal[3], s.x + 5, s.y + 1, s.w - 10, 3); rect(ctx, c.teal[4], s.x + 6, s.y + 1, s.w - 12, 1); rect(ctx, c.teal[1], s.x + ri(s.w / 2), s.y + 3, 1, 11);
      box(ctx, c.teal[0], c.teal[1], s.x + 4, s.y + 14, s.w - 8, 12); rect(ctx, c.teal[3], s.x + 8, s.y + 15, s.w - 16, 7); rect(ctx, c.teal[4], s.x + 9, s.y + 15, s.w - 18, 1); rect(ctx, c.teal[1], s.x + ri(s.w / 2), s.y + 15, 1, 9);
      box(ctx, c.teal[0], c.teal[2], s.x - 2, s.y + 7, 10, 19); rect(ctx, c.teal[3], s.x - 1, s.y + 8, 8, 2);
      box(ctx, c.teal[0], c.teal[2], s.x + s.w - 8, s.y + 7, 10, 19); rect(ctx, c.teal[3], s.x + s.w - 7, s.y + 8, 8, 2);
      rect(ctx, c.cream[1], s.x + s.w - 7, s.y + 7, 6, 12); rect(ctx, c.cream[3], s.x + s.w - 6, s.y + 7, 4, 10); rect(ctx, c.terra[2], s.x + s.w - 6, s.y + 15, 4, 1);
      box(ctx, c.terra[0], c.terra[2], s.x + 8, s.y + 10, 9, 8); rect(ctx, c.terra[3], s.x + 9, s.y + 11, 5, 2);
      box(ctx, c.cream[0], c.cream[2], s.x + s.w - 17, s.y + 10, 9, 8); rect(ctx, c.cream[3], s.x + s.w - 16, s.y + 11, 5, 2);
    }
    if (p.table) {
      const t = p.table; shadow(ctx, c.shade, t.x + 1, t.y + t.h - 2, t.w - 2, 4);
      rect(ctx, c.wood[0], t.x + 3, t.y + t.h - 3, 2, 4); rect(ctx, c.wood[0], t.x + t.w - 5, t.y + t.h - 3, 2, 4);
      box(ctx, c.wood[0], c.wood[3], t.x, t.y, t.w, t.h - 3); rect(ctx, c.wood[4], t.x + 1, t.y + 1, t.w - 2, 2); rect(ctx, c.wood[1], t.x + 1, t.y + t.h - 5, t.w - 2, 1);
      rect(ctx, c.paper, t.x + 5, t.y + 3, 10, 5); rect(ctx, c.teal[2], t.x + 6, t.y + 4, 4, 3); rect(ctx, c.terra[2], t.x + 12, t.y + 4, 6, 4);
      rect(ctx, c.cream[3], t.x + t.w - 12, t.y + 3, 4, 4); rect(ctx, c.wood[0], t.x + t.w - 11, t.y + 4, 2, 1);
    }
    if (!p.phone && p.sofa) {
      const lx = Math.max(4, p.sofa.x - 14), ly = p.sofa.y + 24;
      radialPool(ctx, lx + 6, ly - 8, 34, 28, c.lampCore, c.lampMid);
      shadow(ctx, c.shade, lx + 1, ly - 1, 10, 3); rect(ctx, c.metal[0], lx + 2, ly - 1, 8, 2); rect(ctx, c.brass[1], lx + 5, ly - 24, 2, 23); rect(ctx, c.brass[2], lx + 5, ly - 24, 1, 22);
      box(ctx, c.wood[1], c.cream[3], lx, ly - 32, 12, 9); rect(ctx, c.lampRim, lx + 2, ly - 25, 8, 2);

      // Between sofa and waiting rug: fiddle-leaf plant + round side table + cozy armchair.
      const plx = p.sofa.x + p.sofa.w + 5;
      if (!p.wait || plx + 13 < p.from - 4) drawPlant(ctx, plx, p.sofa.y + 28, 'fiddle', c, true);
      const stx = plx + 18, acx = stx + 16;
      if (!p.wait || stx + 14 < p.from - 2) drawRoundSideTable(ctx, stx, p.sofa.y + 13, c);
      if (!p.wait || acx + 28 < p.from - 2) drawArmchair(ctx, acx, p.sofa.y + 2, c);

      // Credenza with books, framed print, and warm lamp.
      if ((!p.wait && W >= 360) || (p.wait && p.from >= 224)) {
        const cx = p.wait ? p.from - 62 : ri(W * 0.44), cy = F + 14;
        radialPool(ctx, cx + 36, cy - 4, 24, 18, c.lampCore, c.lampMid);
        shadow(ctx, c.shade, cx + 1, cy + 22, 48, 3); box(ctx, c.wood[0], c.wood[2], cx, cy + 4, 48, 18); rect(ctx, c.wood[4], cx - 1, cy + 2, 50, 3);
        rect(ctx, c.wood[0], cx + 2, cy + 21, 2, 3); rect(ctx, c.wood[0], cx + 44, cy + 21, 2, 3);
        box(ctx, c.wood[0], c.wood[1], cx + 3, cy + 7, 20, 12); drawBooks(ctx, cx + 5, cy + 9, 16, 8, c, 7);
        rect(ctx, c.wood[0], cx + 26, cy + 7, 19, 12); rect(ctx, c.wood[3], cx + 27, cy + 8, 17, 10); rect(ctx, c.brass[2], cx + 30, cy + 12, 2, 2);
        box(ctx, c.frame, c.cream[3], cx + 6, cy - 8, 10, 10); rect(ctx, c.teal[2], cx + 8, cy - 6, 6, 4);
        rect(ctx, c.brass[1], cx + 32, cy - 5, 8, 7); rect(ctx, c.cream[3], cx + 30, cy - 9, 12, 5);
        drawPlant(ctx, cx - 15, cy + 22, 'monstera', c, false);
      }
      // Standing notice board: center-right when nobody waits, open left rug edge when waiting.
      if (!p.wait && W >= 400) drawNoticeBoard(ctx, ri(W * 0.64), F + 13, c);
      else if (p.wait && W >= 380) {
        const ny = Math.min(p.base - 34, F + 74);
        const busy = p.out.some((s) => s.z === 1 && !s.room && !s.sit && s.x + 34 > 18 && s.x + 6 < 46 && s.y + 34 > ny && s.y + 6 < ny + 32);
        /* the board would stand on the rug */
      }

      // Tall framing plants in lower-left and lower-right corners beside the text box.
      if (W >= 428) {
        drawPlant(ctx, 8, H - 14, 'monstera', c, false);
        drawPlant(ctx, W - 22, H - 14, 'tall', c, false);
      }
    } else if (p.phone && p.wait === 0) {
      drawPlant(ctx, 4, F + 40, 'snake', c, false); drawPlant(ctx, W - 18, F + 40, 'monstera', c, false);
    }

    if (p.coffeeCorner) {
      const k = p.coffeeCorner;
      if (k.slim) {
        // Slim coffee cart + water cooler along far-right edge when waiting rug is wide.
        shadow(ctx, c.shade, k.x + 1, k.y + 30, k.w, 4);
        radialPool(ctx, k.x + 14, k.y + 10, 26, 22, c.lampCore, c.lampMid);
        box(ctx, c.wood[0], c.wood[2], k.x, k.y + 10, k.w, 22); rect(ctx, c.wood[4], k.x - 1, k.y + 8, k.w + 2, 4);
        rect(ctx, c.brass[2], k.x + 10, k.y + 19, 2, 2); rect(ctx, c.brass[2], k.x + 16, k.y + 19, 2, 2);
        box(ctx, c.metal[0], c.metal[2], k.x + 3, k.y - 7, 15, 16); rect(ctx, c.metal[4], k.x + 4, k.y - 6, 13, 2);
        rect(ctx, c.metal[0], k.x + 6, k.y, 9, 8); rect(ctx, c.cream[3], k.x + 8, k.y + 4, 5, 4); rect(ctx, c.led, k.x + 5, k.y - 3, 2, 2);
        rect(ctx, c.cream[3], k.x + 20, k.y + 3, 5, 5);
        const wx = k.x + 7, wy = k.y + 42;
        if (p.base - (wy + 28) >= 0) {
          shadow(ctx, c.shade, wx + 1, wy + 29, 14, 3); box(ctx, c.metal[1], c.fridge, wx + 1, wy + 12, 12, 19);
          rect(ctx, c.metal[0], wx + 4, wy + 15, 6, 4); rect(ctx, c.terra[2], wx + 4, wy + 16, 2, 1); rect(ctx, c.water, wx + 7, wy + 16, 2, 1);
          box(ctx, c.metal[2], c.water, wx + 2, wy, 10, 12); rect(ctx, c.waterL, wx + 3, wy + 2, 3, 8);
        }
      } else {
        shadow(ctx, c.shade, k.x + 1, k.y + 30, k.w, 4);
        radialPool(ctx, k.x + k.w * 0.45, k.y + 12, k.w * 0.72, 28, c.lampCore, c.lampMid);
        box(ctx, c.wood[0], c.wood[2], k.x, k.y + 10, k.w, 22); rect(ctx, c.wood[4], k.x - 2, k.y + 8, k.w + 4, 4); rect(ctx, c.wood[0], k.x + ri(k.w / 2), k.y + 14, 1, 16);
        rect(ctx, c.brass[2], k.x + ri(k.w / 2) - 4, k.y + 19, 2, 2); rect(ctx, c.brass[2], k.x + ri(k.w / 2) + 3, k.y + 19, 2, 2);
        box(ctx, c.metal[0], c.metal[2], k.x + 4, k.y - 8, 17, 17); rect(ctx, c.metal[4], k.x + 5, k.y - 7, 15, 3); rect(ctx, c.metal[0], k.x + 8, k.y, 9, 8); rect(ctx, c.cream[3], k.x + 10, k.y + 4, 5, 4);
        rect(ctx, c.led, k.x + 6, k.y - 4, 2, 2); rect(ctx, c.ledOk, k.x + 17, k.y - 4, 2, 2);
        rect(ctx, c.cream[3], k.x + 26, k.y + 3, 5, 5); rect(ctx, c.cream[1], k.x + 30, k.y + 4, 2, 3); rect(ctx, c.terra[2], k.x + 34, k.y + 3, 5, 5); if (k.w >= 50) rect(ctx, c.cream[2], k.x + 42, k.y + 1, 6, 7);
        if (k.fridge) {
          const fx = k.x + k.w + 4; shadow(ctx, c.shade, fx + 1, k.y + 30, 22, 4); box(ctx, c.metal[0], c.fridge, fx, k.y + 2, 22, 30);
          rect(ctx, c.fridgeL, fx + 1, k.y + 3, 4, 28); rect(ctx, c.fridgeS, fx + 1, k.y + 12, 20, 1); rect(ctx, c.metal[2], fx + 17, k.y + 5, 2, 5); rect(ctx, c.metal[2], fx + 17, k.y + 15, 2, 7);
          drawPlant(ctx, W - 16, F + 44, 'snake', c, false);
        } else if (p.base - (F + 82) >= 4) drawPlant(ctx, W - 18, Math.min(p.base - 6, F + 82), 'snake', c, false);
        if (!p.wait && W >= 380) {
          const wx = k.x - 22, wy = k.y + 2; shadow(ctx, c.shade, wx + 1, wy + 29, 14, 3); box(ctx, c.metal[1], c.fridge, wx + 1, wy + 12, 12, 19);
          rect(ctx, c.metal[0], wx + 4, wy + 15, 6, 4); rect(ctx, c.terra[2], wx + 4, wy + 16, 2, 1); rect(ctx, c.water, wx + 7, wy + 16, 2, 1); box(ctx, c.metal[2], c.water, wx + 2, wy, 10, 12); rect(ctx, c.waterL, wx + 3, wy + 2, 3, 8);
        }
        if (!p.wait && W >= 420 && p.base - (k.y + 72) >= 6) {
          const px = k.x + 6, py = k.y + 44; shadow(ctx, c.shade, px + 1, py + 24, 36, 3); box(ctx, c.wood[0], c.wood[1], px, py + 8, 36, 16);
          rect(ctx, c.wood[3], px, py + 7, 36, 2); box(ctx, c.metal[0], c.cream[2], px + 5, py - 2, 26, 11); rect(ctx, c.metal[1], px + 8, py + 3, 20, 4);
          rect(ctx, c.paper, px + 11, py - 5, 14, 4); rect(ctx, c.paper, px + 11, py + 5, 14, 2); rect(ctx, c.ledOk, px + 26, py, 2, 2);
        }
      }
    }
  }

  function drawWaitingRug(ctx, p, c) {
    if (!p.rug) return;
    const r = p.rug; shadow(ctx, c.shade, r.x + 2, r.y + 3, r.w, r.h); box(ctx, c.waitRug[0], c.waitRug[2], r.x, r.y, r.w, r.h);
    rect(ctx, c.waitRug[3], r.x + 2, r.y + 2, r.w - 4, 2); rect(ctx, c.waitRug[1], r.x + 2, r.y + r.h - 4, r.w - 4, 2);
    rect(ctx, c.waitRug[4], r.x + 6, r.y + 4, r.w - 12, 1); rect(ctx, c.waitRug[1], r.x + 6, r.y + r.h - 5, r.w - 12, 1);
    ctx.fillStyle = c.waitRug[4]; for (let y = r.y + 2; y < r.y + r.h - 2; y += 3) { ctx.fillRect(r.x - 2, y, 2, 1); ctx.fillRect(r.x + r.w, y, 2, 1); }
  }

  function buildBackground(W, H, p, c, dark) {
    bgCanvas.width = W; bgCanvas.height = H;
    const g = bgCanvas.getContext('2d'); g.imageSmoothingEnabled = false;
    drawWall(g, W, p, c); drawFloor(g, W, H, p, c, dark); drawRoomsBack(g, p, c, dark); drawFurniture(g, W, H, p, c); drawWaitingRug(g, p, c);
  }

  // ---------- Per-frame Subtle Life ----------

  function paintWindowSky(ctx, p, c, f, dark) {
    const w = p.windowBox; if (!w) return;
    const ix = w.x + 2, iy = w.y + 2, iw = w.w - 4, ih = w.h - 4;
    gradV(ctx, ix, iy, iw, ih, [[0, c.skyTop], [0.55, c.skyMid], [1, c.skyLow]]);
    if (dark) {
      rect(ctx, c.cloud, ix + iw - 18, iy + 6, 8, 8); rect(ctx, c.skyTop, ix + iw - 16, iy + 5, 7, 6);
      for (let i = 0; i < 12; i++) if ((f + i * 7) % 48 > 3) rect(ctx, c.cloud, ix + 4 + ((i * 29) % Math.max(1, iw - 8)), iy + 3 + ((i * 13) % Math.max(1, ih - 20)), 1, 1);
    } else {
      const d = Math.floor(f / 8) % (iw + 40);
      for (const [ox, oy, cw] of [[12, 7, 22], [58, 13, 18], [102, 6, 16]]) {
        const cx = ix + ((ox + d) % (iw + 30)) - 20, x0 = Math.max(ix, cx), x1 = Math.min(ix + iw, cx + cw), tx0 = Math.max(ix, cx + 4), tx1 = Math.min(ix + iw, cx + cw - 5);
        if (x1 > x0) { rect(ctx, c.cloud, x0, iy + oy, x1 - x0, 4); rect(ctx, c.cloudS, x0, iy + oy + 3, x1 - x0, 1); }
        if (tx1 > tx0) rect(ctx, c.cloud, tx0, iy + oy - 2, tx1 - tx0, 2);
      }
    }
    for (const [col, bw, maxH, off] of [[c.cityFar, 7, 13, 0], [c.cityMid, 10, 9, 3], [c.cityNear, 12, 7, 5]]) {
      for (let x = ix, i = 0; x < ix + iw; i++) {
        const wB = Math.min(bw + ((i + off) % 4) * 2, ix + iw - x), hB = clamp(5 + ((i * 7 + off * 5) % maxH), 4, ih - 6);
        rect(ctx, col, x, iy + ih - hB, wB, hB);
        if (dark && wB >= 6) for (let wy = iy + ih - hB + 2; wy < iy + ih - 2; wy += 4) if ((i + wy) % 3 === 0) rect(ctx, c.cityWin, x + 2, wy, 2, 2);
        x += wB + (off === 0 ? 1 : 2);
      }
    }
    const mx = ix + ri(iw * 0.5) - 1; rect(ctx, c.mullion, mx, iy, 2, ih);
    ctx.save(); ctx.strokeStyle = c.glassLine; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ix + 4, iy + 14); ctx.lineTo(ix + 14, iy + 4); ctx.moveTo(mx + 6, iy + 14); ctx.lineTo(mx + 16, iy + 4); ctx.stroke(); ctx.restore();
  }

  function paintDynamic(ctx, p, c, f, dark) {
    paintWindowSky(ctx, p, c, f, dark);
    if (p.wallClock) {
      const cx = p.wallClock.x + 10, cy = p.wallClock.y + 10, st = Math.floor(f / 20) % 4;
      rect(ctx, c.mullionD, cx, cy - 4, 1, 4);
      if (st === 0) rect(ctx, c.terra[2], cx, cy, 4, 1); else if (st === 1) rect(ctx, c.terra[2], cx, cy, 1, 4); else if (st === 2) rect(ctx, c.terra[2], cx - 4, cy, 4, 1); else rect(ctx, c.terra[2], cx, cy - 3, 1, 3);
      rect(ctx, c.terra[2], cx, cy, 1, 1);
    }
    const tick = Math.floor(f / 8) % 6;
    for (const rm of p.rooms) {
      if (!rm.occupied) continue;
      const lx = rm.x + 2;
      if (rm.type === 'monitor') {
        for (let b = 0; b < 5; b++) {
          const h1 = 2 + ((tick + b) % 6), h2 = 2 + ((tick * 2 + b) % 6);
          rect(ctx, b === 4 ? c.chart3 : c.chart1, lx + 2 + b * 4, rm.y + 18 - h1, 2, h1);
          rect(ctx, b === 2 ? c.chart2 : c.chart1, lx + 2 + b * 4, rm.y + 31 - h2, 2, h2);
        }
      } else if (rm.type === 'space') {
        for (let s = 0; s < 6; s++) if ((tick + s) % 5 !== 0) rect(ctx, '#f2f5ff', lx + 3 + s * 3, rm.y + 13 + ((s * 9) % 22), 1, 1);
      }
    }
    if (p.coffeeCorner) {
      const sx = p.coffeeCorner.x + (p.coffeeCorner.slim ? 9 : 11), sy = p.coffeeCorner.y - 10, st = f % 16, sway = st % 8 < 4 ? 0 : 1;
      ctx.fillStyle = c.cream[3]; ctx.globalAlpha = 0.65; ctx.fillRect(sx + sway, sy - (st % 6), 1, 2);
      ctx.globalAlpha = 0.4; ctx.fillRect(sx + 2 - sway, sy - 4 - Math.floor((st % 10) / 2), 1, 2); ctx.globalAlpha = 1;
    }
    if (!p.phone && p.sofa) { const px = p.sofa.x + p.sofa.w + 5; if (!p.wait || px + 13 < p.from - 4) drawFiddleCrown(ctx, px, p.sofa.y + 28, [0, 1, 0, -1][Math.floor(f / 14) % 4], c); }
  }

  // A folding desk with an open laptop, seen from behind: its light and the papers show that somebody works there.
  function drawFloorDesk(ctx, x, y, c, f) {
    shadow(ctx, c.shade, x + 3, y + 38, 34, 3);
    rect(ctx, c.wood[0], x + 5, y + 33, 2, 6); rect(ctx, c.wood[0], x + 33, y + 33, 2, 6);
    rect(ctx, c.wood[0], x + 2, y + 30, 36, 4); rect(ctx, c.wood[3], x + 3, y + 30, 34, 2);
    rect(ctx, '#2f3a40', x + 13, y + 23, 14, 8); rect(ctx, '#56666e', x + 14, y + 24, 12, 6);
    rect(ctx, f % 10 < 5 ? '#ffd873' : '#ffb524', x + 19, y + 26, 2, 2);
    rect(ctx, c.cream[3], x + 5, y + 29, 5, 1); rect(ctx, c.cream[2], x + 5, y + 28 - (f % 24 < 12 ? 0 : 1), 4, 1);
    rect(ctx, c.terra[2], x + 31, y + 27, 3, 3);
  }

  // The desk of the BOSS. With no work, a lamp, a cup and a closed folder; at work, papers that pile up and a stamp.
  function drawChiefDesk(ctx, x, y, c, f, busy) {
    const X = x - 12, top = y + 29;
    shadow(ctx, c.shade, X + 1, top + 16, 62, 4);
    box(ctx, c.wood[0], c.wood[1], X + 2, top + 3, 60, 15);
    for (const dx of [5, 45]) { rect(ctx, c.wood[2], X + dx, top + 6, 14, 9); rect(ctx, c.wood[3], X + dx, top + 6, 14, 1); rect(ctx, c.brass[2], X + dx + 5, top + 9, 4, 1); }
    rect(ctx, c.wood[0], X, top, 64, 5); rect(ctx, c.wood[3], X + 1, top + 1, 62, 3); rect(ctx, c.wood[5], X + 1, top + 1, 62, 1);
    // Lamp, on the left.
    rect(ctx, c.brass[0], X + 4, top - 1, 7, 2); rect(ctx, c.brass[2], X + 7, top - 9, 1, 8);
    rect(ctx, c.sage[0], X + 2, top - 13, 11, 5); rect(ctx, c.sage[2], X + 3, top - 12, 9, 3); rect(ctx, busy ? c.lampRim : c.brass[1], X + 4, top - 8, 7, 1);
    if (busy) {
      const n = Math.floor(f / 8) % 6; // sheets already signed
      for (let i = 0; i <= n; i++) { rect(ctx, c.cream[0], X + 48 + (i % 2), top - 1 - i * 2, 11, 1); rect(ctx, '#fffdf6', X + 48 + (i % 2), top - 2 - i * 2, 11, 1); }
      const down = f % 8 < 3 ? 0 : 4; // the stamp goes up and down on the sheet in front
      rect(ctx, '#fffdf6', X + 25, top, 14, 3); rect(ctx, c.metal[3], X + 27, top + 1, 6, 1); if (f % 8 < 5) rect(ctx, c.terra[2], X + 34, top + 1, 3, 1);
      rect(ctx, c.wood[0], X + 34, top - 5 - down, 3, 3); rect(ctx, c.terra[1], X + 33, top - 2 - down, 5, 2);
    } else {
      rect(ctx, c.teal[1], X + 25, top - 1, 14, 3); rect(ctx, c.teal[3], X + 25, top - 1, 14, 1); rect(ctx, c.brass[3], X + 31, top, 2, 1);
      const st = Math.floor(f / 6) % 4; // the cup steams
      box(ctx, c.cream[0], c.cream[3], X + 49, top - 5, 7, 6); rect(ctx, c.cream[0], X + 56, top - 4, 2, 3);
      ctx.globalAlpha = 0.6; rect(ctx, c.cream[3], X + 51 + (st % 2), top - 8 - st, 1, 2); rect(ctx, c.cream[3], X + 53 - (st % 2), top - 7 - st, 1, 2); ctx.globalAlpha = 1;
    }
  }
  function drawChiefChair(ctx, x, y, c) {
    box(ctx, c.wood[0], c.terra[1], x + 4, y + 9, 32, 24); rect(ctx, c.terra[2], x + 6, y + 11, 28, 2);
  }

  function paint(ctx, W, H, p, f, dark, picked) {
    if (!sprite) {
      bgCanvas = document.createElement('canvas');
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 40;
    }
    const c = PAL[dark ? 'dark' : 'light'], key = `${p.planKey}|${dark ? 'd' : 'l'}`;
    if (bgKey !== key || bgCanvas.width !== W || bgCanvas.height !== H) { buildBackground(W, H, p, c, dark); bgKey = key; }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bgCanvas, 0, 0);
    paintDynamic(ctx, p, c, f, dark);
    const sCtx = sprite.getContext('2d');
    if (p.chief && !p.out.some((s) => s.chief)) { drawChiefChair(ctx, p.chief.x, p.chief.y, c); drawChiefDesk(ctx, p.chief.x, p.chief.y, c, 0, false); }
    for (const s of [...p.out].sort((a, b) => a.z - b.z || a.y - b.y)) {
      const k = s.z === 2 ? 2 : 1; sCtx.clearRect(0, 0, 40, 40);
      const g = f + s.c.seed, busy = s.c.state === 'working', hello = picked === s.c.id && f % 32 < 16;
      if (s.chief) {
        // Resting, it only looks at the desk and breathes (the first part of its movement at work, slower).
        drawChiefChair(ctx, s.x, s.y, c);
        Characters.paint(sCtx, s.c.look, 'working', busy ? g : Math.floor(g / 12) % 2 * 4, hello);
        ctx.drawImage(sprite, s.x, s.y + (busy ? -1 : Math.floor(g / 12) % 2));
        drawChiefDesk(ctx, s.x, s.y, c, g, busy);
        continue;
      }
      Characters.paint(sCtx, s.c.look, s.c.state, g, hello);
      if (!s.sit) shadow(ctx, c.shade, s.x + 10 * k, s.y + 34 * k, 20 * k, 3 * k);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite, ri(s.x), ri(s.y), 40 * k, 40 * k);
      if (s.desk) drawFloorDesk(ctx, ri(s.x), ri(s.y), c, f + s.c.seed);
    }
    drawRoomsGlassTrim(ctx, p, c);
  }

  return { plan, paint };
})();
