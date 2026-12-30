// عناصر المشهد: شخصيات طين، موبايل، شعار، أيقونات
import * as T from 'three';
export const clay = (c, r = .62, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: .18, clearcoatRoughness: .6, ...o });
export const gold = new T.MeshPhysicalMaterial({ side: T.DoubleSide, color: 0xf0b23c, metalness: .95, roughness: .22, clearcoat: .4 });
const M = (g, m, p = [0, 0, 0], s, r) => { const x = new T.Mesh(g, m); x.position.set(...p); if (s) x.scale.set(...(Array.isArray(s) ? s : [s, s, s])); if (r) x.rotation.set(...r); x.castShadow = x.receiveShadow = true; return x; };
const S = (r, w = 40) => new T.SphereGeometry(r, w, w), C = (r, l) => new T.CapsuleGeometry(r, l, 10, 24);
export { M, S, C };
export function person({ skin = 0xd9a07a, shirt = 0x4b2a86, pants = 0x2a2140, hair = 0x1d1512, hijab, glasses, beard, stache, vest, collar = 0xffffff, badge = true, dress }) {
  const g = new T.Group(), sk = clay(skin, .55), sh = clay(shirt), pa = clay(dress || pants), hr = clay(hair, .75), dark = new T.MeshPhysicalMaterial({ color: 0x140b1f, roughness: .15, clearcoat: 1 }), wh = new T.MeshBasicMaterial({ color: 0xffffff });
  const legs = new T.Group(); g.add(legs);
  if (dress) legs.add(M(new T.CylinderGeometry(.27, .43, .72, 40), pa, [0, .42, 0]));
  else for (const x of [-.15, .15]) legs.add(M(C(.125, .36), pa, [x, .38, 0]));
  for (const x of [-.16, .16]) legs.add(M(S(.15), clay(0x2b1b14, .4), [x, .08, .07], [.95, .6, 1.45]));
  if (!dress) legs.add(M(S(.3), pa, [0, .66, 0], [1.02, .62, .84]));
  const body = new T.Group(); body.position.y = .72; g.add(body);
  body.add(M(C(.31, .34), sh, [0, .33, 0], [1, 1, .82]));
  if (vest) { body.add(M(C(.325, .25), clay(vest), [0, .27, -.012], [1, 1, .84])); }
  if (!hijab) for (const s of [-1, 1]) body.add(M(new T.BoxGeometry(.15, .035, .1), clay(collar, .7), [.075 * s, .67, .2], 1, [.5, 0, -.5 * s]));
  if (badge) { body.add(M(new T.BoxGeometry(.13, .17, .02), clay(0xffffff, .4), [0, .3, .272], 1, [-.05, 0, 0])); body.add(M(new T.BoxGeometry(.08, .02, .024), clay(0x6a35b0), [0, .26, .278])); body.add(M(S(.03), gold, [0, .335, .28], [1, 1, .3])); for (const s of [-1, 1]) body.add(M(new T.BoxGeometry(.018, .3, .01), clay(0xf0b23c), [.07 * s, .52, .25], 1, [-.22, 0, .42 * s])); }
  const arm = s => { const sp = new T.Group(); sp.position.set(.335 * s, .52, 0); sp.add(M(C(.095, .2), sh, [0, -.13, 0])); const el = new T.Group(); el.position.y = -.28; el.add(M(C(.085, .16), hijab ? sh : sk, [0, -.1, 0])); el.add(M(S(.105), sk, [0, -.27, 0], [1, 1.1, .9])); el.add(M(C(.03, .05), sk, [-.075 * s, -.25, .05], 1, [.3, 0, .6 * s])); sp.add(el); body.add(sp); return { sp, el }; };
  const R = arm(-1), L = arm(1);
  body.add(M(new T.CylinderGeometry(.11, .13, .16, 24), sk, [0, .7, 0]));
  const head = new T.Group(); head.position.y = 1.12; body.add(head);
  head.add(M(S(.4, 56), sk, [0, 0, 0], [.98, 1.04, .94]));
  if (hijab) {
    const h = clay(hijab, .8), h2 = clay(new T.Color(hijab).multiplyScalar(.82).getHex(), .8);
    head.add(M(S(.455, 56), h, [0, .035, -.085], [1.02, 1.05, .98])); const ring = M(new T.TorusGeometry(.34, .062, 20, 60), h, [0, .0, .17], [.98, 1.1, 1]); head.add(ring);
    head.add(M(new T.TorusGeometry(.3, .11, 20, 50), h2, [0, -.42, .02], [1, .95, 1], [Math.PI / 2 - .12, 0, 0])); head.add(M(S(.27), h, [.04, -.52, .13], [1.05, .75, .62])); head.add(M(new T.TorusGeometry(.335, .03, 12, 50, 2.2), h2, [0, .03, .15], [1, 1.1, 1], [0, 0, .48]));
  } else {
    for (const s of [-1, 1]) head.add(M(S(.085), sk, [.39 * s, -.02, -.02], [.55, 1, .8]));
    head.add(M(new T.SphereGeometry(.425, 56, 40, 0, Math.PI * 2, 0, Math.PI * .47), hr, [0, .03, -.045], [1, 1.04, 1], [-.32, 0, 0]));
    if (!stache || beard) for (const [x, y, z, a] of [[-.16, .36, .2, .5], [.02, .4, .22, .1], [.19, .36, .18, -.4]]) head.add(M(S(.13), hr, [x, y, z], [1.25, .62, .9], [0, 0, a]));
    for (const s of [-1, 1]) head.add(M(C(.035, .09), hr, [.375 * s, .06, .07], [.7, 1, 1]));
  }
  if (beard) { const b = clay(hair, .85); head.add(M(new T.SphereGeometry(.408, 50, 30, 0, Math.PI * 2, Math.PI * .63, Math.PI * .37), b, [0, .0, .0], [.99, 1.05, .965], [.1, 0, 0])); }
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const e = new T.Group(); e.position.set(.145 * s, .045, .345); e.add(M(S(.056), dark, [0, 0, 0], [.85, 1.15, .5])); const k = M(S(.016), wh, [.016, .024, .027]); k.castShadow = false; e.add(k); head.add(e); eyes.push(e);
    const w = M(C(.017, .085), hijab ? clay(0x3a251c) : hr, [.15 * s, .17, .355], 1, [0, 0, Math.PI / 2 - .12 * s]); head.add(w); brows.push(w);
    const ch = M(S(.06), new T.MeshStandardMaterial({ color: 0xe0705f, transparent: true, opacity: .28, roughness: .9 }), [.235 * s, -.09, .3], [1, .7, .3]); ch.castShadow = false; head.add(ch);
  }
  head.add(M(S(.052), sk, [0, -.035, .39], [1, .9, .9]));
  if (glasses) { const f = new T.MeshPhysicalMaterial({ color: 0x2a1a3d, roughness: .25, clearcoat: 1 }); for (const s of [-1, 1]) head.add(M(new T.TorusGeometry(.105, .014, 12, 40), f, [.148 * s, .04, .395])); head.add(M(C(.01, .07), f, [0, .06, .41], 1, [0, 0, Math.PI / 2])); }
  if (stache) for (const s of [-1, 1]) head.add(M(C(.034, .1), hr, [.066 * s, -.118, .385], 1, [0, 0, Math.PI / 2 + .3 * s]));
  const smile = M(new T.TorusGeometry(.085, .014, 10, 30, Math.PI * .8), new T.MeshStandardMaterial({ color: 0x7d2f2a, roughness: .5 }), [0, -.125, .374], 1, [-.25, 0, Math.PI * 1.1]); smile.castShadow = false; head.add(smile);
  const mouth = new T.Group(); mouth.position.set(0, -.165, .358); mouth.rotation.x = .22; const mo = M(S(.075), new T.MeshStandardMaterial({ color: 0x5a1719, roughness: .5 }), [0, 0, 0], [1, .8, .3]); mo.castShadow = false; mouth.add(mo); const te = M(S(.05), wh, [0, .035, .012], [1, .32, .3]); te.castShadow = false; mouth.add(te); head.add(mouth);
  const api = { g, body, head, smile, R, L, eyes, brows, legs,
    pose(p) { for (const [a, k] of [[R, 'r'], [L, 'l']]) { const v = p[k]; if (v) { a.sp.rotation.set(v[0], v[1], v[2]); a.el.rotation.set(v[3], v[4] || 0, v[5] || 0); } } },
    face(t, talk = 0, seed = 0) { const b = ((t + seed * 1.7) % 3.4); const bl = b < .13 ? Math.abs(b - .065) / .065 : 1; eyes.forEach(e => e.scale.y = Math.max(.08, bl)); const o = Math.min(1, talk); mouth.visible = o > .08; smile.visible = !mouth.visible; mouth.scale.set(.75 + .3 * (1 - o), .25 + .95 * o, 1); brows.forEach(w => w.position.y = .17 + .02 * o); body.scale.y = 1 + .008 * Math.sin(t * 2.1 + seed); head.rotation.z = .035 * Math.sin(t * 1.3 + seed); head.rotation.x = .03 * Math.sin(t * 2.3 + seed) + o * .035; } };
  return api;
}
const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
export function phone(img) {
  const g = new T.Group(), W = 1.6, H = 3.36, met = new T.MeshPhysicalMaterial({ color: 0x5b3a92, metalness: .9, roughness: .25, clearcoat: .8 });
  const ex = (w, h, r, d, m, z) => { const o = new T.Mesh(new T.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 5, curveSegments: 20 }), m); o.position.z = z; o.castShadow = true; g.add(o); return o; };
  ex(W, H, .24, .12, met, -.09); ex(W - .05, H - .05, .22, .02, new T.MeshPhysicalMaterial({ color: 0x07040d, roughness: .12, clearcoat: 1 }), .04);
  for (const [y, h] of [[.75, .3], [.35, .2], [.1, .2]]) g.add(M(C(.018, h), met, [y > .5 ? .83 : -.83, y, -.03]));
  const cam = ex(.5, .5, .14, .03, met, -.17); cam.position.set(.44, 1.3, -.17); for (const [x, y] of [[.33, 1.41], [.55, 1.19]]) g.add(M(new T.CylinderGeometry(.09, .09, .05, 30), new T.MeshPhysicalMaterial({ color: 0x0b0714, roughness: .05, clearcoat: 1 }), [x, y, -.21], 1, [Math.PI / 2, 0, 0]));
  const cv = document.createElement('canvas'); cv.width = 780; cv.height = 1688; const x = cv.getContext('2d'), tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
  const sc = new T.Mesh(new T.PlaneGeometry(1.5, 1.5 * 1688 / 780), new T.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })); sc.position.z = .09; g.add(sc);
  const gl = new T.Mesh(new T.PlaneGeometry(1.5, 3.246), new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .05, roughness: .02, metalness: 0, envMapIntensity: 1.2 })); gl.position.z = .094; g.add(gl);
  // رسم الشاشة: لقطة طويلة بتمرير، رأس ثابت، ونقرة إصبع
  const draw = ({ a, b, mix = 0, y = 0, head = 0, tap, bar = '#3b1d69' }) => { y = Math.min(y, Math.max(0, img[a].height - 1624));
    x.save(); x.clearRect(0, 0, 780, 1688); x.beginPath(); x.roundRect(0, 0, 780, 1688, 92); x.clip(); x.fillStyle = '#f7f6fb'; x.fillRect(0, 0, 780, 1688);
    const st = 64, one = (n, al) => { const im = img[n]; if (!im || al <= 0) return; x.globalAlpha = al; const yy = Math.min(y, Math.max(0, im.height - (1688 - st))); x.drawImage(im, 0, yy, 780, Math.min(1688 - st, im.height - yy), 0, st, 780, Math.min(1688 - st, im.height - yy)); if (head) x.drawImage(im, 0, 0, 780, head, 0, st, 780, head); x.globalAlpha = 1; };
    one(a, 1); if (b) one(b, mix); x.fillStyle = bar; x.fillRect(0, 0, 780, st); x.fillStyle = '#fff'; x.font = '600 28px Alex'; x.textAlign = 'left'; x.fillText('9:41', 60, 43); x.beginPath(); x.roundRect(310, 14, 160, 38, 19); x.fillStyle = '#000'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(676, 22, 40, 20); x.fillStyle = '#fff'; x.fillRect(680, 26, 28, 12);
    if (tap) { const [tx0, ty0, p] = tap; const cy = ty0 - y + st; x.globalAlpha = (1 - p) * .55; x.fillStyle = '#f6b52e'; x.beginPath(); x.arc(tx0, cy, 26 + 70 * p, 0, 7); x.fill(); x.globalAlpha = Math.min(1, (1 - p) * 2) * .9; x.fillStyle = 'rgba(40,15,80,.75)'; x.beginPath(); x.arc(tx0, cy, 27, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); }
    x.restore(); tx.needsUpdate = true; };
  return { g, draw };
}
export function coin(tex, r = 1) {
  const g = new T.Group(), t = tex.clone(); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
  g.add(M(new T.CylinderGeometry(r, r, .16, 80), gold, [0, 0, 0], 1, [Math.PI / 2, 0, 0])); g.add(M(new T.TorusGeometry(r, .055, 20, 90), gold, [0, 0, .06]));
  for (const s of [1, -1]) { const d = new T.Mesh(new T.CircleGeometry(r * .97, 80), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .45 })); const bg = new T.Mesh(new T.CircleGeometry(r * .97, 80), clay(0xffffff, .5)); d.position.z = .092 * s; bg.position.z = .088 * s; if (s < 0) { d.rotation.y = bg.rotation.y = Math.PI; } g.add(bg, d); }
  return g;
}
export function rings() { const g = new T.Group(); g.add(M(new T.TorusGeometry(.32, .055, 24, 70), gold, [-.18, 0, 0], 1, [.2, .5, 0])); g.add(M(new T.TorusGeometry(.27, .045, 24, 70), new T.MeshPhysicalMaterial({ color: 0xe8e8f4, metalness: 1, roughness: .15 }), [.2, .05, .05], 1, [-.2, -.5, .2])); g.add(M(new T.OctahedronGeometry(.1), new T.MeshPhysicalMaterial({ color: 0xbfe9ff, roughness: 0, metalness: .1, clearcoat: 1 }), [.2, .36, .05])); return g; }
export function kaaba() { const g = new T.Group(); g.add(M(new T.BoxGeometry(.9, .95, .9), clay(0x17141d, .7), [0, .475, 0])); g.add(M(new T.BoxGeometry(.915, .12, .915), gold, [0, .7, 0])); g.add(M(new T.BoxGeometry(.2, .42, .02), gold, [.18, .24, .455])); g.add(M(new T.BoxGeometry(1.15, .06, 1.15), clay(0xece6dc, .4), [0, -.03, 0])); return g; }
export function plane() { const g = new T.Group(), w = clay(0xffffff, .35), gr = clay(0x1e8f6a, .4); g.add(M(C(.12, .75), w, [0, 0, 0], 1, [0, 0, Math.PI / 2])); g.add(M(new T.BoxGeometry(.24, .03, 1.15), w, [.02, -.02, 0], 1, [0, 0, 0])); g.add(M(new T.BoxGeometry(.13, .025, .45), w, [-.44, .05, 0])); g.add(M(new T.BoxGeometry(.16, .28, .03), gr, [-.45, .18, 0], 1, [0, 0, .35])); for (const s of [-1, 1]) g.add(M(C(.05, .1), gr, [.08, -.09, .3 * s], 1, [0, 0, Math.PI / 2])); return g; }
export function medic() { const g = new T.Group(), r = clay(0xe24a5c, .35); g.add(M(C(.12, .42), r)); g.add(M(C(.12, .42), r, [0, 0, 0], 1, [0, 0, Math.PI / 2])); return g; }
export function pill() { const g = new T.Group(); g.add(M(new T.CapsuleGeometry(.1, .14, 10, 24), clay(0xffffff, .3), [0, .07, 0])); g.add(M(new T.CapsuleGeometry(.102, .14, 10, 24), clay(0x3aa889, .3), [0, -.07, 0])); return g; }
export function question() { const w = new T.Group(), g = new T.Group(); g.scale.x = -1; w.add(g); g.add(M(new T.TorusGeometry(.2, .062, 20, 50, Math.PI * 1.35), gold, [0, .2, 0], [-1, 1, 1], [0, 0, -.5 * Math.PI * .35 - .25])); g.add(M(C(.062, .1), gold, [0, -.06, 0])); g.add(M(S(.078), gold, [0, -.28, 0])); return w; }
