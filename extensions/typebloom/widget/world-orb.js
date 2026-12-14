/* Typebloom — Official 3D AtAt ORB Actor (Gardening Props, Hats & Cross-Fade Animation) */
window.createBloomOrbActor = function createBloomOrbActor(THREE, loadGlb, enableShadows, getAnimData, animPromise, opts) {
  const CUSTOM_HATS = {
    fisher: "assets/orb/hat_fisher.glb",
    crown:  "assets/orb/hat_crown.glb",
  };

  const root = new THREE.Group();
  opts.parent.add(root);

  const feetPivot = new THREE.Group();
  root.add(feetPivot);

  // Bottom-anchored bodyPivot so volume-preserving squash & stretch presses into the ground
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, -0.88, 0);
  root.add(bodyPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.88, 0);
  bodyPivot.add(headPivot);

  const modelGroup = new THREE.Group(); headPivot.add(modelGroup);
  const customHatMount = new THREE.Group(); headPivot.add(customHatMount);
  const propPivot = new THREE.Group(); headPivot.add(propPivot);

  function tagHitMesh(obj) {
    if (!obj) return;
    obj.traverse(function (o) {
      if (o.isMesh) {
        if (opts.hitKind) o.userData.hitKind = opts.hitKind;
        if (opts.miniTarget) o.userData.miniTarget = opts.miniTarget;
      }
    });
  }

  const hasProp = !!(opts.withCan || opts.withBasket);
  let leftFoot = null, rightFoot = null;
  if (hasProp) {
    const limbMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ec, roughness: 0.36, clearcoat: 0.18 });
    const limbGeo = new THREE.SphereGeometry(1.0, 18, 14);
    if (opts.withCan) {
      const hand = new THREE.Mesh(limbGeo, limbMat);
      hand.scale.set(0.075, 0.070, 0.075);
      hand.position.set(-0.02, 0.01, 0.0);
      tagHitMesh(hand);
      propPivot.add(hand);
    }
    leftFoot = new THREE.Mesh(limbGeo, limbMat);
    leftFoot.scale.set(0.20, 0.14, 0.23); leftFoot.position.set(-0.30, -0.92, 0.40); tagHitMesh(leftFoot); feetPivot.add(leftFoot);
    rightFoot = new THREE.Mesh(limbGeo, limbMat);
    rightFoot.scale.set(0.20, 0.14, 0.23); rightFoot.position.set(0.30, -0.92, 0.40); tagHitMesh(rightFoot); feetPivot.add(rightFoot);
  }

  const actor = {
    root: root,
    meshes: [],
    hatId: opts.hatId || "none",
    customHatNode: null,
    propNode: null,
    propFile: "",
    clip: opts.defaultClip || "available",
    clipTime: 0,
    oneshot: "",
    oneshotTime: 0,
    oneshotQueue: [],
    prevClip: "",
    prevTime: 0,
    blendT: 1.0,
    blendDur: 0.24,
    gazeYaw: opts.baseYaw || 0.20,
    gazePitch: opts.basePitch || -0.40,
    gazeRoll: 0,
    targetYaw: opts.baseYaw || 0.20,
    targetPitch: opts.basePitch || -0.40,
    targetRoll: 0,
    squash: 1.0,
    squashVel: 0,
    hopY: 0,
    hopVel: 0,
    propBasePitch: opts.propPitch != null ? opts.propPitch : 0.08,
    propPitch: opts.propPitch != null ? opts.propPitch : 0.08,
    propPitchVel: 0,
    propYaw: opts.propYaw != null ? opts.propYaw : 0.0,
    propMount: opts.propMount || new THREE.Vector3(0.74, -0.14, 0.50),
    propScale: opts.propScale || 1.0,
    celebrateTimer: 0,
    walkBlend: 0,
    walkPhase: 0,
    tintHex: opts.tintHex || null,
    visible: opts.visible !== false,
    ready: false,
  };
  root.visible = actor.visible;

  let hatReqSeq = 0;
  let propReqSeq = 0;

  actor.setHat = async function (nextHat) {
    const req = ++hatReqSeq;
    actor.hatId = nextHat || "none";
    while (customHatMount.children.length) customHatMount.remove(customHatMount.children[0]);
    actor.customHatNode = null;
    if (CUSTOM_HATS[actor.hatId]) {
      const hn = await loadGlb(CUSTOM_HATS[actor.hatId]);
      if (hn && req === hatReqSeq && actor.hatId === nextHat) {
        while (customHatMount.children.length) customHatMount.remove(customHatMount.children[0]);
        const clone = hn.clone(true);
        enableShadows(clone, true, false);
        tagHitMesh(clone);
        customHatMount.add(clone);
        actor.customHatNode = clone;
      }
    }
  };

  actor.setProp = async function (propFile) {
    if (!hasProp || actor.propFile === propFile) return;
    const req = ++propReqSeq;
    actor.propFile = propFile;
    if (actor.propNode) { propPivot.remove(actor.propNode); actor.propNode = null; }
    const pn = await loadGlb(propFile);
    if (pn && req === propReqSeq && actor.propFile === propFile) {
      if (actor.propNode) { propPivot.remove(actor.propNode); actor.propNode = null; }
      const clone = pn.clone(true);
      enableShadows(clone, true, false);
      tagHitMesh(clone);
      propPivot.add(clone);
      actor.propNode = clone;
    }
  };

  actor.setClip = function (name) {
    if (!name || actor.clip === name) return;
    const animData = getAnimData();
    if (!animData || !animData.clips || !animData.clips[name]) {
      actor.clip = name;
      return;
    }
    if (!actor.oneshot) {
      actor.prevClip = actor.clip;
      actor.prevTime = actor.clipTime;
      actor.blendT = 0.0;
    }
    actor.clip = name;
    actor.clipTime = 0;
  };

  actor.playOneshot = function (name, queueAfter) {
    const animData = getAnimData();
    if (!animData || !animData.clips || !animData.clips[name]) return;
    actor.prevClip = actor.oneshot || actor.clip;
    actor.prevTime = actor.oneshot ? actor.oneshotTime : actor.clipTime;
    actor.oneshot = name;
    actor.oneshotTime = 0;
    actor.oneshotQueue = Array.isArray(queueAfter) ? queueAfter.slice() : [];
    actor.blendT = 0.0;
  };

  actor.impulseSquash = function (dv) { actor.squashVel += dv; };
  actor.hop = function (vy) {
    actor.hopVel = Math.max(actor.hopVel, vy);
    actor.squashVel += 2.6;
  };
  actor.nudgeProp = function (strength) {
    const k = strength || 1.0;
    actor.propPitchVel += 2.4 * k;
    actor.squashVel -= 1.0 * k;
  };
  actor.celebrate = function (isBig) {
    actor.celebrateTimer = 1.45;
    actor.hop(isBig ? 3.2 : 2.3);
    actor.playOneshot("happy");
  };

  const tmpMat = new THREE.Matrix4(), tmpM1 = new THREE.Matrix4();
  const prevMat = new THREE.Matrix4(), curMat = new THREE.Matrix4();
  const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3();
  const p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), s1 = new THREE.Vector3();
  const pb0 = new THREE.Vector3(), qb0 = new THREE.Quaternion(), sb0 = new THREE.Vector3();
  const pb1 = new THREE.Vector3(), qb1 = new THREE.Quaternion(), sb1 = new THREE.Vector3();
  const bodyMat = new THREE.Matrix4(), propLocal = new THREE.Matrix4();
  const propQuat = new THREE.Quaternion(), propEuler = new THREE.Euler(0, 0, 0, "YXZ");
  const propScaleVec = new THREE.Vector3();

  function isNonZeroMatSlice(buf, off) {
    if (!buf || off + 16 > buf.length) return false;
    return (buf[off] * buf[off] + buf[off + 1] * buf[off + 1] + buf[off + 2] * buf[off + 2]) > 0.0001;
  }

  function sampleClipMatrix(animData, clip, nm, timeSec, out) {
    const rest = animData.rest ? animData.rest[nm] : null;
    if (!clip) {
      return rest ? out.fromArray(rest) : out.identity();
    }
    const dur = Math.max(0.1, clip.duration || 1.0);
    const t = clip.loop ? ((timeSec % dur) + dur) % dur : Math.max(0, Math.min(dur, timeSec));
    const fPos = t * (clip.sampleRate || 15);
    const i0 = Math.floor(fPos), frac = fPos - i0;
    let key = nm;
    if (clip.tracks && !clip.tracks[key] && clip.trackAliases && clip.trackAliases[key]) key = clip.trackAliases[key];
    const track = clip.tracks ? clip.tracks[key] : null;
    if (!track || track.count === 0) return rest ? out.fromArray(rest) : out.identity();
    const buf = track.data;
    if (track.count === 1) return out.fromArray(buf, 0);
    const idx0 = Math.max(0, Math.min(track.count - 1, i0));
    const idx1 = Math.max(0, Math.min(track.count - 1, i0 + 1));
    const off0 = idx0 * 16, off1 = idx1 * 16;
    if (idx0 === idx1 || frac < 0.001 || !isNonZeroMatSlice(buf, off0) || !isNonZeroMatSlice(buf, off1)) {
      return out.fromArray(buf, off0);
    }
    tmpMat.fromArray(buf, off0).decompose(p0, q0, s0);
    tmpM1.fromArray(buf, off1).decompose(p1, q1, s1);
    p0.lerp(p1, frac); q0.slerp(q1, frac); s0.lerp(s1, frac);
    return out.compose(p0, q0, s0);
  }

  const tmpColorOut = [1, 1, 1];
  function sampleClipColor(clip, nm, timeSec) {
    if (!clip || !clip.colorTracks) return null;
    const tr = clip.colorTracks[nm];
    if (!tr || tr.count === 0) return null;
    const buf = tr.data;
    if (tr.count === 1) {
      tmpColorOut[0] = buf[0]; tmpColorOut[1] = buf[1]; tmpColorOut[2] = buf[2];
      return tmpColorOut;
    }
    const dur = Math.max(0.1, clip.duration || 1.0);
    const t = clip.loop ? ((timeSec % dur) + dur) % dur : Math.max(0, Math.min(dur, timeSec));
    const fPos = t * (clip.sampleRate || 15);
    const i0 = Math.max(0, Math.min(tr.count - 1, Math.floor(fPos)));
    const i1 = Math.max(0, Math.min(tr.count - 1, i0 + 1));
    const f = fPos - i0;
    const o0 = i0 * 3, o1 = i1 * 3;
    tmpColorOut[0] = buf[o0] + (buf[o1] - buf[o0]) * f;
    tmpColorOut[1] = buf[o0 + 1] + (buf[o1 + 1] - buf[o0 + 1]) * f;
    tmpColorOut[2] = buf[o0 + 2] + (buf[o1 + 2] - buf[o0 + 2]) * f;
    return tmpColorOut;
  }

  function sampleBlendedMatrix(animData, prevC, prevT, curC, curT, blendAlpha, nm, out) {
    sampleClipMatrix(animData, curC, nm, curT, curMat);
    if (blendAlpha >= 0.999 || !prevC) return out.copy(curMat);
    sampleClipMatrix(animData, prevC, nm, prevT, prevMat);
    if (Math.abs(prevMat.determinant()) < 1e-6 || Math.abs(curMat.determinant()) < 1e-6) {
      return out.copy(blendAlpha > 0.5 ? curMat : prevMat);
    }
    prevMat.decompose(pb0, qb0, sb0);
    curMat.decompose(pb1, qb1, sb1);
    pb0.lerp(pb1, blendAlpha); qb0.slerp(qb1, blendAlpha); sb0.lerp(sb1, blendAlpha);
    return out.compose(pb0, qb0, sb0);
  }

  actor.step = function (dt, tNow) {
    root.visible = actor.visible;
    const animData = getAnimData();
    if (!actor.visible || !actor.ready || !animData) return;

    const sm = 1 - Math.exp(-dt / 0.11);
    actor.gazeYaw   += (actor.targetYaw   - actor.gazeYaw)   * sm;
    actor.gazePitch += (actor.targetPitch - actor.gazePitch) * sm;
    actor.gazeRoll  += (actor.targetRoll  - actor.gazeRoll)  * sm;

    if (actor.hopY > 0 || actor.hopVel !== 0) {
      actor.hopY += actor.hopVel * dt;
      actor.hopVel -= 13.5 * dt;
      if (actor.hopY <= 0) {
        actor.hopY = 0;
        actor.hopVel = 0;
        actor.squashVel = -3.4;
      }
    }
    const breathSq = 1.0 + Math.sin(tNow * 2.15) * 0.022;
    const sqAcc = (breathSq - actor.squash) * 185 - actor.squashVel * 14.5;
    actor.squashVel += sqAcc * dt;
    actor.squash = Math.max(0.76, Math.min(1.24, actor.squash + actor.squashVel * dt));
    const invSqrt = 1.0 / Math.sqrt(actor.squash);
    bodyPivot.scale.set(invSqrt, actor.squash, invSqrt);

    if (leftFoot && rightFoot) {
      const wb = Math.max(0, Math.min(1, actor.walkBlend || 0));
      if (actor.hopY > 0.02) {
        const kick = Math.sin(tNow * 24) * 0.14;
        leftFoot.position.set(-0.30, -0.92 + Math.max(0, kick) * 0.5, 0.40 + kick);
        rightFoot.position.set(0.30, -0.92 + Math.max(0, -kick) * 0.5, 0.40 - kick);
      } else if (wb > 0.02) {
        const s = Math.sin(actor.walkPhase || 0);
        const strideZ = s * 0.24 * wb;
        const liftL = Math.max(0, s) * 0.14 * wb;
        const liftR = Math.max(0, -s) * 0.14 * wb;
        leftFoot.position.set(-0.30, -0.92 + liftL, 0.40 + strideZ);
        rightFoot.position.set(0.30, -0.92 + liftR, 0.40 - strideZ);
      } else {
        leftFoot.position.set(-0.30, -0.92, 0.40);
        rightFoot.position.set(0.30, -0.92, 0.40);
      }
    }

    // Joyful harvest / bouquet celebration lean & watering-can cheer
    let choreoBodyPitch = 0, choreoPropTarget = actor.propBasePitch, choreoPropYawOff = 0;
    if (actor.celebrateTimer > 0) {
      actor.celebrateTimer = Math.max(0, actor.celebrateTimer - dt);
      const el = 1.45 - actor.celebrateTimer;
      if (el < 0.42) {
        const u = el / 0.42, s = u * u * (3 - 2 * u);
        choreoBodyPitch = -0.22 * s;
        choreoPropTarget = actor.propBasePitch - 0.56 * s;
        choreoPropYawOff = -0.18 * s;
      } else if (el < 0.92) {
        choreoBodyPitch = -0.20;
        choreoPropTarget = actor.propBasePitch - 0.52;
        choreoPropYawOff = -0.16;
      } else {
        const u = (el - 0.92) / 0.53, arc = Math.sin(u * Math.PI), s = u * u * (3 - 2 * u);
        choreoBodyPitch = -0.20 * (1 - s) + 0.12 * arc;
        choreoPropTarget = actor.propBasePitch - 0.52 * (1 - s) + 0.28 * arc;
        choreoPropYawOff = -0.16 * (1 - s);
      }
    }

    const wbTilt = Math.max(0, Math.min(1, actor.walkBlend || 0));
    const waddleRoll = Math.sin(actor.walkPhase || 0) * 0.095 * wbTilt;
    const runLeanPitch = 0.075 * wbTilt;
    const swayRoll = Math.sin(tNow * 1.35) * 0.042 + Math.sin(tNow * 0.62) * 0.020;
    const swayPitch = Math.cos(tNow * 1.05) * 0.025;
    headPivot.rotation.set(actor.gazePitch + swayPitch + choreoBodyPitch + runLeanPitch, actor.gazeYaw, actor.gazeRoll + swayRoll + waddleRoll);

    if (actor.blendT < 1.0) actor.blendT = Math.min(1.0, actor.blendT + dt / actor.blendDur);
    const blendSmooth = actor.blendT * actor.blendT * (3 - 2 * actor.blendT);

    let activeName = actor.clip, t = actor.clipTime;
    if (actor.oneshot && animData.clips[actor.oneshot]) {
      const oc = animData.clips[actor.oneshot];
      actor.oneshotTime += dt;
      if (actor.oneshotTime >= (oc.duration || 1.2)) {
        const nextInQ = actor.oneshotQueue.shift();
        actor.prevClip = actor.oneshot;
        actor.prevTime = oc.duration || 1.2;
        actor.blendT = 0.0;
        if (nextInQ && animData.clips[nextInQ]) {
          actor.oneshot = nextInQ; actor.oneshotTime = 0; activeName = nextInQ; t = 0;
        } else {
          actor.oneshot = ""; actor.oneshotTime = 0; activeName = actor.clip; t = actor.clipTime;
        }
      } else {
        activeName = actor.oneshot; t = actor.oneshotTime;
      }
    } else {
      const c = animData.clips[actor.clip] || animData.clips.available;
      if (c) {
        actor.clipTime = (actor.clipTime + dt) % Math.max(0.4, c.duration || 2.0);
        t = actor.clipTime;
      }
    }

    const curClip = animData.clips[activeName] || animData.clips.available;
    const prevClipObj = (actor.prevClip && animData.clips[actor.prevClip]) ? animData.clips[actor.prevClip] : null;
    if (!curClip) return;

    sampleBlendedMatrix(animData, prevClipObj, actor.prevTime, curClip, t, blendSmooth, "Body", bodyMat);
    for (let i = 0; i < actor.meshes.length; i++) {
      const mesh = actor.meshes[i], nm = mesh.name;
      if (hasProp && (nm === "LeftHand" || nm === "RightHand")) { mesh.visible = false; continue; }
      if (nm.indexOf("Hat") === 0) { mesh.visible = false; continue; }
      sampleBlendedMatrix(animData, prevClipObj, actor.prevTime, curClip, t, blendSmooth, nm, mesh.matrix);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = Math.abs(mesh.matrix.determinant()) > 0.000001;
      if (mesh.userData.orbBaseColor && actor.tintHex == null) {
        const cRgb = sampleClipColor(curClip, nm, t);
        if (cRgb) mesh.material.color.setRGB(cRgb[0], cRgb[1], cRgb[2]).multiply(mesh.userData.orbBaseColor);
        else mesh.material.color.copy(mesh.userData.orbBaseColor);
      }
    }
    customHatMount.matrix.copy(bodyMat);
    customHatMount.matrixAutoUpdate = false;

    if (hasProp) {
      const pAcc = (choreoPropTarget - actor.propPitch) * 115 - actor.propPitchVel * 11.5;
      actor.propPitchVel += pAcc * dt;
      actor.propPitch = Math.max(-0.68, Math.min(0.68, actor.propPitch + actor.propPitchVel * dt));
      const wristPitch = Math.sin(tNow * 1.18) * 0.045 + Math.cos(tNow * 0.73) * 0.025;
      const wristYaw   = Math.cos(tNow * 0.85) * 0.055 + choreoPropYawOff;
      const wristRoll  = Math.sin(tNow * 1.05) * 0.04 + (opts.withCan ? (actor.propPitch - actor.propBasePitch) * 0.65 : 0);
      propEuler.set(actor.propPitch + wristPitch, actor.propYaw + wristYaw, wristRoll);
      propQuat.setFromEuler(propEuler);
      propScaleVec.setScalar(actor.propScale);
      propLocal.compose(actor.propMount, propQuat, propScaleVec);
      propPivot.matrix.multiplyMatrices(bodyMat, propLocal);
      propPivot.matrixAutoUpdate = false;
    }
  };

  Promise.all([loadGlb("assets/orb/atat-orb.glb"), animPromise]).then(function (res) {
    const tpl = res[0];
    if (!tpl) return;
    const clone = tpl.clone(true);
    const list = [];
    clone.traverse(function (o) { if (o.isMesh) list.push(o); });
    list.forEach(function (mesh) {
      modelGroup.attach(mesh);
      const mat = mesh.material ? mesh.material.clone() : new THREE.MeshStandardMaterial();
      mat.vertexColors = !!(mesh.geometry && mesh.geometry.hasAttribute("color"));
      if (mat.transparent && mat.opacity < 1) { mat.depthWrite = false; mat.side = THREE.FrontSide; }
      mesh.userData.orbBaseColor = mat.color.clone();
      if (mesh.name === "Body") {
        mesh.layers.enable(1);
        mesh.castShadow = false;
        if (actor.tintHex != null) {
          mat.vertexColors = false;
          mat.color.setHex(actor.tintHex);
          mat.roughness = 0.28; mat.metalness = 0.06; mat.clearcoat = 0.35;
        }
      }
      mesh.material = mat;
      mesh.matrixAutoUpdate = false;
      if (opts.hitKind) mesh.userData.hitKind = opts.hitKind;
      if (opts.miniTarget) mesh.userData.miniTarget = opts.miniTarget;
      actor.meshes.push(mesh);
    });
    actor.ready = true;
    actor.setHat(actor.hatId);
    if (opts.withCan) actor.setProp("assets/models3d/garden/prop_watering_can.glb");
    if (opts.withBasket) actor.setProp("assets/models3d/garden/prop_flower_basket.glb");
    const prevVis = actor.visible;
    actor.visible = true;
    actor.step(0, 0);
    actor.visible = prevVis;
    root.visible = prevVis;
  });

  return actor;
};
