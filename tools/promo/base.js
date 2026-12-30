import * as T from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';
export function stage(w, h) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(w, h, false); r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = .92;
  document.getElementById('gl').appendChild(r.domElement);
  const s = new T.Scene(), pm = new T.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .55;
  const k = new T.DirectionalLight(0xfff0dc, 2.6); k.position.set(3.2, 6.5, 5.5); k.castShadow = true; k.shadow.mapSize.set(1536, 1536); Object.assign(k.shadow.camera, { left: -4, right: 4, top: 6, bottom: -2, near: 1, far: 18 }); k.shadow.radius = 7; k.shadow.bias = -.0006; k.shadow.normalBias = .02; s.add(k, k.target); k.target.position.set(0, 1.4, 0);
  const rim = new T.DirectionalLight(0xa06bff, 2.4); rim.position.set(-4, 3.5, -4); s.add(rim); const f = new T.DirectionalLight(0xffc46b, .8); f.position.set(-4, 2, 4); s.add(f);
  const fl = new T.Mesh(new T.CircleGeometry(9, 60), new T.ShadowMaterial({ opacity: .38, color: 0x12042b })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
  const c = new T.PerspectiveCamera(28, w / h, .1, 60); return { r, s, c };
}
