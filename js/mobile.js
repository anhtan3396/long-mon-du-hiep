// Điều khiển cho điện thoại, chơi màn hình NGANG:
//   - màn hình dọc → hiện lớp phủ nhắc xoay ngang; Android thì thử khóa ngang khi vào toàn màn hình
//   - cần điều khiển ảo (nửa trái màn hình, chạm đâu hiện cần ở đó)
//   - nút Đánh to ở góc phải dưới (giữ để đánh liên tục con gần nhất), 4 nút chiêu xếp quanh
//   - nút Treo máy (bật/tắt tự luyện công) nổi bật
// Chạm nhanh vào vùng cần điều khiển (không kéo) vẫn được chuyển cho game như một cú chạm thường,
// để bấm được NPC, cửa ra, rương ở nửa trái màn hình.
// Bật thử trên máy tính: thêm ?touch=1 vào URL.

const $ = (id) => document.getElementById(id);
const DEAD = 12; // px: kéo ít hơn mức này thì coi là chạm, không phải đi
const RADIUS = 56; // px: bán kính cần

export function isTouch() {
  return (
    new URLSearchParams(location.search).has('touch') || matchMedia('(pointer: coarse)').matches
  );
}

export class Mobile {
  constructor(g) {
    this.g = g;
    this.stick = null; // { id, x0, y0, x, y, t0, moved }
    this.attackHeld = false;
    document.body.classList.add('touch');
    this.buildDom();
    this.bindStick();
    this.bindButtons();
    this.bindOrientation();
    this.loop();
  }

  buildDom() {
    const ui = $('ui');
    const add = (html) => {
      const t = document.createElement('template');
      t.innerHTML = html.trim();
      const n = t.content.firstChild;
      ui.append(n);
      return n;
    };
    this.zone = add('<div id="stickZone"></div>');
    this.base = add('<div id="stickBase" hidden><div id="stickKnob"></div></div>');
    this.knob = this.base.firstChild;
    this.atk = add('<button id="atkBtn" class="mbtn" hidden>Đánh</button>');
    this.autoBtn = add('<button id="autoBtnM" class="mbtn" hidden>Treo<br>máy</button>');
    this.rotate = add(
      '<div id="rotate"><div class="phone"></div><p>Xoay ngang điện thoại để chơi</p></div>',
    );
  }

  // hiện các nút khi đã vào game (HUD hiện), ẩn ở màn tạo nhân vật
  syncVisible() {
    const inGame = !$('hud').hidden;
    this.zone.hidden = !inGame;
    this.atk.hidden = !inGame;
    this.autoBtn.hidden = !inGame;
    if (!inGame) this.base.hidden = true;
    this.autoBtn.classList.toggle('on', !!this.g.auto?.on);
  }

  bindStick() {
    const z = this.zone;
    z.addEventListener('pointerdown', (e) => {
      if (this.stick) return;
      e.preventDefault();
      z.setPointerCapture(e.pointerId);
      this.stick = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        x: e.clientX,
        y: e.clientY,
        t0: performance.now(),
        moved: false,
      };
      this.base.style.left = e.clientX + 'px';
      this.base.style.top = e.clientY + 'px';
      this.knob.style.transform = 'translate(-50%,-50%)';
      this.base.hidden = false;
    });
    z.addEventListener('pointermove', (e) => {
      const s = this.stick;
      if (!s || s.id !== e.pointerId) return;
      s.x = e.clientX;
      s.y = e.clientY;
      let dx = s.x - s.x0,
        dy = s.y - s.y0;
      const d = Math.hypot(dx, dy);
      if (d > DEAD && !s.moved) {
        s.moved = true;
        if (this.g.auto?.on) this.g.auto.stop('Đã chuyển sang điều khiển tay');
      }
      if (d > RADIUS) {
        dx = (dx / d) * RADIUS;
        dy = (dy / d) * RADIUS;
      }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    });
    const end = (e) => {
      const s = this.stick;
      if (!s || s.id !== e.pointerId) return;
      this.stick = null;
      this.base.hidden = true;
      const P = this.g.player;
      if (s.moved) {
        if (P && P.order && P.order.type === 'move') P.order = null;
        if (P) P.path = null;
      } else if (performance.now() - s.t0 < 350) {
        this.forwardTap(s.x0, s.y0); // chạm nhanh → đưa cho game xử lý như chạm thường
      }
    };
    z.addEventListener('pointerup', end);
    z.addEventListener('pointercancel', end);
  }

  forwardTap(x, y) {
    const cv = $('view');
    const o = { clientX: x, clientY: y, button: 0, bubbles: true, pointerType: 'touch' };
    cv.dispatchEvent(new PointerEvent('pointermove', o));
    cv.dispatchEvent(new PointerEvent('pointerdown', o));
    dispatchEvent(new PointerEvent('pointerup', o));
  }

  bindButtons() {
    const hold = (btn, on) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        on(true);
      });
      const off = () => on(false);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
    };
    hold(this.atk, (v) => {
      this.attackHeld = v;
      this.atk.classList.toggle('on', v);
      if (v) this.attackNearest();
    });
    this.autoBtn.addEventListener('click', () => {
      this.g.auto.toggle();
      this.syncVisible();
    });
    // dòng nhắc "按 Z 停止" → chạm để tắt
    $('autotag').addEventListener('click', () => this.g.auto.on && this.g.auto.toggle(false));
  }

  attackNearest() {
    const g = this.g,
      P = g.player;
    if (!P || !P.alive) return;
    if (g.auto.on) g.auto.stop('Đã chuyển sang điều khiển tay');
    if (P.order && P.order.type === 'attack' && P.order.e.alive) return;
    let best = null,
      bd = 16;
    for (const e of g.enemies)
      if (e.alive && e.root.visible) {
        const d = Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    if (best) {
      P.order = { type: 'attack', e: best };
      P.path = null;
    }
  }

  // chuyển hướng cần (trên màn hình) thành hướng đi trên mặt đất, theo góc camera
  stickMove() {
    const s = this.stick,
      g = this.g,
      P = g.player;
    if (!s || !s.moved || !P || !P.alive) return;
    let jx = s.x - s.x0,
      jy = s.y - s.y0;
    const d = Math.hypot(jx, jy);
    if (d < DEAD) return;
    jx /= d;
    jy /= d;
    const f = { x: 0, z: 0 };
    const v = g.camera.getWorldDirection(
      g._tmpV || (g._tmpV = new g.camera.position.constructor()),
    );
    const l = Math.hypot(v.x, v.z) || 1;
    f.x = v.x / l;
    f.z = v.z / l;
    const r = { x: -f.z, z: f.x }; // bên phải màn hình
    const step = 2.2;
    const tx = P.p.x + (r.x * jx - f.x * jy) * step,
      tz = P.p.z + (r.z * jx - f.z * jy) * step;
    if (P.order && P.order.type === 'move') {
      P.order.x = tx;
      P.order.z = tz;
      P.order.dirty = true;
    } else P.order = { type: 'move', x: tx, z: tz, dirty: true };
  }

  bindOrientation() {
    const portrait = matchMedia('(orientation: portrait)');
    const upd = () => document.body.classList.toggle('portrait', portrait.matches);
    portrait.addEventListener?.('change', upd);
    upd();
    // Android Chrome: vào toàn màn hình rồi khóa ngang ở lần chạm đầu. iOS không hỗ trợ, chỉ có lớp nhắc.
    const tryLock = async () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen)
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        await screen.orientation?.lock?.('landscape');
      } catch (e) {
        /* trình duyệt không cho: bỏ qua */
      }
    };
    addEventListener('pointerdown', tryLock, { once: true });
  }

  loop() {
    let t = 0,
      last = performance.now();
    const step = (now) => {
      const dt = now - last;
      last = now;
      t += dt;
      if (t > 110) {
        t = 0;
        this.syncVisible();
        this.stickMove();
        if (this.attackHeld) this.attackNearest();
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
