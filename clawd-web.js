/* =====================================================================
   clawd-web.js  -  Clawd the crab, as a LARGE pixel mascot that lives on
   any web page. Walks along the bottom, idles, blinks, and on a LEFT-CLICK
   says something friendly + waves. Left-click only; non-intrusive (clicks
   anywhere else pass straight through to your page).

   Embed:   <script src="clawd-web.js" defer></script>
   Options (optional): <script src="clawd-web.js" data-size="9" data-lang="vi" defer></script>
      data-size : pixel scale (default 9 = large, ~170px tall)
      data-lang : "vi" | "en"  (default: auto from the browser)
   ===================================================================== */
(function () {
  "use strict";
  if (window.__clawdWeb) return;           // only one on a page
  window.__clawdWeb = true;

  var S = document.currentScript || (function () {
    var a = document.getElementsByTagName("script"); return a[a.length - 1];
  })();
  var SCALE = Math.max(4, parseInt((S && S.getAttribute("data-size")) || "12", 10));   // "kich thuoc lon" (12 -> ~144x96)
  var langAttr = (S && S.getAttribute("data-lang")) || "";
  var EN = langAttr ? langAttr.toLowerCase().indexOf("en") === 0
                    : (navigator.language || "vi").toLowerCase().indexOf("vi") !== 0;

  // ---- colours (EXACTLY Clawd.exe: body/claws/legs all one orange, eyes dark) ----
  var ORANGE = "#d97757", EYE = "#191919";   // Theme.DefaultBody + Theme.Dark from the desktop app

  var LINES = EN ? [
    "Hi there! I'm Clawd \uD83E\uDD80",
    "Did you Sync with Central yet?",
    "Time for a sip of water \uD83D\uDCA7",
    "Need a drawing checked? Call me!",
    "Tip: press EQ to space things evenly.",
    "Don't forget to save your work!",
    "BIM is more fun with a crab around \uD83D\uDE04",
    "Click me again for more!",
    "Stretch those shoulders, you've earned it.",
    "Pinch pinch! \uD83E\uDD80"
  ] : [
    "Ch\u00e0o b\u1ea1n! M\u00ecnh l\u00e0 Clawd \uD83E\uDD80",
    "\u0110\u00e3 Sync with Central ch\u01b0a?",
    "U\u1ed1ng ng\u1ee5m n\u01b0\u1edbc \u0111i n\u00e8 \uD83D\uDCA7",
    "C\u1ea7n ki\u1ec3m b\u1ea3n v\u1ebd? G\u1ecdi m\u00ecnh!",
    "M\u1eb9o: b\u1ea5m EQ \u0111\u1ec3 chia \u0111\u1ec1u kho\u1ea3ng c\u00e1ch.",
    "\u0110\u1eebng qu\u00ean l\u01b0u b\u00e0i nha!",
    "C\u00f3 m\u00ecnh th\u00ec BIM vui h\u01a1n \uD83D\uDE04",
    "B\u1ea5m m\u00ecnh l\u1ea7n n\u1eefa xem!",
    "V\u01b0\u01a1n vai t\u00ed cho \u0111\u1ee1 m\u1ecfi nha.",
    "K\u1eb9p k\u1eb9p! \uD83E\uDD80"
  ];

  // ---- overlay layers ----
  var box = document.createElement("div");
  box.style.cssText = "position:fixed;inset:0;z-index:2147483600;pointer-events:none;overflow:hidden";
  var cv = document.createElement("canvas");
  cv.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
  var hit = document.createElement("div");       // only this captures clicks (over the crab)
  hit.style.cssText = "position:absolute;pointer-events:auto;cursor:pointer";
  hit.setAttribute("aria-label", "Clawd");
  var bub = document.createElement("div");
  bub.style.cssText = "position:absolute;pointer-events:none;max-width:260px;background:#cd6a4a;color:#fff;" +
    "font:600 15px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;padding:10px 14px;" +
    "border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.22);opacity:0;transform:translateY(6px);" +
    "transition:opacity .18s,transform .18s;white-space:normal";
  box.appendChild(cv); box.appendChild(bub); box.appendChild(hit);
  (document.body || document.documentElement).appendChild(box);

  var ctx = cv.getContext("2d");
  function resize() {
    var dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  addEventListener("resize", resize);

  // ---- crab state ----
  var CW = 12, CH = 8;                            // crab grid (units) - matches Clawd.exe (12 wide x 8 tall)
  var pxW = CW * SCALE, pxH = CH * SCALE;
  var x = innerWidth * 0.5, dir = 1, speed = 0.45 * (SCALE / 9);
  var baseY = function () { return innerHeight - pxH - 6; };
  var y = baseY();
  var t = 0, state = "walk", stateT = 0, blink = 0, wave = 0, hop = 0, bubbleUntil = 0, fallV = 0;

  function say() {
    bub.textContent = LINES[(Math.random() * LINES.length) | 0];
    placeBubble();
    bub.style.opacity = "1"; bub.style.transform = "translateY(0)";
    bubbleUntil = performance.now() + 3800;
    state = "wave"; stateT = 0; wave = 0; hop = 1;
  }
  // Left-click = talk.  Left-press + move = drag the crab anywhere; on drop it parachutes back
  // down. Move/up are on WINDOW (not the hit-box) so dragging never drops when the cursor leaves
  // the crab, and it works even where setPointerCapture isn't available. Left button only.
  var dragging = false, offX = 0, offY = 0, downX = 0, downY = 0, moved = false;
  hit.style.touchAction = "none";
  function startDrag(e) {
    if (e.button !== undefined && e.button !== 0) return;   // left only
    dragging = true; moved = false;
    offX = e.clientX - x; offY = e.clientY - y;
    downX = e.clientX; downY = e.clientY;
    hit.style.cursor = "grabbing";
    e.preventDefault();
  }
  function moveDrag(e) {
    if (!dragging) return;
    x = e.clientX - offX; y = e.clientY - offY;
    x = Math.max(0, Math.min(innerWidth - pxW, x));
    y = Math.max(0, Math.min(innerHeight - pxH, y));
    if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 4) { moved = true; state = "drag"; bubbleUntil = 0; bub.style.opacity = "0"; }
    e.preventDefault();
  }
  function endDrag() {
    if (!dragging) return;
    dragging = false; hit.style.cursor = "pointer";
    if (moved) state = "fall"; else say();          // moved -> parachute down; tap -> talk
  }
  if ("PointerEvent" in window) {
    hit.addEventListener("pointerdown", startDrag);
    window.addEventListener("pointermove", moveDrag, { passive: false });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  } else {   // fallback for old engines
    hit.addEventListener("mousedown", startDrag);
    window.addEventListener("mousemove", moveDrag);
    window.addEventListener("mouseup", endDrag);
  }

  function placeBubble() {
    var bx = x + pxW / 2 - bub.offsetWidth / 2;
    bx = Math.max(8, Math.min(innerWidth - bub.offsetWidth - 8, bx));
    bub.style.left = bx + "px";
    bub.style.top = (y - bub.offsetHeight - 10) + "px";
  }

  // Pixel-exact Clawd.exe sprite. Grid unit = SCALE. Everything is one orange except the two
  // dark eye bars - identical geometry to the desktop app's OnPaint:
  //   body  : 8x6 block at x=2            claws : 2x2 at x=0 and x=10 (y=3)
  //   legs  : 1-wide at x=2,4,7,9 (y=6), length 2 (alternating 2/1 while walking)
  //   eyes  : 1-wide x 2-tall dark bars at x=4,8 (facing right) / 3,7 (facing left), y=1
  function drawCrab() {
    var s = SCALE;
    var facingRight = dir >= 0;
    var f = state === "walk" ? (Math.floor(t * 0.25) % 2) : 0;   // leg animation frame
    var armR = (state === "wave" && Math.sin(wave * 0.5) > 0) ? -1 : 0;   // right claw waves up
    var armL = 0;
    if (state === "fall") { armL = -1; armR = -1; }               // both claws up, holding the chute

    // parachute (same look as the desktop app's parachute gesture) while drifting down
    if (state === "fall") {
      var cx = 6 * s, topY = -6 * s;
      ctx.fillStyle = "#cd6a4a";
      ctx.fillRect(cx - 3 * s, topY, 6 * s, s);
      ctx.fillRect(cx - 4.5 * s, topY + s, 9 * s, s);
      ctx.fillRect(cx - 5.5 * s, topY + 2 * s, 11 * s, s);
      ctx.strokeStyle = EYE; ctx.lineWidth = Math.max(1, s / 5);
      ctx.beginPath();
      ctx.moveTo(cx - 5 * s, topY + 3 * s); ctx.lineTo(1 * s, 3 * s);
      ctx.moveTo(cx + 5 * s, topY + 3 * s); ctx.lineTo(11 * s, 3 * s);
      ctx.moveTo(cx, topY + 3 * s); ctx.lineTo(cx, 0);
      ctx.stroke();
    }

    ctx.fillStyle = ORANGE;
    ctx.fillRect(2 * s, 0, 8 * s, 6 * s);                         // body
    ctx.fillRect(0, (3 + armL) * s, 2 * s, 2 * s);                // left claw
    ctx.fillRect(10 * s, (3 + armR) * s, 2 * s, 2 * s);          // right claw
    var legs = [2, 4, 7, 9];
    for (var i = 0; i < 4; i++) {
      var len = state === "walk" ? (((i % 2) === f) ? 2 : 1) : 2;
      ctx.fillRect(legs[i] * s, 6 * s, s, len * s);
    }

    ctx.fillStyle = EYE;
    var e1 = facingRight ? 4 : 3, e2 = facingRight ? 8 : 7;
    if (blink > 0) {                                              // closed = thin line
      var thin = Math.max(1, (s / 3) | 0);
      ctx.fillRect(e1 * s, 2 * s, s, thin); ctx.fillRect(e2 * s, 2 * s, s, thin);
    } else {
      ctx.fillRect(e1 * s, s, s, 2 * s); ctx.fillRect(e2 * s, s, s, 2 * s);
    }
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(40, now - last); last = now; t += dt / 16;
    stateT += dt / 16;

    // blink occasionally
    if (blink > 0) blink -= dt / 16; else if (Math.random() < 0.004) blink = 6;

    if (state === "walk") {
      x += dir * speed * (dt / 16) * 4;
      if (x < 6) { x = 6; dir = 1; }
      if (x > innerWidth - pxW - 6) { x = innerWidth - pxW - 6; dir = -1; }
      if (stateT > 180 && Math.random() < 0.01) { state = "idle"; stateT = 0; }
    } else if (state === "idle") {
      if (stateT > 90) { state = "walk"; stateT = 0; if (Math.random() < 0.5) dir = -dir; }
    } else if (state === "wave") {
      wave += dt / 16;
      hop = Math.max(0, Math.sin(wave * 0.4)) * SCALE * 0.6;
      if (wave > 16) { state = "walk"; stateT = 0; wave = 0; hop = 0; }
    } else if (state === "fall") {
      // Parachute drift: slow, steady descent with a gentle side-to-side sway.
      y += 1.5 * (dt / 16);
      x += Math.sin(t * 0.12) * 0.9 * (dt / 16);
      x = Math.max(6, Math.min(innerWidth - pxW - 6, x));
      var floor = baseY();
      if (y >= floor) { y = floor; state = "walk"; stateT = 0; x = Math.max(6, Math.min(innerWidth - pxW - 6, x)); }
    }

    // While dragging / falling the position is free; otherwise sit on the floor (with hop).
    if (state !== "drag" && state !== "fall") y = baseY() - hop;

    // keep hit-box on the crab
    hit.style.left = Math.round(x) + "px"; hit.style.top = Math.round(y) + "px";
    hit.style.width = pxW + "px"; hit.style.height = pxH + "px";

    if (bubbleUntil) {
      if (now > bubbleUntil) { bub.style.opacity = "0"; bub.style.transform = "translateY(6px)"; bubbleUntil = 0; }
      else placeBubble();
    }

    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    drawCrab();
    ctx.restore();

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // greet once shortly after load
  setTimeout(say, 1200);
})();
