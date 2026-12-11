// =========================================================================
    // 1. STATE & PHASE DEFINITIONS
    // =========================================================================
    const PHASES = [
      {
        kicker: 'ФАЗА 01 / ФЕРРОФЛЮИД',
        title: 'Жидкий металл<br/>под магнитным полем',
        desc: 'Двигайте курсор, чтобы деформировать поверхность. Клик — ударная волна. Удерживайте кнопку для создания вихря.',
        accent: '#ff7847',
        c1: [0.025, 0.025, 0.035],
        c2: [0.18, 0.19, 0.22],
        c3: [0.74, 0.72, 0.68],
        baseFreq: 65.41 // C2
      },
      {
        kicker: 'ФАЗА 02 / СОЛНЕЧНАЯ КОРОНА',
        title: 'Магнитная конвекция<br/>и потоки плазмы',
        desc: 'Высокотемпературный вихрь с медным и янтарным свечением. Реагирует на скорость вашего движения.',
        accent: '#ffd166',
        c1: [0.04, 0.012, 0.008],
        c2: [0.58, 0.14, 0.03],
        c3: [0.92, 0.56, 0.18],
        baseFreq: 82.41 // E2
      },
      {
        kicker: 'ФАЗА 03 / МАРИАНСКАЯ БЕЗДНА',
        title: 'Биолюминесцентные<br/>течения на 4 000 м',
        desc: 'Глубоководные токи и живое свечение планктона. Каждый клик посылает гидроакустический импульс.',
        accent: '#2ef2d5',
        c1: [0.008, 0.025, 0.038],
        c2: [0.025, 0.24, 0.28],
        c3: [0.18, 0.78, 0.66],
        baseFreq: 55.00 // A1
      },
      {
        kicker: 'ФАЗА 04 / ОПТИЧЕСКИЙ КРИСТАЛЛ',
        title: 'Преломление света<br/>в гранях кварца',
        desc: 'Ледяная призма с резкими сапфировыми и ледяными гранями. Кристальный FM-резонанс на каждом клике.',
        accent: '#60c5ff',
        c1: [0.015, 0.025, 0.048],
        c2: [0.09, 0.25, 0.45],
        c3: [0.68, 0.86, 0.96],
        baseFreq: 73.42 // D2
      },
      {
        kicker: 'ФАЗА 05 / СВЕРХНОВАЯ ЭФИР',
        title: 'Изумрудная пыль<br/>и тёплый шторм',
        desc: 'Объёмная туманность на границе звёздного ветра и янтарных вспышек. Движение курсора закручивает рукава.',
        accent: '#a3e635',
        c1: [0.02, 0.03, 0.02],
        c2: [0.14, 0.34, 0.16],
        c3: [0.85, 0.72, 0.28],
        baseFreq: 98.00 // G2
      }
    ];

    const state = {
      phase: 0,
      warp: 1.8,
      speed: 1.0,
      spec: 1.4,
      mx: 0.5,
      my: 0.5,
      tx: 0.5,
      ty: 0.5,
      vel: 0,
      holding: false,
      vortex: 0,
      shockTime: -10,
      shockX: 0.5,
      shockY: 0.5,
      zen: false
    };

    // =========================================================================
    // 2. WEBGL LIVING MATTER SHADER
    // =========================================================================
    const glCanvas = document.getElementById('gl-canvas');
    const gl = glCanvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false })
            || glCanvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });

    const vsSource = `
      attribute vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_mouse;
      uniform float u_vel;
      uniform float u_vortex;
      uniform float u_warp;
      uniform float u_spec;
      uniform vec2 u_shockPos;
      uniform float u_shockAge;
      uniform vec3 u_c1;
      uniform vec3 u_c2;
      uniform vec3 u_c3;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      float pattern(vec2 uv, float t) {
        // Mouse gravitational lens & vortex
        vec2 m = u_mouse;
        vec2 d = uv - m;
        float dist = length(d);
        float pull = exp(-dist * 2.6) * (0.45 + u_vel * 0.8);
        float angle = atan(d.y, d.x) + u_vortex * exp(-dist * 3.0) * 2.8;
        vec2 p = uv + vec2(cos(angle), sin(angle)) * pull * 0.25;

        // Radial shockwave
        if (u_shockAge > 0.0 && u_shockAge < 2.2) {
          float sd = length(uv - u_shockPos);
          float wave = exp(-abs(sd - u_shockAge * 0.9) * 18.0) * (1.0 - u_shockAge / 2.2);
          p += normalize(uv - u_shockPos + 0.0001) * wave * 0.14;
        }

        vec2 q = vec2(
          fbm(p * u_warp + vec2(t * 0.12, t * 0.08)),
          fbm(p * u_warp + vec2(5.2, 1.3) - vec2(t * 0.09, t * 0.11))
        );
        vec2 r = vec2(
          fbm(p * u_warp + 2.4 * q + vec2(1.7, 9.2) + 0.15 * t),
          fbm(p * u_warp + 2.4 * q + vec2(8.3, 2.8) - 0.12 * t)
        );
        return fbm(p * u_warp + 2.2 * r);
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
        vec2 m = (u_mouse - 0.5) * vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));
        vec2 sp = (u_shockPos - 0.5) * vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));

        // Temporarily pass aspect-corrected coords
        float t = u_time;
        float e = 0.006;

        // Compute height & finite-difference normal for real specular lighting
        vec2 d = uv - m;
        float dist = length(d);
        float pull = exp(-dist * 2.4) * (0.35 + u_vel * 0.9);
        float ang = u_vortex * exp(-dist * 2.5) * 2.5;
        mat2 vortexMat = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
        vec2 warpedUv = m + vortexMat * d - d * pull * 0.25;

        if (u_shockAge > 0.0 && u_shockAge < 2.2) {
          float sd = length(uv - sp);
          float wave = exp(-abs(sd - u_shockAge * 0.85) * 16.0) * (1.0 - u_shockAge / 2.2);
          warpedUv += normalize(uv - sp + 0.0001) * wave * 0.16;
        }

        vec2 q0 = vec2(fbm(warpedUv * u_warp + t * 0.11), fbm(warpedUv * u_warp + vec2(4.1, 2.3) - t * 0.09));
        vec2 r0 = vec2(fbm(warpedUv * u_warp + 2.2 * q0 + t * 0.14), fbm(warpedUv * u_warp + 2.2 * q0 + vec2(7.3, 1.9) - t * 0.1));
        float h = fbm(warpedUv * u_warp + 2.0 * r0);

        float hx = fbm((warpedUv + vec2(e, 0.0)) * u_warp + 2.0 * r0);
        float hy = fbm((warpedUv + vec2(0.0, e)) * u_warp + 2.0 * r0);
        vec3 normal = normalize(vec3((h - hx) * 14.0 * u_spec, (h - hy) * 14.0 * u_spec, 1.0));

        vec3 lightDir = normalize(vec3(m.x - uv.x * 0.35, m.y - uv.y * 0.35, 0.85));
        float diff = max(dot(normal, lightDir), 0.0);
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        vec3 halfDir = normalize(lightDir + viewDir);
        float spec = pow(max(dot(normal, halfDir), 0.0), 28.0) * u_spec;

        vec3 col = mix(u_c1, u_c2, smoothstep(0.18, 0.72, h));
        col = mix(col, u_c3, smoothstep(0.62, 0.96, h) * 0.65 + diff * 0.28);
        col += u_c3 * spec * 0.65;

        // Subtle vignette
        float vig = 1.0 - dot(uv, uv) * 0.28;
        col *= clamp(vig, 0.45, 1.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compileShader(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
      }
      return s;
    }

    let program = null;
    let uniforms = {};
    if (gl) {
      program = gl.createProgram();
      gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vsSource));
      gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fsSource));
      gl.linkProgram(program);
      gl.useProgram(program);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      ['u_res', 'u_time', 'u_mouse', 'u_vel', 'u_vortex', 'u_warp', 'u_spec',
       'u_shockPos', 'u_shockAge', 'u_c1', 'u_c2', 'u_c3'].forEach(name => {
        uniforms[name] = gl.getUniformLocation(program, name);
      });
    }

    // Smoothly interpolated colors
    let curC1 = [...PHASES[0].c1];
    let curC2 = [...PHASES[0].c2];
    let curC3 = [...PHASES[0].c3];

    // =========================================================================
    // 3. 2D FX CANVAS (Shockwave Telemetry Rings)
    // =========================================================================
    const fxCanvas = document.getElementById('fx-canvas');
    const fxCtx = fxCanvas.getContext('2d');
    const shockwaves = [];

    function resizeAll() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Cap WebGL internal resolution slightly for silky 60fps
      const glDpr = Math.min(dpr, 1.5);
      glCanvas.width = Math.floor(w * glDpr);
      glCanvas.height = Math.floor(h * glDpr);
      if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);

      fxCanvas.width = Math.floor(w * dpr);
      fxCanvas.height = Math.floor(h * dpr);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scope = document.getElementById('scope-canvas');
      const sRect = scope.getBoundingClientRect();
      scope.width = Math.max(1, Math.floor(sRect.width * dpr));
      scope.height = Math.max(1, Math.floor(sRect.height * dpr));
    }
    window.addEventListener('resize', resizeAll);
    resizeAll();

    // =========================================================================
    // 4. GENERATIVE MULTI-VOICE WEB AUDIO ENGINE (Reverb + Delay + Pad + Shimmer)
    // =========================================================================
    let audioCtx = null;
    let analyser = null;
    let masterGain = null;
    let reverbNode = null;
    let delayNode = null;
    let padFilter = null;
    let lfoGain = null;
    let noiseGain = null;
    let noiseFilter = null;
    let padVoices = [];
    let audioOn = false;

    const PHASE_CHORDS = [
      [1, 1.5, 2.0, 2.375], // 01 Феррофлюид: C minor9
      [1, 1.5, 2.0, 2.5],   // 02 Корона: E major/lydian
      [1, 1.5, 2.0, 2.667], // 03 Бездна: A minor11
      [1, 1.414, 1.875, 2.5], // 04 Кристалл: D lydian#4
      [1, 1.333, 1.75, 2.25]  // 05 Эфир: G sus4/9
    ];

    const btnAudio = document.getElementById('btn-audio');
    const audioLed = document.getElementById('audio-led');
    const audioTxt = document.getElementById('audio-txt');

    function createReverbImpulse(ctx, seconds = 2.4, decay = 2.6) {
      const rate = ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const impulse = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
        }
      }
      return impulse;
    }

    function createNoiseBuffer(ctx, seconds = 2.0) {
      const len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.05) * 0.4;
      }
      return buf;
    }

    function ensureAudio() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();

        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;

        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.0;

        // Compressor to keep rich chords warm and never clipping
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 4;

        // Spatial Reverb
        reverbNode = audioCtx.createConvolver();
        reverbNode.buffer = createReverbImpulse(audioCtx, 2.5, 2.8);
        const reverbGain = audioCtx.createGain();
        reverbGain.gain.value = 0.42;

        // Warm Stereo-feel Delay
        delayNode = audioCtx.createDelay(1.0);
        delayNode.delayTime.value = 0.34;
        const delayFb = audioCtx.createGain();
        delayFb.gain.value = 0.38;
        const delayFilter = audioCtx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = 1400;

        delayNode.connect(delayFilter);
        delayFilter.connect(delayFb);
        delayFb.connect(delayNode);
        delayFilter.connect(reverbNode);
        delayFilter.connect(comp);

        reverbNode.connect(reverbGain);
        reverbGain.connect(comp);

        comp.connect(masterGain);
        masterGain.connect(analyser);
        analyser.connect(audioCtx.destination);

        // Save comp reference on masterGain for dry routing
        masterGain._comp = comp;
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
    }

    function startSynth() {
      ensureAudio();
      if (padVoices.length === 0) {
        padFilter = audioCtx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = 340;
        padFilter.Q.value = 2.2;
        padFilter.connect(masterGain._comp);
        padFilter.connect(reverbNode);

        // Slow breathing LFO on filter
        const lfo = audioCtx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.11;
        lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 110;
        lfo.connect(lfoGain);
        lfoGain.connect(padFilter.frequency);
        lfo.start();

        const base = PHASES[state.phase].baseFreq;
        const ratios = PHASE_CHORDS[state.phase];
        const pans = [-0.55, 0.55, -0.25, 0.25];

        ratios.forEach((ratio, idx) => {
          const oscA = audioCtx.createOscillator();
          const oscB = audioCtx.createOscillator();
          oscA.type = idx === 0 ? 'sawtooth' : 'triangle';
          oscB.type = 'sine';
          oscA.frequency.value = base * ratio;
          oscB.frequency.value = base * ratio * 1.004; // gentle chorus detune

          const vGain = audioCtx.createGain();
          vGain.gain.value = idx === 0 ? 0.14 : 0.085;

          const panner = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
          oscA.connect(vGain);
          oscB.connect(vGain);
          if (panner) {
            panner.pan.value = pans[idx];
            vGain.connect(panner);
            panner.connect(padFilter);
          } else {
            vGain.connect(padFilter);
          }

          oscA.start();
          oscB.start();
          padVoices.push({ oscA, oscB, ratio });
        });

        // Motion-reactive fluid texture (filtered pink noise)
        const noiseSrc = audioCtx.createBufferSource();
        noiseSrc.buffer = createNoiseBuffer(audioCtx, 2.5);
        noiseSrc.loop = true;
        noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.value = 420;
        noiseFilter.Q.value = 3.5;
        noiseGain = audioCtx.createGain();
        noiseGain.gain.value = 0.01;
        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(reverbNode);
        noiseGain.connect(masterGain._comp);
        noiseSrc.start();
      }
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.45, audioCtx.currentTime + 0.8);
    }

    function stopSynth() {
      if (!audioCtx || !masterGain) return;
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.0, audioCtx.currentTime + 0.45);
    }

    function triggerPulseSound(xNorm) {
      if (!audioOn) return;
      ensureAudio();
      const now = audioCtx.currentTime;
      const base = PHASES[state.phase].baseFreq * 4;
      const scale = [1, 1.125, 1.25, 1.5, 1.667, 1.875, 2.0, 2.25];
      const rootIdx = Math.floor(xNorm * (scale.length - 3)) % scale.length;

      // 3-note staggered harmonic chord into delay + reverb
      [0, 2, 4].forEach((step, i) => {
        const t = now + i * 0.065;
        const freq = base * scale[(rootIdx + step) % scale.length];

        const osc = audioCtx.createOscillator();
        const mod = audioCtx.createOscillator();
        const modGain = audioCtx.createGain();
        const env = audioCtx.createGain();

        osc.type = state.phase === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);

        // Subtle FM bell transient
        mod.type = 'sine';
        mod.frequency.setValueAtTime(freq * (state.phase === 0 ? 2.0 : 1.5), t);
        modGain.gain.setValueAtTime(freq * 0.35, t);
        modGain.gain.exponentialRampToValueAtTime(1.0, t + 0.35);

        mod.connect(modGain);
        modGain.connect(osc.frequency);

        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.11 / (1 + i * 0.25), t + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);

        osc.connect(env);
        env.connect(masterGain._comp);
        env.connect(delayNode);
        env.connect(reverbNode);

        osc.start(t);
        mod.start(t);
        osc.stop(t + 1.65);
        mod.stop(t + 1.65);
      });
    }

    btnAudio.addEventListener('click', () => {
      audioOn = !audioOn;
      if (audioOn) {
        startSynth();
        audioLed.style.background = 'var(--accent)';
        audioTxt.textContent = 'ЗВУК: ВКЛ';
        triggerPulseSound(0.45);
      } else {
        stopSynth();
        audioLed.style.background = 'rgba(255,255,255,0.35)';
        audioTxt.textContent = 'ЗВУК: ВЫКЛ';
      }
    });

    // =========================================================================
    // 5. INTERACTIONS (POINTER, PARTICLES, MIC, PHASES, SLIDERS, ZEN)
    // =========================================================================
    const coordEl = document.getElementById('coord-readout');
    const heroMain = document.getElementById('hero-main');
    const particles = [];

    function spawnParticles(x, y, count = 2, burst = false) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = burst ? (1.5 + Math.random() * 4.5) : (0.3 + Math.random() * 1.4);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: burst ? (1.6 + Math.random() * 2.4) : (1.0 + Math.random() * 1.5),
          life: 1.0
        });
      }
      if (particles.length > 180) particles.splice(0, particles.length - 180);
    }

    // Optional Microphone Reactivity
    let micOn = false;
    let micAnalyser = null;
    let micStream = null;
    let micData = new Uint8Array(64);
    let micLevel = 0;
    const btnMic = document.getElementById('btn-mic');
    const micLed = document.getElementById('mic-led');
    const micTxt = document.getElementById('mic-txt');

    btnMic.addEventListener('click', async () => {
      if (!micOn) {
        try {
          ensureAudio();
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const src = audioCtx.createMediaStreamSource(micStream);
          micAnalyser = audioCtx.createAnalyser();
          micAnalyser.fftSize = 128;
          src.connect(micAnalyser);
          micOn = true;
          micLed.style.background = 'var(--accent)';
          micTxt.textContent = 'МИКРОФОН: ВКЛ';
        } catch (err) {
          micTxt.textContent = 'МИКР. НЕДОСТУПЕН';
          setTimeout(() => { micTxt.textContent = 'МИКРОФОН'; }, 2200);
        }
      } else {
        micOn = false;
        if (micStream) {
          micStream.getTracks().forEach(t => t.stop());
          micStream = null;
        }
        micLevel = 0;
        micLed.style.background = 'rgba(255,255,255,0.4)';
        micTxt.textContent = 'МИКРОФОН';
      }
    });

    function handleMove(clientX, clientY) {
      const nx = clientX / window.innerWidth;
      const ny = 1.0 - clientY / window.innerHeight;
      const dx = nx - state.tx;
      const dy = ny - state.ty;
      state.vel = Math.min(1.5, state.vel + Math.hypot(dx, dy) * 3.5);
      state.tx = nx;
      state.ty = ny;
      coordEl.textContent = `X ${nx.toFixed(3)} · Y ${ny.toFixed(3)} · ΔV ${state.vel.toFixed(2)}`;

      // Subtle 3D parallax on hero typography
      if (heroMain) {
        const px = (nx - 0.5) * -14;
        const py = (ny - 0.5) * 10;
        heroMain.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      }
      spawnParticles(clientX, clientY, state.holding ? 4 : 2, false);
    }

    function triggerShock(clientX, clientY) {
      const nx = clientX / window.innerWidth;
      const ny = 1.0 - clientY / window.innerHeight;
      state.shockTime = simTime;
      state.shockX = nx;
      state.shockY = ny;
      shockwaves.push({ x: clientX, y: clientY, r: 8, alpha: 0.9 });
      spawnParticles(clientX, clientY, 22, true);
      triggerPulseSound(nx);
    }

    window.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY), { passive: true });
    glCanvas.addEventListener('pointerdown', (e) => {
      state.holding = true;
      triggerShock(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', () => { state.holding = false; });

    function setPhase(idx) {
      state.phase = idx;
      const p = PHASES[idx];
      document.documentElement.style.setProperty('--accent', p.accent);
      document.getElementById('phase-kicker').textContent = p.kicker;
      document.getElementById('phase-title').innerHTML = p.title;
      document.getElementById('phase-desc').textContent = p.desc;

      document.querySelectorAll('.phase-btn').forEach((btn, i) => {
        const num = btn.querySelector('div');
        if (i === idx) {
          btn.style.background = 'rgba(255,255,255,0.16)';
          btn.style.color = 'var(--ink)';
          if (num) num.style.color = 'var(--accent)';
        } else {
          btn.style.background = 'transparent';
          btn.style.color = 'var(--ink-dim)';
          if (num) num.style.color = 'var(--ink-dim)';
        }
      });

      if (audioOn && padVoices.length > 0) {
        const ratios = PHASE_CHORDS[idx];
        const t = audioCtx.currentTime;
        padVoices.forEach((v, i) => {
          const freq = p.baseFreq * ratios[i];
          v.oscA.frequency.setTargetAtTime(freq, t, 0.35);
          v.oscB.frequency.setTargetAtTime(freq * 1.004, t, 0.35);
        });
        triggerPulseSound(0.4);
      }
    }

    document.querySelectorAll('.phase-btn').forEach(btn => {
      btn.addEventListener('click', () => setPhase(Number(btn.dataset.phase)));
    });

    // Sliders
    document.getElementById('sl-warp').addEventListener('input', (e) => {
      state.warp = Number(e.target.value);
      document.getElementById('val-warp').textContent = state.warp.toFixed(1);
    });
    document.getElementById('sl-speed').addEventListener('input', (e) => {
      state.speed = Number(e.target.value);
      document.getElementById('val-speed').textContent = state.speed.toFixed(1);
    });
    document.getElementById('sl-spec').addEventListener('input', (e) => {
      state.spec = Number(e.target.value);
      document.getElementById('val-spec').textContent = state.spec.toFixed(1);
    });

    // Zen mode
    const zenRestore = document.getElementById('zen-restore');
    function toggleZen() {
      state.zen = !state.zen;
      document.body.classList.toggle('hud-hidden', state.zen);
      zenRestore.classList.toggle('hidden', !state.zen);
    }
    document.getElementById('btn-zen').addEventListener('click', toggleZen);
    zenRestore.addEventListener('click', toggleZen);

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === '1') setPhase(0);
      if (e.key === '2') setPhase(1);
      if (e.key === '3') setPhase(2);
      if (e.key === '4') setPhase(3);
      if (e.key === '5') setPhase(4);
      if (e.key.toLowerCase() === 'h') toggleZen();
    });

    // Snapshot export
    document.getElementById('btn-snap').addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = `materia-phase-${state.phase + 1}.png`;
      link.href = glCanvas.toDataURL('image/png');
      link.click();
    });

    // Info Drawer
    const drawer = document.getElementById('info-drawer');
    document.getElementById('btn-info').addEventListener('click', () => drawer.classList.remove('closed'));
    document.getElementById('close-info').addEventListener('click', () => drawer.classList.add('closed'));

    // =========================================================================
    // 6. MAIN RENDER LOOP (WEBGL + FX + OSCILLOSCOPE)
    // =========================================================================
    const scopeCanvas = document.getElementById('scope-canvas');
    const scopeCtx = scopeCanvas.getContext('2d');
    const fpsEl = document.getElementById('fps-readout');
    const freqData = new Uint8Array(64);

    let simTime = 0;
    let lastTs = performance.now();
    let frameCount = 0;
    let fpsTimer = 0;

    function lerpArr(a, b, t) {
      a[0] += (b[0] - a[0]) * t;
      a[1] += (b[1] - a[1]) * t;
      a[2] += (b[2] - a[2]) * t;
    }

    function render(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      simTime += dt * state.speed;

      // FPS counter
      frameCount++;
      fpsTimer += dt;
      if (fpsTimer >= 0.5) {
        fpsEl.textContent = Math.round(frameCount / fpsTimer) + ' FPS';
        frameCount = 0;
        fpsTimer = 0;
      }

      // Smooth physics
      state.mx += (state.tx - state.mx) * 0.08;
      state.my += (state.ty - state.my) * 0.08;
      state.vel *= 0.92;
      state.vortex += ((state.holding ? 1.0 : 0.0) - state.vortex) * 0.08;

      // Microphone reactivity
      if (micOn && micAnalyser) {
        micAnalyser.getByteTimeDomainData(micData);
        let sum = 0;
        for (let i = 0; i < micData.length; i++) {
          const v = (micData[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / micData.length);
        micLevel += (Math.min(1.5, rms * 5.0) - micLevel) * 0.25;
      } else {
        micLevel *= 0.85;
      }

      if (audioOn && padFilter) {
        const nowT = audioCtx.currentTime;
        const targetCutoff = 260 + state.vel * 1400 + state.vortex * 750;
        padFilter.frequency.setTargetAtTime(targetCutoff, nowT, 0.08);
        if (noiseFilter && noiseGain) {
          noiseFilter.frequency.setTargetAtTime(240 + state.my * 900 + state.vel * 600, nowT, 0.08);
          noiseGain.gain.setTargetAtTime(0.012 + Math.min(0.11, state.vel * 0.09 + state.vortex * 0.05), nowT, 0.08);
        }
      }

      const targetPhase = PHASES[state.phase];
      lerpArr(curC1, targetPhase.c1, 0.05);
      lerpArr(curC2, targetPhase.c2, 0.05);
      lerpArr(curC3, targetPhase.c3, 0.05);

      // 1) WebGL Draw
      if (gl && program) {
        gl.uniform2f(uniforms.u_res, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.u_time, simTime);
        gl.uniform2f(uniforms.u_mouse, state.mx, state.my);
        gl.uniform1f(uniforms.u_vel, state.vel + micLevel * 0.8);
        gl.uniform1f(uniforms.u_vortex, state.vortex);
        gl.uniform1f(uniforms.u_warp, state.warp + micLevel * 0.35);
        gl.uniform1f(uniforms.u_spec, state.spec + micLevel * 0.9);
        gl.uniform2f(uniforms.u_shockPos, state.shockX, state.shockY);
        gl.uniform1f(uniforms.u_shockAge, simTime - state.shockTime);
        gl.uniform3fv(uniforms.u_c1, curC1);
        gl.uniform3fv(uniforms.u_c2, curC2);
        gl.uniform3fv(uniforms.u_c3, curC3);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // 2) 2D Shockwave Telemetry Rings & Cursor Particles
      fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += 5.5;
        sw.alpha *= 0.93;
        fxCtx.beginPath();
        fxCtx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        fxCtx.strokeStyle = targetPhase.accent;
        fxCtx.globalAlpha = sw.alpha;
        fxCtx.lineWidth = 1.2;
        fxCtx.stroke();
        if (sw.alpha < 0.02) shockwaves.splice(i, 1);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= 0.022;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        fxCtx.beginPath();
        fxCtx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
        fxCtx.fillStyle = targetPhase.accent;
        fxCtx.globalAlpha = p.life * 0.75;
        fxCtx.fill();
      }
      fxCtx.globalAlpha = 1;

      // 3) Oscilloscope Draw
      const sw = scopeCanvas.width;
      const sh = scopeCanvas.height;
      scopeCtx.clearRect(0, 0, sw, sh);
      scopeCtx.beginPath();
      scopeCtx.strokeStyle = targetPhase.accent;
      scopeCtx.lineWidth = 1.6;

      if (micOn && micAnalyser) {
        for (let i = 0; i < micData.length; i++) {
          const x = (i / (micData.length - 1)) * sw;
          const y = ((micData[i] / 128.0) * 0.5) * sh;
          if (i === 0) scopeCtx.moveTo(x, y);
          else scopeCtx.lineTo(x, y);
        }
      } else if (audioOn && analyser) {
        analyser.getByteTimeDomainData(freqData);
        for (let i = 0; i < freqData.length; i++) {
          const x = (i / (freqData.length - 1)) * sw;
          const y = ((freqData[i] / 128.0) * 0.5) * sh;
          if (i === 0) scopeCtx.moveTo(x, y);
          else scopeCtx.lineTo(x, y);
        }
      } else {
        for (let i = 0; i <= 40; i++) {
          const x = (i / 40) * sw;
          const amp = (0.18 + state.vel * 0.25) * sh;
          const y = sh * 0.5 + Math.sin(i * 0.35 + simTime * 4.0) * amp * Math.sin((i / 40) * Math.PI);
          if (i === 0) scopeCtx.moveTo(x, y);
          else scopeCtx.lineTo(x, y);
        }
      }
      scopeCtx.stroke();

      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);
