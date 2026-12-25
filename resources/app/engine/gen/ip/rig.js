    // IP 动作绑定：由 GSAP tween 的 onUpdate 按时间逐帧驱动（确定性，可逐帧渲染）
    function hash(n){ let t = (n * 2654435761) >>> 0; t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d) >>> 0; t ^= t >>> 12; return (t >>> 0) / 4294967296; }
    const lerp = (a, b, e) => a + (b - a) * e;
    const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    let si = 0;
    function speaking(t){
      if (si >= SPEECH.length || SPEECH[si][0] > t) si = 0;
      while (si < SPEECH.length && SPEECH[si][1] < t) si++;
      return si < SPEECH.length && SPEECH[si][0] <= t;
    }
    const $ = (id) => document.getElementById(id);
    const el = { armL: $('ip-armL'), armR: $('ip-armR'), head: $('ip-head'), body: $('ip-body'), eyeL: $('ip-eyeL'), eyeR: $('ip-eyeR'),
      mouth: $('ip-mouth'), finger: $('ip-finger'), sign: $('ip-sign'), signt: $('ip-signt'), q: $('ip-q'), ex: $('ip-ex'), spk: $('ip-spk'),
      browL: $('ip-browL'), browR: $('ip-browR') };
    const POSE = {
      point:   { armL: 112, armR: -8, head: -5, bodyY: 0, look: -6, brow: 0 },
      surprise:{ armL: 52, armR: -52, head: 0, bodyY: -16, look: 0, brow: -8, eye: 1.3 },
      think:   { armL: 6, armR: -150, head: 6, bodyY: 0, look: 4, lookY: -6, brow: -5 },
      happy:   { armL: 140, armR: -140, head: -3, bodyY: -10, look: 0, brow: -3 },
      nod:     { armL: 4, armR: -4, head: 0, bodyY: 0, look: -2, brow: 0 },
      sign:    { armL: 8, armR: -162, head: -4, bodyY: -4, look: 3, brow: -2 },
      wave:    { armL: 8, armR: -150, head: -4, bodyY: -4, look: 0, brow: -3 },
    };
    function rig(t){
      // 基础待机
      const breath = Math.sin(t * Math.PI * 2 / 3.4);
      let armL = 6 + breath * 2, armR = -6 - breath * 2, head = Math.sin(t * 0.9) * 2, headY = 0, bodyY = breath * 1.5;
      let look = -4, lookY = 0, eye = 1, brow = 0;
      let kind = null, e = 0, act = null;
      for (let k = ACTS.length - 1; k >= 0; k--) { const a = ACTS[k]; if (a[0] <= t) { if (t < a[0] + a[2]) { act = a; } break; } }
      if (act) {
        kind = act[1]; const lt = t - act[0];
        e = Math.min(ease(lt / 0.28), ease((act[2] - lt) / 0.3));
        const p = POSE[kind];
        armL = lerp(armL, p.armL, e); armR = lerp(armR, p.armR, e); head = lerp(head, p.head, e); bodyY = lerp(bodyY, p.bodyY, e);
        look = lerp(look, p.look, e); lookY = lerp(lookY, p.lookY || 0, e); brow = lerp(brow, p.brow, e); eye = lerp(1, p.eye || 1, e);
        if (kind === 'nod') headY = Math.max(0, Math.sin(lt * Math.PI * 2 / 0.7)) * 9 * e;
        if (kind === 'happy' || kind === 'surprise') bodyY += -Math.abs(Math.sin(lt * Math.PI * 2 / 0.6)) * 8 * e;
        if (kind === 'wave') armR += Math.sin(lt * Math.PI * 2 / 0.8) * 22 * e;
        if (kind === 'point') armL += Math.sin(lt * Math.PI * 2 / 0.5) * 4 * e;
      }
      // 眨眼（确定性）
      const bi = Math.floor(t / 3.7), bt = t - bi * 3.7 - hash(bi) * 2.2;
      let blink = (bt > 0 && bt < 0.14) ? 1 : 0;
      const joy = kind === 'happy' && e > 0.5;
      // 嘴
      const talk = speaking(t);
      let open = 0;
      if (talk) { const k = t * 11, n = Math.floor(k), f = k - n; open = 0.25 + 0.75 * lerp(hash(n + 7), hash(n + 8), f) * Math.abs(Math.sin(t * 17)); }
      let mode = talk ? 'talk' : 'smile';
      if (kind === 'surprise' && e > 0.4) { mode = 'talk'; open = Math.max(open, 0.95); }
      if (joy) mode = 'grin';
      // 写回
      el.armL.setAttribute('transform', 'rotate(' + armL.toFixed(2) + ' 128 324)');
      el.armR.setAttribute('transform', 'rotate(' + armR.toFixed(2) + ' 272 324)');
      el.head.setAttribute('transform', 'translate(0 ' + headY.toFixed(2) + ') rotate(' + head.toFixed(2) + ' 200 300)');
      el.body.setAttribute('transform', 'translate(0 ' + bodyY.toFixed(2) + ')');
      const es = (blink ? 0.08 : 1) * eye;
      for (const [g, x] of [[el.eyeL, 160], [el.eyeR, 240]]) {
        g.setAttribute('transform', 'translate(' + (x + look).toFixed(2) + ' ' + (256 + lookY).toFixed(2) + ') scale(' + eye.toFixed(3) + ' ' + es.toFixed(3) + ')');
        g.querySelector('.open').setAttribute('opacity', (blink || joy) ? 0 : 1);
        g.querySelector('.shut').setAttribute('opacity', blink && !joy ? 1 : 0);
        g.querySelector('.joy').setAttribute('opacity', joy ? 1 : 0);
      }
      el.browL.setAttribute('transform', 'translate(0 ' + brow.toFixed(2) + ')');
      el.browR.setAttribute('transform', 'translate(0 ' + (kind === 'think' ? brow * 1.6 : brow).toFixed(2) + ')');
      el.mouth.querySelector('.smile').setAttribute('opacity', mode === 'smile' ? 1 : 0);
      const tk = el.mouth.querySelector('.talk');
      tk.setAttribute('opacity', mode === 'talk' ? 1 : 0);
      tk.setAttribute('transform', 'scale(' + (kind === 'surprise' ? 0.85 : 1) + ' ' + Math.max(0.15, open).toFixed(3) + ')');
      el.mouth.querySelector('.grin').setAttribute('opacity', mode === 'grin' ? 1 : 0);
      el.finger.setAttribute('opacity', kind === 'point' && e > 0.3 ? 1 : 0);
      el.sign.setAttribute('opacity', kind === 'sign' ? Math.min(1, e * 1.4).toFixed(3) : 0);
      if (kind === 'sign') el.signt.textContent = '第' + act[3] + '章';
      el.q.setAttribute('opacity', kind === 'think' ? e.toFixed(3) : 0);
      el.q.setAttribute('transform', 'translate(0 ' + (Math.sin(t * 4) * 4).toFixed(2) + ')');
      el.ex.setAttribute('opacity', kind === 'surprise' ? e.toFixed(3) : 0);
      el.spk.setAttribute('opacity', (kind === 'happy' || kind === 'wave') ? (e * (0.6 + 0.4 * Math.sin(t * 9))).toFixed(3) : 0);
    }
    const proxy = { v: 0 };
    tl.to(proxy, { v: TOTAL, duration: TOTAL, ease: 'none', onUpdate: () => rig(proxy.v) }, 0);
    rig(0);
