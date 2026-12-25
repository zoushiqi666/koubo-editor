    // 图片小人的动作：整张图轻轻弹、歪、跳；放了表情图就在对应的动作里换图。只看时间算，可逐帧渲染
    function hash(n){ let t = (n * 2654435761) >>> 0; t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d) >>> 0; t ^= t >>> 12; return (t >>> 0) / 4294967296; }
    const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const TK = []; for (const [a, b] of SPEECH) { const l = TK[TK.length - 1]; if (l && a - l[1] < 0.35) l[1] = Math.max(l[1], b); else TK.push([a, b]); } // 句子之间停得很短就连着弹
    const $ = (id) => document.getElementById(id);
    const el = { body: $('ip-body'), sign: $('ip-sign'), signt: $('ip-signt'), q: $('ip-q'), ex: $('ip-ex'), spk: $('ip-spk') };
    const PZ = [...document.querySelectorAll('.pz')], HAS = new Set(PZ.map((x) => x.dataset.p)), PIC = { point: 'point', surprise: 'surprise', think: 'think', happy: 'happy', wave: 'happy' };
    function rig(t){
      let talk = 0; for (const [a, b] of TK) if (a <= t && t <= b) talk = Math.min(ease((t - a) / 0.18), ease((b - t) / 0.18));
      const breath = Math.sin(t * Math.PI * 2 / 3.4), n = t * 1.3, f = n - Math.floor(n), beat = Math.abs(Math.sin(t * Math.PI * 1.9)) * (0.6 + 0.4 * (hash(Math.floor(n)) * (1 - f) + hash(Math.floor(n) + 1) * f));
      let x = 0, y = -beat * 8 * talk, sy = 1 + breath * 0.008 + (beat - 0.35) * 0.024 * talk, rot = Math.sin(t * 0.9) * 0.8 + Math.sin(t * 2.1) * 1.1 * talk;
      let kind = null, e = 0, act = null;
      for (let k = ACTS.length - 1; k >= 0; k--) { const a = ACTS[k]; if (a[0] <= t) { if (t < a[0] + a[2]) act = a; break; } }
      if (act) {
        kind = act[1]; const lt = t - act[0]; e = Math.min(ease(lt / 0.28), ease((act[2] - lt) / 0.3));
        if (kind === 'point') { rot -= 5 * e; x -= (10 + Math.sin(lt * Math.PI * 2 / 0.5) * 4) * e; }
        if (kind === 'surprise') { y -= (12 + Math.abs(Math.sin(lt * Math.PI * 2 / 0.6)) * 10) * e; sy += 0.04 * e; }
        if (kind === 'think') rot += 6 * e;
        if (kind === 'happy') y -= Math.abs(Math.sin(lt * Math.PI * 2 / 0.6)) * 16 * e;
        if (kind === 'nod') { const d = Math.max(0, Math.sin(lt * Math.PI * 2 / 0.7)) * e; sy -= 0.035 * d; rot -= 1.5 * d; }
        if (kind === 'wave') rot += Math.sin(lt * Math.PI * 2 / 0.8) * 4.5 * e;
      }
      let p = kind && e > 0.45 && HAS.has(PIC[kind]) ? PIC[kind] : 'main';
      if (p === 'main' && HAS.has('talk') && talk > 0.5 && hash(Math.floor(t * 8) + 3) > 0.42) p = 'talk';
      for (const i of PZ) i.setAttribute('opacity', i.dataset.p === p ? 1 : 0);
      el.body.setAttribute('transform', 'translate(' + (200 + x).toFixed(2) + ' ' + (456 + y).toFixed(2) + ') rotate(' + rot.toFixed(2) + ') scale(' + (1 - (sy - 1) * 0.6).toFixed(4) + ' ' + sy.toFixed(4) + ') translate(-200 -456)');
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
