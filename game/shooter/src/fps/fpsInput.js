// First-person controls.
// Desktop: click to lock the mouse for aiming (Esc frees it; dragging also aims), WASD / arrows
// to move (left/right arrows turn), click or F to shoot, R to reload, E to buy,
// Shift to sprint, Space to jump, C to dash.
// Touch: drag on the left to move, drag on the right to aim. Shoot with a quick tap on the right,
// with a second finger anywhere while the first one aims or moves (hold to keep firing), or FIRE.

import { CONFIG } from '../config.js';

export class FpsInput {
  constructor({ canvas, onDebug }) {
    this.keys = new Set();
    this.state = { forward: 0, strafe: 0, yaw: Math.PI, pitch: 0, fireHeld: false, firePresses: 0, buyPresses: 0, reloadPresses: 0, aim: false, sprint: false, jumpPresses: 0, dashPresses: 0, swapPresses: 0, slot: null };
    this.aimHeld = false; this.aimToggle = false; this.lookMul = 1; // lookMul: slower aiming through a scope
    this.mouseFire = false; this.touchFire = false;
    this.bot = null;
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, x: 0, y: 0 };
    this.fireTouches = new Set(); // extra fingers held down while aiming or moving: they shoot
    this.drag = null;
    this.canvas = canvas;
    // mouse sensitivity: [ and ] change it; kept on this device
    this.sens = 1;
    try { this.sens = Math.min(3, Math.max(0.3, Number(localStorage.getItem('rts-sens')) || 1)); } catch { /* default */ }
    const S = this.state, look = (dx, dy) => {
      const k = CONFIG.fps.lookSpeed * this.lookMul * this.sens;
      S.yaw -= dx * k;
      S.pitch = Math.max(-1.3, Math.min(1.3, S.pitch - dy * k));
    };

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Backquote') { onDebug(); e.preventDefault(); return; }
      if (e.repeat) return;
      if (e.code === 'KeyE') S.buyPresses++;
      if (e.code === 'KeyR') S.reloadPresses++;
      if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
        this.sens = Math.min(3, Math.max(0.3, +(this.sens * (e.code === 'BracketRight' ? 1.15 : 1 / 1.15)).toFixed(2)));
        try { localStorage.setItem('rts-sens', String(this.sens)); } catch { /* not saved */ }
        this.onSens?.(this.sens);
      }
      if (e.code === 'KeyQ') this.aimToggle = !this.aimToggle; // scope on / off
      if (e.code === 'Space') { S.jumpPresses++; e.preventDefault(); }
      if (e.code === 'KeyF') S.firePresses++;
      if (e.code === 'KeyC') S.dashPresses++;
      if (e.code === 'KeyX') S.swapPresses++;                       // other gun
      if (e.code === 'Digit1') S.slot = 0; if (e.code === 'Digit2') S.slot = 1; // a slot by number (the game ignores these while a menu is open)
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseFire = false; });

    // Mouse. Locked (the usual case): moving aims, the left button fires. Not locked (the page may not
    // allow it): dragging with the left button aims WITHOUT firing, and a click that did not drag fires once.
    this.lock = () => { // ask the browser to capture the mouse; where it will not, dragging still aims
      if (this.locked) return;
      try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
    };
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) { this.aimHeld = true; return; } // right button: look through the scope
      if (e.button !== 0) return;
      if (this.locked) { this.mouseFire = true; S.firePresses++; return; }
      // this click takes the lock (or starts an aiming drag): it does not also fire
      this.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, moved: 0 };
      this.lock();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) { this.aimHeld = false; return; }
      // not locked: a short click that barely moved is a shot
      if (this.drag && !this.locked && this.drag.moved < 6 && e.timeStamp - this.drag.t < 350 && this.lockTried) S.firePresses++;
      if (this.drag && !this.locked) this.lockTried = true; // after the first click, taps shoot
      this.mouseFire = false; this.drag = null;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.locked) {
        // some browsers report one huge jump now and then (and on lock): drop those instead of spinning the view
        const dx = e.movementX, dy = e.movementY;
        if (Math.abs(dx) > 400 || Math.abs(dy) > 400 || performance.now() - this.lockedAt < 60) return;
        look(dx, dy);
      } else if (this.drag) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
        this.drag.moved += Math.abs(dx) + Math.abs(dy);
        look(dx, dy); this.drag.x = e.clientX; this.drag.y = e.clientY;
      }
    });
    // losing or gaining the lock: nothing stays held down
    this.lockedAt = 0;
    document.addEventListener('pointerlockchange', () => { this.mouseFire = false; this.aimHeld = false; this.drag = null; if (this.locked) { this.lockedAt = performance.now(); this.lockTried = false; } });
    window.addEventListener('blur', () => { this.aimHeld = false; this.drag = null; });

    // touch: left half moves, right half aims
    const moveZone = document.getElementById('touch-zone');
    const lookZone = document.getElementById('look-zone');
    const base = document.getElementById('stick-base'), knob = document.getElementById('stick-knob');
    const extraFinger = (e) => { this.fireTouches.add(e.pointerId); S.firePresses++; e.preventDefault(); };
    const liftFinger = (e) => this.fireTouches.delete(e.pointerId);
    for (const z of [moveZone, lookZone]) { z.addEventListener('pointerup', liftFinger); z.addEventListener('pointercancel', liftFinger); }
    // The move stick, tuned for a thumb on an iPhone (player asked: "optimize the move stick for iOS too"):
    //  - it appears where the thumb lands; near an edge or the home bar its picture stays fully on screen
    //  - a small dead zone, so a resting thumb does not creep; past it the speed ramps smoothly from zero
    //  - the base follows a thumb that slides past the rim, so turning back answers at once
    //  - full push and mostly forward = sprint (the knob turns yellow)
    const ST = CONFIG.fps.stick;
    // the stick reads from where the thumb landed; only its picture is kept on screen
    const placeBase = () => {
      const r = ST.radius + 12, W = window.innerWidth, H = window.innerHeight;
      base.style.left = `${Math.min(Math.max(this.stick.ox, r), W - r)}px`; base.style.top = `${Math.min(Math.max(this.stick.oy, r), H - r - ST.bottomGap)}px`;
    };
    moveZone.addEventListener('pointerdown', (e) => {
      if (this.stick.id !== null) { extraFinger(e); return; }
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, sx: e.clientX, sy: e.clientY, t: e.timeStamp };
      try { moveZone.setPointerCapture(e.pointerId); } catch { /* older Safari */ }
      base.style.display = 'block'; base.classList.add('live'); placeBase();
      moveStick(e);
      e.preventDefault();
    });
    const moveStick = (e) => {
      const st = this.stick, m = ST.radius;
      let dx = e.clientX - st.ox, dy = e.clientY - st.oy, d = Math.hypot(dx, dy);
      if (d > m * ST.follow) { // drag the base along behind the thumb
        const pull = (d - m * ST.follow) / d;
        st.ox += dx * pull; st.oy += dy * pull; placeBase();
        dx = e.clientX - st.ox; dy = e.clientY - st.oy; d = Math.hypot(dx, dy);
      }
      if (d > m) { dx *= m / d; dy *= m / d; d = m; }
      const raw = d / m, out = raw <= ST.dead ? 0 : (raw - ST.dead) / (1 - ST.dead), k = d > 0 ? out / d : 0;
      st.x = dx * k; st.y = -dy * k; st.mag = out;
      knob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
      knob.classList.toggle('sprint', out > ST.sprintAt && st.y > ST.sprintForward);
    };
    moveZone.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick.id) moveStick(e); });
    const dropStick = () => {
      this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
      base.classList.remove('live'); base.style.display = ''; base.style.left = base.style.top = '';
      knob.style.transform = 'translate(-50%, -50%)'; knob.classList.remove('sprint');
    };
    // a call, the home swipe or the app switcher can swallow the lift: never left walking
    window.addEventListener('blur', dropStick);
    document.addEventListener('visibilitychange', () => { if (document.hidden) dropStick(); });
    for (const z of [moveZone, lookZone]) for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) z.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    const isTap = (e, start) => e.type === 'pointerup' && e.timeStamp - start.t < CONFIG.fps.tapTime * 1000
      && Math.hypot(e.clientX - start.sx, e.clientY - start.sy) < CONFIG.fps.tapSlop;
    const endStick = (e) => {
      if (e.pointerId !== this.stick.id) return;
      if (isTap(e, this.stick)) S.firePresses++; // a tap on the move side shoots too
      dropStick();
    };
    moveZone.addEventListener('pointerup', endStick);
    moveZone.addEventListener('pointercancel', endStick);
    lookZone.addEventListener('pointerdown', (e) => {
      if (this.look.id !== null) { extraFinger(e); return; }
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp };
      lookZone.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.look.id) return;
      look((e.clientX - this.look.x) * 1.4, (e.clientY - this.look.y) * 1.4);
      this.look.x = e.clientX; this.look.y = e.clientY;
    });
    const endLook = (e) => {
      if (e.pointerId !== this.look.id) return;
      // a quick tap that barely moved is a shot, not an aim
      if (isTap(e, this.look)) S.firePresses++; // timed from when the finger touched and lifted
      this.look.id = null;
    };
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);

    // The small touch buttons, tuned for iOS like FIRE (player asked: "optimize the other touch buttons for iOS too"):
    // the finger is captured (a press is not lost or cut short when the thumb rolls off the edge), a drag that starts
    // on a button still aims, and a long press never opens the callout, a selection or the magnifier.
    const hold = (id, down, up) => {
      const el = document.getElementById(id);
      let held = null;
      const stop = (e) => { if (!held || (e && e.pointerId !== held.id)) return; held = null; up(); el.classList.remove('down'); };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (held) return;
        held = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { el.setPointerCapture(e.pointerId); } catch { /* older Safari: the window listeners follow it */ }
        down(); el.classList.add('down');
      });
      window.addEventListener('pointermove', (e) => {
        if (!held || e.pointerId !== held.id) return;
        look((e.clientX - held.x) * CONFIG.fps.fireDragLook, (e.clientY - held.y) * CONFIG.fps.fireDragLook);
        held.x = e.clientX; held.y = e.clientY;
      });
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('blur', () => stop());
      for (const t of ['touchstart', 'contextmenu', 'gesturestart']) el.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    };
    // FIRE, tuned for a thumb on an iPhone (player asked to optimise it for iOS):
    //  - the finger is captured, so sliding off the button keeps firing until it lifts
    //  - dragging while it is held aims, so one thumb can shoot and track a target
    //  - the touch never starts a text selection, a callout or the magnifier
    {
      const el = document.getElementById('attack-btn');
      this.fireTouch = null;
      const stop = (e) => { if (!this.fireTouch || (e && e.pointerId !== this.fireTouch.id)) return; this.fireTouch = null; this.touchFire = false; el.classList.remove('down'); };
      el.addEventListener('pointerdown', (e) => {
        if (this.fireTouch) return;
        this.fireTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { el.setPointerCapture(e.pointerId); } catch { /* older Safari: the window listeners below still follow it */ }
        this.touchFire = true; S.firePresses++; el.classList.add('down');
        e.preventDefault(); e.stopPropagation();
      });
      window.addEventListener('pointermove', (e) => {
        const f = this.fireTouch;
        if (!f || e.pointerId !== f.id) return;
        look((e.clientX - f.x) * CONFIG.fps.fireDragLook, (e.clientY - f.y) * CONFIG.fps.fireDragLook);
        f.x = e.clientX; f.y = e.clientY;
      });
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('blur', () => stop());
      document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); // a call or the home swipe: never left firing
      for (const t of ['touchstart', 'contextmenu', 'gesturestart']) el.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    }
    hold('buy-btn', () => { S.buyPresses++; }, () => {});
    hold('reload-btn', () => { S.reloadPresses++; }, () => {});
    hold('swap-btn', () => { S.swapPresses++; }, () => {});
    // mouse wheel: down = slot 2, up = slot 1 (by direction, so a long or slow scroll cannot flip back and forth)
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (e.deltaY) S.slot = e.deltaY > 0 ? 1 : 0; }, { passive: false });
    hold('jump-btn', () => { S.jumpPresses++; }, () => {});
    hold('dash-btn', () => { S.dashPresses++; }, () => {});
    hold('scope-btn', () => { this.aimToggle = !this.aimToggle; }, () => {});
  }

  get locked() { return document.pointerLockElement === this.canvas; }

  // Called once per frame (or per step for bots). Presses stay until the game uses them.
  sample(dt) {
    const S = this.state;
    if (this.bot) {
      const b = this.bot;
      Object.assign(S, { forward: b.forward, strafe: b.strafe, yaw: b.yaw, pitch: b.pitch, fireHeld: b.fire });
      if (b.buy) { S.buyPresses++; b.buy = false; }
      S.aim = !!b.aim; S.sprint = !!b.sprint;
      if (b.dash) { S.dashPresses++; b.dash = false; }
      if (b.jump) { S.jumpPresses++; b.jump = false; }
      return S;
    }
    const k = this.keys;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const str = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
    S.yaw += turn * CONFIG.fps.turnKeys * dt;
    S.forward = fwd + this.stick.y;
    S.strafe = str + this.stick.x;
    S.aim = this.aimHeld || this.aimToggle;
    S.fireHeld = this.mouseFire || this.touchFire || this.fireTouches.size > 0 || k.has('KeyF');
    // sprint: hold Shift, or push the touch stick (nearly) all the way forward
    S.sprint = k.has('ShiftLeft') || k.has('ShiftRight') || (this.stick.id !== null && this.stick.mag > CONFIG.fps.stick.sprintAt && this.stick.y > CONFIG.fps.stick.sprintForward);
    return S;
  }
}
