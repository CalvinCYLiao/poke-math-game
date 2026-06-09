/* ==========================================================================
   POKEMON MULTIPLICATION SPEED BATTLE - GAME.JS
   --------------------------------------------------------------------------
   8-Bit audio synthesizer, Canvas particle bursts, starter evolution systems,
   PokeDex database, retro GameBoy combat mechanics, and LocalStorage saves.
   ========================================================================== */

// ==========================================================================
// 1. RETRO 8-BIT SOUND SYNTHESIZER (Web Audio API)
// ==========================================================================
class PokemonSound {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('poke_muted') === 'true';
    this.noiseBuffer = null;
    
    // BGM sequencer states
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.noiseBuffer = this.createNoiseBuffer();
  }

  toggle() {
    this.muted = !this.muted;
    localStorage.setItem('poke_muted', this.muted);
    return this.muted;
  }

  // Create standard white noise buffer for retro SFX (explosions, burning, cutting)
  createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 0.5; // 0.5 seconds
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playTone(freq, type, duration, delay = 0, endFreq = null, volume = 0.15) {
    if (this.muted) return;
    this.init();

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    try {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
      
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + delay + duration - 0.01);
      }

      // Fast retro attack/decay envelope
      gainNode.gain.setValueAtTime(0, this.ctx.currentTime + delay);
      gainNode.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + delay + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + duration);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + duration);
    } catch (e) {
      console.warn("Audio failed:", e);
    }
  }

  playNoise(duration, delay = 0, volume = 0.15, isHighPass = false) {
    if (this.muted) return;
    this.init();
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    try {
      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, this.ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + duration);

      let lastNode = source;

      if (isHighPass) {
        // High-pass filter for crisp rustles (e.g. leaf cut)
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(2000, this.ctx.currentTime + delay);
        source.connect(filter);
        lastNode = filter;
      }

      lastNode.connect(gain);
      gain.connect(this.ctx.destination);

      source.start(this.ctx.currentTime + delay);
      source.stop(this.ctx.currentTime + delay + duration);
    } catch (e) {
      console.warn("Noise audio failed:", e);
    }
  }

  // SFX Definitions
  playClick() {
    this.playTone(600, 'sine', 0.08);
  }

  // Retro Throw Poke Ball SFX
  playThrowBall() {
    // Sliding sine sweep
    this.playTone(250, 'sine', 0.18, 0, 900);
  }

  // Pokéball shake roll sound
  playBallShake() {
    this.playTone(180, 'triangle', 0.12, 0);
    this.playNoise(0.08, 0.02, 0.08);
  }

  // Classic Pokemon captured successfully fanfare arpeggio (C G C E G C)
  playCaptureSuccess() {
    const notes = [523.25, 392.00, 523.25, 659.25, 783.99, 1046.50];
    const delays = [0, 0.08, 0.16, 0.24, 0.32, 0.40];
    notes.forEach((f, i) => {
      this.playTone(f, 'sine', i === notes.length - 1 ? 0.6 : 0.12, delays[i]);
    });
  }

  // Element Skill Sounds
  playElectricShock() {
    // Sharp thunder screech
    this.playTone(900, 'sawtooth', 0.2, 0, 300, 0.2);
    this.playNoise(0.2, 0, 0.12);
  }

  playFireBlast() {
    // Rumbling fire roar
    this.playTone(100, 'triangle', 0.35, 0, 40, 0.25);
    this.playNoise(0.35, 0, 0.2);
  }

  playWaterGun() {
    // Wet bubbly sweeps
    this.playTone(300, 'sine', 0.1, 0, 600);
    this.playTone(400, 'sine', 0.1, 0.08, 800);
  }

  playRazorLeaf() {
    // High-pitched leafy cut noises
    this.playNoise(0.08, 0, 0.15, true);
    this.playNoise(0.08, 0.06, 0.15, true);
    this.playTone(800, 'triangle', 0.12, 0, 1200);
  }

  playNormalTackle() {
    // Heavy tackle impact thud + crisp sweep
    this.playTone(250, 'triangle', 0.15, 0, 100, 0.15);
    this.playNoise(0.12, 0.05, 0.12);
  }

  playEnemyAttack() {
    // Heavy impact thud
    this.playTone(120, 'sawtooth', 0.25, 0, 50, 0.25);
  }

  playDefeat() {
    // Fainting sad descending chiptune
    this.playTone(350, 'square', 0.18, 0, 200);
    this.playTone(250, 'square', 0.18, 0.15, 120);
    this.playTone(150, 'sawtooth', 0.4, 0.3, 40);
  }

  playLevelUp() {
    // Happy Level Up chime
    this.playTone(523.25, 'sine', 0.12, 0);     // C5
    this.playTone(587.33, 'sine', 0.12, 0.06);  // D5
    this.playTone(659.25, 'sine', 0.12, 0.12);  // E5
    this.playTone(783.99, 'sine', 0.12, 0.18);  // G5
    this.playTone(1046.50, 'sine', 0.35, 0.24); // C6
  }

  playEvolutionTheme() {
    // Classic chiptune morphing trill
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const freq = i % 2 === 0 ? 659.25 : 880.00;
      this.playTone(freq, 'square', 0.08, i * 0.08, null, 0.1);
    }
  }

  playAchievement() {
    // Retro star chime
    this.playTone(880, 'sine', 0.08, 0);
    this.playTone(1100, 'sine', 0.08, 0.06);
    this.playTone(1320, 'sine', 0.3, 0.12);
  }

  startBGM() {
    if (this.bgmPlaying) return;
    this.init();
    this.bgmStep = 0;
    this.bgmPlaying = true;

    const F = {
      A2: 110.00, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196.00,
      E2: 82.41, G2: 98.00, B2: 123.47,
      E4: 329.63, G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25
    };

    const bassSeq = [
      'A2', 'A2', 'C3', 'A2', 'D3', 'A2', 'E3', 'A2',
      'A2', 'A2', 'C3', 'A2', 'D3', 'A2', 'E3', 'G3',
      'E2', 'E2', 'G2', 'E2', 'A2', 'E2', 'B2', 'E2',
      'E2', 'E2', 'G2', 'E2', 'A2', 'E2', 'B2', 'D3'
    ];

    const leadSeq = Array(32).fill(null);
    leadSeq[0] = 'E4';
    leadSeq[2] = 'A4';
    leadSeq[4] = 'B4';
    leadSeq[5] = 'C5';
    leadSeq[8] = 'B4';
    leadSeq[10] = 'G4';
    leadSeq[12] = 'A4';
    leadSeq[16] = 'B4';
    leadSeq[18] = 'E5';
    leadSeq[20] = 'D5';
    leadSeq[21] = 'B4';
    leadSeq[24] = 'A4';
    leadSeq[26] = 'G4';
    leadSeq[28] = 'E4';

    const stepDuration = 115; // 115ms per step

    this.bgmTimer = setInterval(() => {
      if (this.muted) return;
      
      const bassNote = bassSeq[this.bgmStep];
      if (bassNote && F[bassNote]) {
        this.playTone(F[bassNote], 'triangle', 0.1, 0, null, 0.05);
      }

      const leadNote = leadSeq[this.bgmStep];
      if (leadNote && F[leadNote]) {
        this.playTone(F[leadNote], 'square', 0.16, 0, null, 0.03);
      }

      this.bgmStep = (this.bgmStep + 1) % 32;
    }, stepDuration);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmStep = 0;
    this.bgmPlaying = false;
  }
}

const sound = new PokemonSound();

// ==========================================================================
// 2. CANVAS SPARKS ENGINE
// ==========================================================================
class Spark {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.radius = Math.random() * 4 + 3;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 8 + 3;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 1.5;
    this.gravity = 0.24;
    this.friction = 0.96;
    this.alpha = 1;
    this.decay = Math.random() * 0.02 + 0.015;
  }

  update() {
    this.vx *= this.friction;
    this.vy *= this.friction;
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.alpha -= this.decay;
    return this.alpha > 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class ParticleSystem {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.active = false;
  }

  init() {
    if (this.canvas) return;
    this.canvas = document.getElementById('particle-canvas');
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  resize() {
    if (this.canvas) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
  }

  spawnBurst(x, y, type = 'normal') {
    this.init();
    if (!this.ctx) return;
    let colors = ['white'];
    if (type === 'electric') colors = ['var(--type-electric)', 'white', 'hsl(60, 100%, 70%)'];
    else if (type === 'fire') colors = ['var(--type-fire)', 'hsl(20, 100%, 60%)', 'hsl(0, 100%, 55%)'];
    else if (type === 'water') colors = ['var(--type-water)', 'hsl(190, 100%, 65%)', 'white'];
    else if (type === 'grass') colors = ['var(--type-grass)', 'hsl(120, 100%, 60%)', 'hsl(150, 80%, 40%)'];
    else if (type === 'capture') colors = ['var(--poke-red)', 'white', 'hsl(0, 0%, 90%)'];

    for (let i = 0; i < 35; i++) {
      const color = colors[Math.floor(Math.random() * colors.length)];
      this.particles.push(new Spark(x, y, color));
    }
    this.start();
  }

  start() {
    this.init();
    if (!this.canvas) return;
    if (this.active) return;
    this.active = true;
    this.loop();
  }

  loop() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.particles = this.particles.filter(p => {
      const alive = p.update();
      if (alive) p.draw(this.ctx);
      return alive;
    });

    if (this.particles.length > 0) {
      requestAnimationFrame(() => this.loop());
    } else {
      this.active = false;
    }
  }
}

const particles = new ParticleSystem();

// ==========================================================================
// 3. STORAGE & ACHIEVEMENT DATABASE
// ==========================================================================
const AchievementsData = {
  starter_evolution: { name: '🧬 進化奇蹟', desc: '成功將我方的初始寶可夢進化至更高形態' },
  first_capture: { name: '🔴 新手訓練家', desc: '在對決中成功捕獲第一隻野生寶可夢' },
  speed_master: { name: '⚡ 閃電捕獲者', desc: '單題作答時間小於 1.5 秒且答對' },
  legendary_catch: { name: '🌌 傳奇大師', desc: '成功收服傳說中神秘無比的「超夢」' },
  pokedex_full: { name: '👑 圖鑑收集狂', desc: '完成所有 36 種野生寶可夢的捕獲與圖鑑登錄' },
  combo_furious: { name: '🔥 狂暴十連擊', desc: '在對決中累計獲得超過 10 Combo 的極速連擊' },
  high_points: { name: '🎓 心算大師', desc: '在戰鬥中累積獲得超過 2,000 的心算得分' },
  perfect_defense: { name: '🛡 完美閃避', desc: '在捕捉一隻怪期間無任何失誤，滿血收服' }
};

// ==========================================================================
// 3.5 PROCEDURAL SVG GENERATOR & WILD DATABASE
// ==========================================================================
class PokemonProcedural {
  static generate(cfg) {
    const color = cfg.color || 'hsl(48, 100%, 55%)';
    const accent = cfg.accentColor || 'hsl(0, 100%, 50%)';
    const body = cfg.body || 'circle';
    const ears = cfg.ears || 'none';
    const eyes = cfg.eyes || 'cute';
    const accessory = cfg.accessory || 'none';

    // SVG elements array
    let svgParts = [];

    // 1. Background Aura Glow
    svgParts.push(`<circle cx="50" cy="50" r="42" fill="${color}" opacity="0.1" />`);

    // 2. Accessory Back
    if (accessory === 'wings') {
      svgParts.push(`
        <!-- Left Wing -->
        <path d="M 32,52 C 5,30 10,12 25,38 Z" fill="${accent}" stroke="black" stroke-width="1.2" opacity="0.8"/>
        <!-- Right Wing -->
        <path d="M 68,52 C 95,30 90,12 75,38 Z" fill="${accent}" stroke="black" stroke-width="1.2" opacity="0.8"/>
      `);
    } else if (accessory === 'flame') {
      svgParts.push(`
        <!-- Fiery Tail -->
        <path d="M 68,62 Q 85,68 88,52" stroke="${color}" stroke-width="4.5" fill="none"/>
        <path d="M 86,52 C 89,32 99,32 94,52 Z" fill="red"/>
        <path d="M 87,50 C 89,38 95,38 92,50 Z" fill="${accent}"/>
      `);
    } else if (accessory === 'bubbles') {
      svgParts.push(`
        <!-- Bubbles -->
        <circle cx="22" cy="38" r="4" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.7"/>
        <circle cx="20" cy="36" r="1.5" fill="white" opacity="0.6"/>
        <circle cx="78" cy="42" r="5" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.7"/>
        <circle cx="76" cy="40" r="1.8" fill="white" opacity="0.6"/>
      `);
    } else if (accessory === 'leaves') {
      svgParts.push(`
        <!-- Leaves -->
        <path d="M 28,40 C 15,28 25,18 35,32 Z" fill="${accent}" stroke="black" stroke-width="1"/>
        <path d="M 72,40 C 85,28 75,18 65,32 Z" fill="${accent}" stroke="black" stroke-width="1"/>
      `);
    } else if (accessory === 'lightning') {
      svgParts.push(`
        <!-- Lightning Spark -->
        <polygon points="70,60 85,45 78,45 88,30 72,50 78,50 70,60" fill="${accent}" stroke="black" stroke-width="1"/>
      `);
    }

    // 3. Ears
    if (ears === 'long') {
      svgParts.push(`
        <polygon points="34,35 20,4 38,24" fill="${color}" stroke="black" stroke-width="1.5"/>
        <polygon points="20,4 16,2 20,12" fill="black" />
        <polygon points="66,35 80,4 62,24" fill="${color}" stroke="black" stroke-width="1.5"/>
        <polygon points="80,4 84,2 80,12" fill="black" />
      `);
    } else if (ears === 'swirly') {
      svgParts.push(`
        <path d="M 25,35 Q 12,18 28,26 Z" fill="${color}" stroke="black" stroke-width="1.5"/>
        <path d="M 75,35 Q 88,18 72,26 Z" fill="${color}" stroke="black" stroke-width="1.5"/>
        <path d="M 27,33 Q 18,22 26,27 M 73,33 Q 82,22 74,27" stroke="${accent}" stroke-width="1.5" fill="none"/>
      `);
    } else if (ears === 'spiky') {
      svgParts.push(`
        <polygon points="28,34 12,14 32,24" fill="${color}" stroke="black" stroke-width="1.5"/>
        <polygon points="72,34 88,14 68,24" fill="${color}" stroke="black" stroke-width="1.5"/>
      `);
    } else if (ears === 'round') {
      svgParts.push(`
        <circle cx="28" cy="30" r="9" fill="${color}" stroke="black" stroke-width="1.5"/>
        <circle cx="28" cy="30" r="5" fill="${accent}"/>
        <circle cx="72" cy="30" r="9" fill="${color}" stroke="black" stroke-width="1.5"/>
        <circle cx="72" cy="30" r="5" fill="${accent}"/>
      `);
    } else if (ears === 'rabbit') {
      svgParts.push(`
        <path d="M 32,34 Q 18,-4 32,20 Z" fill="${color}" stroke="black" stroke-width="1.5"/>
        <path d="M 30,30 Q 22,4 30,18" stroke="${accent}" stroke-width="1.5" fill="none"/>
        <path d="M 68,34 Q 82,-4 68,20 Z" fill="${color}" stroke="black" stroke-width="1.5"/>
        <path d="M 70,30 Q 78,4 70,18" stroke="${accent}" stroke-width="1.5" fill="none"/>
      `);
    }

    // 4. Body Shape
    if (body === 'circle') {
      svgParts.push(`<circle cx="50" cy="55" r="21" fill="${color}" stroke="black" stroke-width="2"/>`);
    } else if (body === 'ellipse') {
      svgParts.push(`<ellipse cx="50" cy="56" rx="22" ry="15" fill="${color}" stroke="black" stroke-width="2"/>`);
    } else if (body === 'golem') {
      svgParts.push(`<polygon points="25,50 50,38 75,50 68,72 32,72" fill="${color}" stroke="black" stroke-width="2"/>`);
    } else if (body === 'slug') {
      svgParts.push(`
        <path d="M 28,62 C 28,45 50,45 50,45 C 50,45 72,45 72,62 C 72,74 60,70 50,72 C 40,70 28,74 28,62 Z" fill="${color}" stroke="black" stroke-width="2"/>
      `);
    }

    // 5. Eyes
    if (eyes === 'cute') {
      svgParts.push(`
        <circle cx="41" cy="51" r="4.2" fill="white"/>
        <circle cx="41" cy="51" r="2.8" fill="${accent}"/>
        <circle cx="42" cy="50" r="1" fill="white"/>
        
        <circle cx="59" cy="51" r="4.2" fill="white"/>
        <circle cx="59" cy="51" r="2.8" fill="${accent}"/>
        <circle cx="58" cy="50" r="1" fill="white"/>
      `);
    } else if (eyes === 'angry') {
      svgParts.push(`
        <polygon points="36,46 47,49 44,54" fill="white" stroke="black" stroke-width="0.5"/>
        <circle cx="41" cy="50" r="1.8" fill="${accent}"/>
        
        <polygon points="64,46 53,49 56,54" fill="white" stroke="black" stroke-width="0.5"/>
        <circle cx="59" cy="50" r="1.8" fill="${accent}"/>
      `);
    } else if (eyes === 'alien') {
      svgParts.push(`
        <polygon points="39,47 48,49 46,53" fill="${accent}" stroke="white" stroke-width="0.5"/>
        <polygon points="61,47 52,49 54,53" fill="${accent}" stroke="white" stroke-width="0.5"/>
      `);
    } else if (eyes === 'sparkle') {
      svgParts.push(`
        <circle cx="40" cy="51" r="3.5" fill="black"/>
        <path d="M 40,48 L 40,54 M 37,51 L 43,51" stroke="white" stroke-width="0.8"/>
        
        <circle cx="60" cy="51" r="3.5" fill="black"/>
        <path d="M 60,48 L 60,54 M 57,51 L 63,51" stroke="white" stroke-width="0.8"/>
      `);
    }

    // 6. Blush Cheeks
    if (cfg.blush) {
      svgParts.push(`
        <circle cx="32" cy="58" r="3.2" fill="${cfg.blushColor || 'red'}" opacity="0.6"/>
        <circle cx="68" cy="58" r="3.2" fill="${cfg.blushColor || 'red'}" opacity="0.6"/>
      `);
    }

    // 7. Mouth
    if (cfg.mouth === 'smile') {
      svgParts.push(`<path d="M 46,57 Q 50,60 54,57" stroke="black" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
    } else if (cfg.mouth === 'open') {
      svgParts.push(`<ellipse cx="50" cy="58" rx="2.5" ry="3.5" fill="red" stroke="black" stroke-width="1"/>`);
    } else if (cfg.mouth === 'frown') {
      svgParts.push(`<path d="M 46,59 Q 50,56 54,59" stroke="black" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
    } else {
      svgParts.push(`<path d="M 47,57 L 53,57" stroke="black" stroke-width="1.2" stroke-linecap="round"/>`);
    }

    return `
      <svg class="anim-idle-float" viewBox="0 0 100 100">
        ${svgParts.join('\n')}
      </svg>
    `;
  }
}

const Gen1Names = [
  "妙蛙種子", "妙蛙草", "妙蛙花", "小火龍", "火恐龍", "噴火龍", "傑尼龜", "卡咪龜", "水箭龜",
  "綠毛蟲", "鐵甲蛹", "巴大蝶", "獨角蟲", "鐵殼蛹", "大針蜂", "波波", "比比鳥", "大比鳥",
  "小拉達", "拉達", "烈雀", "大嘴雀", "阿柏蛇", "阿柏怪", "皮卡丘", "雷丘", "穿山鼠", "穿山王",
  "尼多蘭", "尼多娜", "尼多后", "尼多朗", "尼多力諾", "尼多王", "皮皮", "皮可西", "六尾", "九尾",
  "胖丁", "胖可丁", "超音蝠", "大嘴蝠", "走路草", "臭臭花", "霸王花", "派拉斯", "派拉斯特",
  "毛球", "摩魯蛾", "地鼠", "三地鼠", "喵喵", "貓老大", "可達鴨", "哥達鴨", "猴怪", "火爆猴",
  "卡蒂狗", "風速狗", "蚊香蝌蚪", "蚊香君", "蚊香泳士", "凱西", "勇基拉", "胡地", "腕力", "豪力",
  "怪力", "喇叭芽", "口呆花", "大食花", "瑪瑙水母", "毒刺水母", "小拳石", "隆隆石", "隆隆岩",
  "小火馬", "烈焰馬", "呆呆獸", "呆殼獸", "小磁怪", "三合一磁怪", "大蔥鴨", "嘟嘟", "嘟嘟利",
  "小海獅", "白海獅", "臭泥", "臭臭泥", "大舌貝", "刺甲貝", "鬼斯", "鬼斯通", "耿鬼", "大岩蛇",
  "催眠貘", "引夢貘人", "大鉗蟹", "巨鉗蟹", "霹靂電球", "頑皮雷彈", "蛋蛋", "椰蛋樹", "卡拉卡拉",
  "嘎啦嘎啦", "飛腿郎", "快拳郎", "大舌頭", "瓦斯彈", "雙彈瓦斯", "獨角犀牛", "鑽角犀獸", "吉利蛋",
  "蔓藤怪", "袋獸", "墨海馬", "海刺龍", "角金魚", "金魚王", "海星星", "寶石海星", "魔牆人偶",
  "飛天螳螂", "迷唇姐", "電擊獸", "鴨嘴火獸", "凱羅斯", "肯泰羅", "鯉魚王", "暴鯉龍", "拉普拉斯",
  "百變怪", "伊布", "水伊布", "雷伊布", "火伊布", "多邊獸", "菊石獸", "多刺菊石獸", "化石盔",
  "鐮刀盔", "化石翼龍", "卡比獸", "急凍鳥", "閃電鳥", "火焰鳥", "迷你龍", "哈克龍", "快龍",
  "超夢", "夢幻"
];

const PokemonTypesMap = {
  "妙蛙種子": ["草", "毒"], "妙蛙草": ["草", "毒"], "妙蛙花": ["草", "毒"],
  "小火龍": ["火"], "火恐龍": ["火"], "噴火龍": ["火", "飛"],
  "傑尼龜": ["水"], "卡咪龜": ["水"], "水箭龜": ["水"],
  "綠毛蟲": ["蟲"], "鐵甲蛹": ["蟲"], "巴大蝶": ["蟲", "飛"],
  "獨角蟲": ["蟲", "毒"], "鐵殼蛹": ["蟲", "毒"], "大針蜂": ["蟲", "毒"],
  "波波": ["一般", "飛"], "比比鳥": ["一般", "飛"], "大比鳥": ["一般", "飛"],
  "小拉達": ["一般"], "拉達": ["一般"],
  "烈雀": ["一般", "飛"], "大嘴雀": ["一般", "飛"],
  "阿柏蛇": ["毒"], "阿柏怪": ["毒"],
  "皮卡丘": ["電"], "雷丘": ["電"],
  "穿山鼠": ["地面"], "穿山王": ["地面"],
  "尼多蘭": ["毒"], "尼多娜": ["毒"], "尼多后": ["毒", "地面"],
  "尼多朗": ["毒"], "尼多力諾": ["毒"], "尼多王": ["毒", "地面"],
  "皮皮": ["妖精"], "皮可西": ["妖精"],
  "六尾": ["火"], "九尾": ["火"],
  "胖丁": ["一般", "妖精"], "胖可丁": ["一般", "妖精"],
  "超音蝠": ["毒", "飛"], "大嘴蝠": ["毒", "飛"],
  "走路草": ["草", "毒"], "臭臭花": ["草", "毒"], "霸王花": ["草", "毒"],
  "派拉斯": ["蟲", "草"], "派拉斯特": ["蟲", "草"],
  "毛球": ["蟲", "毒"], "摩魯蛾": ["蟲", "毒"],
  "地鼠": ["地面"], "三地鼠": ["地面"],
  "喵喵": ["一般"], "貓老大": ["一般"],
  "可達鴨": ["水"], "哥達鴨": ["水"],
  "猴怪": ["格鬥"], "火爆猴": ["格鬥"],
  "卡蒂狗": ["火"], "風速狗": ["火"],
  "蚊香蝌蚪": ["水"], "蚊香君": ["水"], "蚊香泳士": ["水", "格鬥"],
  "凱西": ["超能力"], "勇基拉": ["超能力"], "胡地": ["超能力"],
  "腕力": ["格鬥"], "豪力": ["格鬥"], "怪力": ["格鬥"],
  "喇叭芽": ["草", "毒"], "口呆花": ["草", "毒"], "大食花": ["草", "毒"],
  "瑪瑙水母": ["水", "毒"], "毒刺水母": ["水", "毒"],
  "小拳石": ["岩石", "地面"], "隆隆石": ["岩石", "地面"], "隆隆岩": ["岩石", "地面"],
  "小火馬": ["火"], "烈焰馬": ["火"],
  "呆呆獸": ["水", "超能力"], "呆殼獸": ["水", "超能力"],
  "小磁怪": ["電", "鋼"], "三合一磁怪": ["電", "鋼"],
  "大蔥鴨": ["一般", "飛"], "嘟嘟": ["一般", "飛"], "嘟嘟利": ["一般", "飛"],
  "小海獅": ["水"], "白海獅": ["水", "冰"],
  "臭泥": ["毒"], "臭臭泥": ["毒"],
  "大舌貝": ["水"], "刺甲貝": ["水", "冰"],
  "鬼斯": ["幽靈", "毒"], "鬼斯通": ["幽靈", "毒"], "耿鬼": ["幽靈", "毒"],
  "大岩蛇": ["岩石", "地面"],
  "催眠貘": ["超能力"], "引夢貘人": ["超能力"],
  "大鉗蟹": ["水"], "巨鉗蟹": ["水"],
  "霹靂電球": ["電"], "頑皮雷彈": ["電"],
  "蛋蛋": ["草", "超能力"], "椰蛋樹": ["草", "超能力"],
  "卡拉卡拉": ["地面"], "嘎啦嘎啦": ["地面"],
  "飛腿郎": ["格鬥"], "快拳郎": ["格鬥"],
  "大舌頭": ["一般"],
  "瓦斯彈": ["毒"], "雙彈瓦斯": ["毒"],
  "獨角犀牛": ["地面", "岩石"], "鑽角犀獸": ["地面", "岩石"],
  "吉利蛋": ["一般"],
  "蔓藤怪": ["草"],
  "袋獸": ["一般"],
  "墨海馬": ["水"], "海刺龍": ["水"],
  "角金魚": ["水"], "金魚王": ["水"],
  "海星星": ["水"], "寶石海星": ["水", "超能力"],
  "魔牆人偶": ["超能力", "妖精"],
  "飛天螳螂": ["蟲", "飛"],
  "迷唇姐": ["冰", "超能力"],
  "電擊獸": ["電"],
  "鴨嘴火獸": ["火"],
  "凱羅斯": ["蟲"],
  "肯泰羅": ["一般"],
  "鯉魚王": ["水"], "暴鯉龍": ["水", "飛"], "拉普拉斯": ["水", "冰"],
  "百變怪": ["一般"],
  "伊布": ["一般"], "水伊布": ["水"], "雷伊布": ["電"], "火伊布": ["火"],
  "多邊獸": ["一般"],
  "菊石獸": ["岩石", "水"], "多刺菊石獸": ["岩石", "水"],
  "化石盔": ["岩石", "水"], "鐮刀盔": ["岩石", "水"],
  "化石翼龍": ["岩石", "飛"],
  "卡比獸": ["一般"],
  "急凍鳥": ["冰", "飛"], "閃電鳥": ["電", "飛"], "火焰鳥": ["火", "飛"],
  "迷你龍": ["龍"], "哈克龍": ["龍"], "快龍": ["龍", "飛"],
  "超夢": ["超能力"], "夢幻": ["超能力"]
};

const TypeColors = {
  "一般": { bg: "hsl(60, 10%, 60%)", text: "#fff" },
  "火": { bg: "hsl(15, 90%, 55%)", text: "#fff" },
  "水": { bg: "hsl(210, 90%, 55%)", text: "#fff" },
  "草": { bg: "hsl(120, 70%, 45%)", text: "#fff" },
  "電": { bg: "hsl(45, 100%, 50%)", text: "#000" },
  "冰": { bg: "hsl(180, 80%, 60%)", text: "#000" },
  "格鬥": { bg: "hsl(0, 75%, 45%)", text: "#fff" },
  "毒": { bg: "hsl(290, 70%, 45%)", text: "#fff" },
  "地面": { bg: "hsl(40, 60%, 45%)", text: "#fff" },
  "飛": { bg: "hsl(240, 70%, 75%)", text: "#000" },
  "超能力": { bg: "hsl(330, 85%, 55%)", text: "#fff" },
  "蟲": { bg: "hsl(80, 75%, 40%)", text: "#fff" },
  "岩石": { bg: "hsl(50, 40%, 45%)", text: "#fff" },
  "幽靈": { bg: "hsl(260, 50%, 45%)", text: "#fff" },
  "龍": { bg: "hsl(250, 80%, 50%)", text: "#fff" },
  "鋼": { bg: "hsl(210, 20%, 65%)", text: "#000" },
  "妖精": { bg: "hsl(340, 80%, 75%)", text: "#000" }
};

const TypeEmojis = {
  "一般": "🔘", "火": "🔥", "水": "💧", "草": "🍃", "電": "⚡", "冰": "❄️",
  "格鬥": "🥊", "毒": "☠️", "地面": "⛰️", "飛": "🦅", "超能力": "🔮",
  "蟲": "🐛", "岩石": "🪨", "幽靈": "👻", "龍": "🐉", "鋼": "⚙️", "妖精": "🧚"
};

function getTypeBadgeHTML(type) {
  const cfg = TypeColors[type] || { bg: "hsl(0, 0%, 50%)", text: "#fff" };
  return `<span style="display: inline-block; padding: 2px 7px; font-size: 0.65rem; font-weight: 700; border-radius: 4px; background-color: ${cfg.bg}; color: ${cfg.text}; box-shadow: 0 0 5px ${cfg.bg}; text-shadow: 1px 1px 1px rgba(0,0,0,0.6); margin-right: 4px; border: 1px solid rgba(255,255,255,0.2); font-family: var(--font-main); letter-spacing: 0.5px;">${type}</span>`;
}

function getPokemonConfig(name, index) {
  const legendary = ["超夢", "夢幻", "急凍鳥", "閃電鳥", "火焰鳥"].includes(name);

  let tier = "Trainer";
  let hp = 40;
  let timeLimit = 3.5;
  let expYield = 35;

  const masters = [
    "妙蛙花", "噴火龍", "水箭龜", "巴大蝶", "大針蜂", "大比鳥", "拉達", "大嘴雀", "阿柏怪", 
    "雷丘", "穿山王", "尼多后", "尼多王", "皮可西", "九尾", "胖可丁", "大嘴蝠", 
    "霸王花", "派拉斯特", "摩魯蛾", "三地鼠", "貓老大", "哥達鴨", "火爆猴", "風速狗", 
    "蚊香泳士", "胡地", "怪力", "大食花", "毒刺水母", "隆隆岩", "烈焰馬", "呆殼獸", 
    "三合一磁怪", "嘟嘟利", "白海獅", "臭臭泥", "刺甲貝", "耿鬼", "大岩蛇", "引夢貘人", 
    "巨鉗蟹", "頑皮雷彈", "椰蛋樹", "嘎啦嘎啦", "飛腿郎", "快拳郎", "雙彈瓦斯", "鑽角犀獸", 
    "袋獸", "海刺龍", "金魚王", "寶石海星", "魔牆人偶", "飛天螳螂", "迷唇姐", "電擊獸", 
    "鴨嘴火獸", "凱羅斯", "肯泰羅", "暴鯉龍", "拉普拉斯", "水伊布", "雷伊布", "火伊布", 
    "多邊獸", "多刺菊石獸", "鐮刀盔", "化石翼龍", "卡比獸", "哈克龍", "快龍", "超夢", "夢幻"
  ];

  const novices = [
    "綠毛蟲", "鐵甲蛹", "獨角蟲", "鐵殼蛹", "波波", "小拉達", "烈雀", "阿柏蛇", 
    "穿山鼠", "尼多蘭", "尼多朗", "皮皮", "六尾", "胖丁", "超音蝠", "走路草", 
    "派拉斯", "毛球", "地鼠", "喵喵", "可達鴨", "猴怪", "卡蒂狗", "蚊香蝌蚪", 
    "凱西", "腕力", "喇叭芽", "瑪瑙水母", "小拳石", "小火馬", "呆呆獸", "小磁怪", 
    "大蔥鴨", "嘟嘟", "小海獅", "臭泥", "大舌貝", "鬼斯", "催眠貘", "大鉗蟹", 
    "霹靂電球", "蛋蛋", "卡拉卡拉", "大舌頭", "瓦斯彈", "獨角犀牛", "吉利蛋", "蔓藤怪", 
    "墨海馬", "角金魚", "海星星", "鯉魚王", "百變怪", "伊布", "菊石獸", "化石盔", "迷你龍"
  ];

  if (legendary) {
    tier = "Master";
    hp = 90 + (index % 5) * 10;
    timeLimit = 2.0;
    expYield = 80 + (index % 5) * 5;
  } else if (masters.includes(name)) {
    tier = "Master";
    hp = 70 + (index % 10) * 5;
    timeLimit = 2.4 + (index % 5) * 0.1;
    expYield = 65 + (index % 10) * 3;
  } else if (novices.includes(name)) {
    tier = "Novice";
    hp = 20 + (index % 10) * 2;
    timeLimit = 4.8 + (index % 5) * 0.2;
    expYield = 20 + (index % 10) * 1;
  } else {
    // 中階進化 / 基礎實力
    tier = "Trainer";
    hp = 40 + (index % 10) * 3;
    timeLimit = 3.2 + (index % 5) * 0.1;
    expYield = 35 + (index % 10) * 2;
  }

  // 根據名字與編號生成穩定的隨機特徵雜湊
  const h = Math.abs(name.split("").reduce((acc, char) => (acc << 5) - acc + char.charCodeAt(0), 0) + index);
  
  const bodies = ["circle", "ellipse", "golem", "slug"];
  const earsStyles = ["none", "long", "swirly", "spiky", "round", "rabbit"];
  const eyesStyles = ["cute", "angry", "alien", "sparkle"];
  const accessories = ["none", "wings", "flame", "bubbles", "leaves", "lightning"];
  const mouths = ["smile", "open", "frown", "neutral"];

  const hue = h % 360;
  const sat = 70 + (h % 30);
  const light = 40 + (h % 20);
  const color = `hsl(${hue}, ${sat}%, ${light}%)`;
  const accentColor = `hsl(${(hue + 120) % 360}, ${sat}%, ${light + 10}%)`;

  const body = bodies[h % bodies.length];
  const ears = earsStyles[(h >> 2) % earsStyles.length];
  const eyes = eyesStyles[(h >> 4) % eyesStyles.length];
  const accessory = accessories[(h >> 6) % accessories.length];
  const mouth = mouths[(h >> 8) % mouths.length];
  const blush = h % 2 === 0;

  return {
    name,
    hp,
    timeLimit: parseFloat(timeLimit.toFixed(1)),
    expYield,
    tier,
    legendary,
    procedural: {
      body,
      ears,
      eyes,
      accessory,
      color,
      accentColor,
      blush,
      blushColor: h % 3 === 0 ? "red" : "orange",
      mouth
    }
  };
}

const WildDatabase = Gen1Names.map((name, idx) => getPokemonConfig(name, idx));

// ==========================================================================
// LEVEL SYSTEM – centralised EXP curve & companion state helpers
// ==========================================================================
class LevelSystem {
  static MAX_LEVEL = 100;

  /** Cumulative EXP needed to *reach* level N (N >= 1). Level 1 = 0 EXP. */
  static expForLevel(n) {
    if (n <= 1) return 0;
    return Math.floor(50 * Math.pow(n - 1, 1.85));
  }

  /** EXP needed to advance FROM level N to N+1. */
  static expToNextLevel(n) {
    if (n >= this.MAX_LEVEL) return Infinity;
    return this.expForLevel(n + 1) - this.expForLevel(n);
  }

  /** Compute level from cumulative totalExp. Returns 1-100. */
  static levelFromExp(totalExp) {
    let lv = 1;
    while (lv < this.MAX_LEVEL && totalExp >= this.expForLevel(lv + 1)) lv++;
    return lv;
  }

  /**
   * Compute the EXP gained in one battle.
   * @param {number} expYield – base yield of the wild Pokémon
   * @param {string} difficulty – 'easy'|'medium'|'hard'|'master'
   * @param {number} maxCombo  – highest combo in the session
   * @param {boolean} speedBonus  – true if avg answer time < 2s
   * @param {boolean} perfectBonus – true if no HP lost
   */
  static calcBattleExp(expYield, difficulty, maxCombo, speedBonus, perfectBonus) {
    const diffMult = { easy: 0.8, medium: 1.0, hard: 1.5, master: 2.2 }[difficulty] || 1.0;
    const combo    = Math.min(50, maxCombo * 5);
    const speed    = speedBonus  ? 30 : 0;
    const perfect  = perfectBonus ? 20 : 0;
    return Math.round((expYield * diffMult) + combo + speed + perfect);
  }

  /**
   * Return which of 4 "rank" stages (1-4) a level falls into.
   * 1 = LV.1-9, 2 = LV.10-29, 3 = LV.30-59, 4 = LV.60+
   */
  static rankFromLevel(lv) {
    if (lv >= 60) return 4;
    if (lv >= 30) return 3;
    if (lv >= 10) return 2;
    return 1;
  }

  /** Evolution thresholds (lv at which form changes). */
  static EVO_LEVELS = [10, 30, 60];

  /** True if this level is an evolution trigger level. */
  static isEvoLevel(lv) {
    return this.EVO_LEVELS.includes(lv);
  }

  /**
   * Resolve the display name of a companion given its key and current level.
   * Returns the correct 4-stage name.
   */
  static getName(key, lv) {
    const rank = this.rankFromLevel(lv);
    const names = {
      pika:   ['皮丘',   '皮卡丘',   '雷丘',     '雷帝形態'],
      char:   ['小火龍', '火恐龍',   '噴火龍',   '超級噴火龍'],
      squir:  ['傑尼龜', '卡咪龜',   '水箭龜',   '超級水箭龜'],
      bulb:   ['妙蛙種子','妙蛙草',  '妙蛙花',   '超級妙蛙花'],
      eevee:  ['伊布',   '雷伊布',   '仙伊布',   '伊布精靈'],
      jiggly: ['胖丁',   '胖可丁',   '圓仙',     '幻圓仙'],
    };
    return (names[key] || names.pika)[rank - 1];
  }

  /**
   * Compute dynamic player max HP based on level.
   * LV.1=10, LV.50=20, LV.100=30
   */
  static maxHp(lv) {
    return 10 + Math.floor(lv / 5);
  }

  /**
   * Compute damage multiplier for a level.
   * LV.1 ≈ 1.02×, LV.50 ≈ 2×, LV.100 ≈ 3×
   */
  static dmgMultiplier(lv) {
    return parseFloat((1 + lv * 0.02).toFixed(2));
  }
}

class StorageManager {

  // 無縫遷移舊版單人存檔
  static migrateLegacySave() {
    const oldSave = localStorage.getItem('poke_multi_save');
    const defaultName = "預設訓練家";
    let profilesStr = localStorage.getItem('poke_multi_profiles');

    let list = [];
    let listChanged = false;

    // 1. 解析現有的帳號清單
    try {
      if (profilesStr) {
        list = JSON.parse(profilesStr) || [];
      }
    } catch (e) {
      console.error("Failed to parse profiles list:", e);
    }

    // 2. 掃描 localStorage 中的所有存檔帳號，恢復可能遺漏的 orphaned 帳號
    const orphanedProfiles = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('poke_multi_save_')) {
        const name = key.replace('poke_multi_save_', '');
        if (name && !list.includes(name)) {
          orphanedProfiles.push(name);
        }
      }
    }

    if (orphanedProfiles.length > 0) {
      list = [...list, ...orphanedProfiles];
      listChanged = true;
      console.log("Successfully recovered orphaned profiles:", orphanedProfiles);
    }

    // 3. 如果清單仍然是空的，且沒有任何存檔，則初始化預設帳號
    if (list.length === 0) {
      list = [defaultName];
      listChanged = true;
      
      // 如果有最古老的舊單人存檔，遷移過去
      if (oldSave) {
        localStorage.setItem(`poke_multi_save_${defaultName}`, oldSave);
        localStorage.removeItem('poke_multi_save');
      } else {
        const initial = {
          starterLevels: { pika: 1, char: 1, squir: 1, bulb: 1, eevee: 1, jiggly: 1 },
          starterExps: { pika: 0, char: 0, squir: 0, bulb: 0, eevee: 0, jiggly: 0 },
          capturedList: [],
          highScore: 0,
          achievements: [],
          questionStats: {},
          difficulty: 'medium'
        };
        localStorage.setItem(`poke_multi_save_${defaultName}`, JSON.stringify(initial));
      }
    }

    // 4. 儲存更新後的帳號清單
    if (listChanged || !localStorage.getItem('poke_multi_profiles')) {
      localStorage.setItem('poke_multi_profiles', JSON.stringify(list));
    }

    // 5. 確保作用中的帳號 (current profile) 存在且在清單中
    let current = localStorage.getItem('poke_multi_current_profile');
    if (!current || !list.includes(current)) {
      current = list[0] || defaultName;
      localStorage.setItem('poke_multi_current_profile', current);
    }

    // 6. 處理最古老的舊單人存檔（若存在且不是剛初始化的情況）
    if (oldSave) {
      try {
        const oldSaveParsed = JSON.parse(oldSave);
        const hasLevelProgress = Object.values(oldSaveParsed.starterLevels || {}).some(lv => lv > 1);
        const hasExpProgress = Object.values(oldSaveParsed.starterExps || {}).some(exp => exp > 0);
        const hasHighScore = (oldSaveParsed.highScore || 0) > 0;
        const hasCaptured = oldSaveParsed.capturedList && oldSaveParsed.capturedList.length > 0;
        const hasProgress = hasLevelProgress || hasExpProgress || hasHighScore || hasCaptured;
        
        if (hasProgress) {
          const legacyProfileName = "單人舊存檔";
          let targetName = legacyProfileName;
          if (list.includes(legacyProfileName)) {
            let suffix = 1;
            while (list.includes(`${legacyProfileName}${suffix}`)) {
              suffix++;
            }
            targetName = `${legacyProfileName}${suffix}`;
          }
          
          list.push(targetName);
          localStorage.setItem('poke_multi_profiles', JSON.stringify(list));
          localStorage.setItem(`poke_multi_save_${targetName}`, oldSave);
          localStorage.setItem('poke_multi_current_profile', targetName);
        }
      } catch (e) {
        console.error("Failed to migrate legacy save:", e);
      } finally {
        localStorage.removeItem('poke_multi_save');
      }
    }
  }

  static getCurrentProfile() {
    this.migrateLegacySave();
    let current = localStorage.getItem('poke_multi_current_profile');
    
    // 額外防禦：直接從 localStorage 獲取清單以防潛在遞迴
    let list = [];
    try {
      const listStr = localStorage.getItem('poke_multi_profiles');
      if (listStr) list = JSON.parse(listStr) || [];
    } catch (e) {}
    if (list.length === 0) list = ["預設訓練家"];

    if (!current || !list.includes(current)) {
      current = list[0] || "預設訓練家";
      localStorage.setItem('poke_multi_current_profile', current);
    }
    return current;
  }

  static setCurrentProfile(name) {
    this.migrateLegacySave();
    localStorage.setItem('poke_multi_current_profile', name);
    this.onStorageChange();
  }

  static getProfilesList() {
    this.migrateLegacySave();
    try {
      return JSON.parse(localStorage.getItem('poke_multi_profiles')) || ["預設訓練家"];
    } catch(e) {
      return ["預設訓練家"];
    }
  }

  static createProfile(name) {
    this.migrateLegacySave();
    const cleanName = name.trim();
    if (!cleanName) return { success: false, msg: "訓練家名稱不可為空！" };
    
    let list = this.getProfilesList();
    if (list.includes(cleanName)) {
      return { success: false, msg: "該訓練家名稱已存在！" };
    }

    list.push(cleanName);
    localStorage.setItem('poke_multi_profiles', JSON.stringify(list));

    const initial = {
      starterLevels: { pika: 1, char: 1, squir: 1, bulb: 1, eevee: 1, jiggly: 1 },
      starterExps: { pika: 0, char: 0, squir: 0, bulb: 0, eevee: 0, jiggly: 0 },
      capturedList: [],
      highScore: 0,
      achievements: [],
      questionStats: {},
      difficulty: 'medium'
    };
    localStorage.setItem(`poke_multi_save_${cleanName}`, JSON.stringify(initial));
    
    this.onStorageChange();
    return { success: true };
  }

  static deleteProfile(name) {
    this.migrateLegacySave();
    let list = this.getProfilesList();
    if (list.length <= 1) {
      return { success: false, msg: "至少需保留一個訓練家帳號！" };
    }
    
    const current = this.getCurrentProfile();
    if (name === current) {
      return { success: false, msg: "無法刪除目前正在使用中的帳號！" };
    }

    list = list.filter(p => p !== name);
    localStorage.setItem('poke_multi_profiles', JSON.stringify(list));
    localStorage.removeItem(`poke_multi_save_${name}`);

    this.onStorageChange();
    return { success: true };
  }

  static renameProfile(oldName, newName) {
    this.migrateLegacySave();
    const cleanOld = oldName.trim();
    const cleanNew = newName.trim();
    if (!cleanNew) return { success: false, msg: "名稱不可為空！" };
    if (cleanNew.length > 8) return { success: false, msg: "名稱最多 8 個字！" };
    if (cleanOld === cleanNew) return { success: true };

    let list = this.getProfilesList();
    if (list.includes(cleanNew)) {
      return { success: false, msg: "該名稱已存在！" };
    }

    // Replace in list
    list = list.map(name => name === cleanOld ? cleanNew : name);
    localStorage.setItem('poke_multi_profiles', JSON.stringify(list));

    // Move save data
    const saveData = localStorage.getItem(`poke_multi_save_${cleanOld}`);
    if (saveData) {
      localStorage.setItem(`poke_multi_save_${cleanNew}`, saveData);
      localStorage.removeItem(`poke_multi_save_${cleanOld}`);
    }

    // If it was the current active profile, update active profile key
    const current = this.getCurrentProfile();
    if (current === cleanOld) {
      localStorage.setItem('poke_multi_current_profile', cleanNew);
    }

    this.onStorageChange();
    return { success: true };
  }

  static getSave() {
    this.migrateLegacySave();
    const current = this.getCurrentProfile();
    let data = localStorage.getItem(`poke_multi_save_${current}`);
    
    if (!data) {
      data = {
        starterLevels: { pika: 1, char: 1, squir: 1, bulb: 1, eevee: 1, jiggly: 1 },
        starterExps: { pika: 0, char: 0, squir: 0, bulb: 0, eevee: 0, jiggly: 0 },
        capturedList: [],
        highScore: 0,
        achievements: [],
        questionStats: {},
        difficulty: 'medium'
      };
      localStorage.setItem(`poke_multi_save_${current}`, JSON.stringify(data));
      return data;
    }
    
    try {
      data = JSON.parse(data);
    } catch(e) {
      console.warn("Corrupted save file, resetting...", e);
      data = {
        starterLevels: { pika: 1, char: 1, squir: 1, bulb: 1, eevee: 1, jiggly: 1 },
        starterExps: { pika: 0, char: 0, squir: 0, bulb: 0, eevee: 0, jiggly: 0 },
        capturedList: [],
        highScore: 0,
        achievements: [],
        questionStats: {},
        difficulty: 'medium'
      };
      this.save(data);
      return data;
    }

    if (!data.capturedList) data.capturedList = [];
    if (!data.achievements) data.achievements = [];
    if (!data.starterLevels) data.starterLevels = { pika: 1, char: 1, squir: 1, bulb: 1, eevee: 1, jiggly: 1 };
    if (!data.starterExps) data.starterExps = { pika: 0, char: 0, squir: 0, bulb: 0, eevee: 0, jiggly: 0 };
    if (!data.questionStats) data.questionStats = {};
    if (!data.difficulty) data.difficulty = 'medium';
    if (!data.capturedCounts) data.capturedCounts = {};
    if (!data.recentAnsweringLogs) data.recentAnsweringLogs = [];
    if (!data.questionRangeType) data.questionRangeType = 'standard';
    if (!data.customMultipliers) data.customMultipliers = [2, 3, 4, 5, 6, 7, 8, 9];

    // Fill in missing starters for backwards compatibility
    const KEYS = ['pika', 'char', 'squir', 'bulb', 'eevee', 'jiggly'];
    KEYS.forEach(k => {
      if (data.starterLevels[k] === undefined) data.starterLevels[k] = 1;
      if (data.starterExps[k] === undefined) data.starterExps[k] = 0;
    });

    // Back-compat: migrate old 3-stage saves (lv 1/2/3) → new LV.1-100 system
    // Only run once, guarded by `data.lvMigrated` flag
    if (!data.lvMigrated) {
      KEYS.forEach(k => {
        const oldLv = data.starterLevels[k];
        if (oldLv === 3) {
          // Third form → start of rank-3 (LV.30)
          data.starterLevels[k] = 30;
          data.starterExps[k] = LevelSystem.expForLevel(30);
        } else if (oldLv === 2) {
          // Second form → start of rank-2 (LV.10)
          data.starterLevels[k] = 10;
          data.starterExps[k] = LevelSystem.expForLevel(10);
        } else {
          // lv=1: carry over some EXP proportionally (old exp was out of 100)
          const oldExp = data.starterExps[k] || 0;
          const carry = Math.min(oldExp * 10, LevelSystem.expForLevel(2) - 1);
          data.starterExps[k] = carry;
          data.starterLevels[k] = LevelSystem.levelFromExp(carry);
        }
      });
      data.lvMigrated = true;
      // Persist migration immediately
      const current = this.getCurrentProfile();
      localStorage.setItem(`poke_multi_save_${current}`, JSON.stringify(data));
    }

    // Ensure starterLevels always mirrors cumulative exp (source of truth)
    KEYS.forEach(k => {
      data.starterLevels[k] = LevelSystem.levelFromExp(data.starterExps[k]);
    });

    // Back-compat: ensure totalTime on questionStats entries
    Object.values(data.questionStats).forEach(s => {
      if (s.totalTime === undefined) s.totalTime = 0;
      if (s.totalCorrectWithTime === undefined) s.totalCorrectWithTime = 0;
    });

    return data;
  }

  static save(data) {
    this.migrateLegacySave();
    const current = this.getCurrentProfile();
    localStorage.setItem(`poke_multi_save_${current}`, JSON.stringify(data));
    this.onStorageChange();
  }

  static unlockAchievement(id) {
    const data = this.getSave();
    if (!data.achievements.includes(id)) {
      data.achievements.push(id);
      this.save(data);
      
      const toast = document.getElementById('achievement-toast-element');
      const toastName = document.getElementById('toast-name-element');
      
      toastName.innerText = AchievementsData[id].name;
      sound.playAchievement();
      
      // Floating sparks
      particles.spawnBurst(window.innerWidth - 200, window.innerHeight - 50, 'electric');
      
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 4000);
    }
  }

  static addCaptured(name) {
    const data = this.getSave();
    if (!data.capturedCounts) data.capturedCounts = {};
    data.capturedCounts[name] = (data.capturedCounts[name] || 0) + 1;

    if (!data.capturedList.includes(name)) {
      data.capturedList.push(name);
      
      // Check full pokedex achievements (151 Gen 1 species total now)
      if (data.capturedList.length >= 151) {
        this.unlockAchievement('pokedex_full');
      }
    }
    this.save(data);
  }

  // 儲存體異動觸發雲端自動備份 Hook
  static onStorageChange() {
    this.uploadCurrentStateToCloudSilent();
  }

  // 背景靜默備份全部遊戲紀錄至 Firebase Firestore
  static async uploadCurrentStateToCloudSilent() {
    if (typeof firebaseEnabled === 'undefined' || !firebaseEnabled || !db || !auth) return;
    const user = auth.currentUser;
    if (!user) return;

    try {
      const backupObj = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('poke_multi_') || key === 'poke_muted')) {
          backupObj[key] = localStorage.getItem(key);
        }
      }

      await db.collection('users_saves').doc(user.uid).set({
        backupData: backupObj,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      console.log("Successfully auto-backed up game records to cloud (Firebase) under UID:", user.uid);
    } catch (e) {
      console.warn("Silent cloud backup failed (might be due to Firestore not initialized or permission rules):", e);
    }
  }

  // 偵測到本地資料為空時，自動從雲端載入並還原歷史存檔
  static async autoRestoreFromCloudIfEmpty(uid) {
    if (typeof firebaseEnabled === 'undefined' || !firebaseEnabled || !db) return;
    
    // 檢查本地是否為空（無存檔或僅有一個無進度的「預設訓練家」）
    const list = localStorage.getItem('poke_multi_profiles');
    let isEmpty = !list;
    if (list) {
      try {
        const parsed = JSON.parse(list);
        if (parsed.length === 1 && parsed[0] === "預設訓練家") {
          const data = localStorage.getItem("poke_multi_save_預設訓練家");
          if (!data) {
            isEmpty = true;
          } else {
            const parsedData = JSON.parse(data);
            const levelSum = Object.values(parsedData.starterLevels || {}).reduce((a, b) => a + b, 0);
            if (levelSum === 6 && (parsedData.highScore || 0) === 0 && (parsedData.capturedList || []).length === 0) {
              isEmpty = true;
            }
          }
        }
      } catch (e) {}
    }

    if (!isEmpty) return;

    try {
      const doc = await db.collection('users_saves').doc(uid).get();
      if (doc.exists) {
        const cloudData = doc.data();
        if (cloudData && cloudData.backupData) {
          console.log("Auto-restoring game progress from Firebase Cloud for UID:", uid);
          Object.entries(cloudData.backupData).forEach(([k, v]) => {
            localStorage.setItem(k, v);
          });
          
          alert("🎉 偵測到雲端資料庫中存在您的玩樂紀錄！\n系統已自動為您還原進度，請點選確定以重新載入網頁。");
          window.location.reload();
        }
      }
    } catch (e) {
      console.warn("Silent cloud restore check failed:", e);
    }
  }
}

// ==========================================================================
// 3.5. FIREBASE SYSTEM & CLOUD STORAGE SYNC
// ==========================================================================

// Pre-configured public testing Firebase Project for out-of-the-box multiplayer
const firebaseConfig = {
  apiKey: "AIzaSyAs-PokeMathDemoProjectForPVPNew",
  authDomain: "poke-math-pvp-demo.firebaseapp.com",
  projectId: "poke-math-pvp-demo",
  storageBucket: "poke-math-pvp-demo.appspot.com",
  messagingSenderId: "987654321098",
  appId: "1:987654321098:web:9a8b7c6d5e4f3g2h1i"
};

let db = null;
let auth = null;
let firebaseEnabled = false;

async function initFirebase() {
  try {
    if (typeof firebase !== 'undefined') {
      let config = firebaseConfig;
      
      // If hosted on Firebase Hosting, dynamically fetch current hosting config!
      if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        try {
          const response = await fetch('/__/firebase/init.json');
          if (response.ok) {
            config = await response.json();
            console.log("Dynamically loaded Firebase config from hosting environment:", config);
          }
        } catch(e) {
          console.warn("Could not fetch /__/firebase/init.json, falling back to default configuration.");
        }
      }
      
      firebase.initializeApp(config);
      db = firebase.firestore();
      auth = firebase.auth();
      firebaseEnabled = true;
      console.log("Firebase initialized successfully.");
      
      // 綁定 Auth 狀態改變監聽器
      auth.onAuthStateChanged(user => {
        if (user) {
          console.log("Auth State Changed: Logged in as UID:", user.uid, "Anonymous:", user.isAnonymous);
          
          // 如果 GameManager 實例已啟動，觸發 UI 更新
          if (window.gameEngine) {
            window.gameEngine.updateAuthUI();
          }

          // 不論匿名還是登入，當本地為空時皆嘗試自動從雲端回復
          StorageManager.autoRestoreFromCloudIfEmpty(user.uid);
        } else {
          console.log("Auth State Changed: No active user. Signing in anonymously...");
          auth.signInAnonymously().catch(err => {
            console.error("Firebase Anonymous Auth failed:", err);
          });
        }
      });
    } else {
      console.warn("Firebase SDK not found. Cloud Sync and Multiplayer will run in Mock/Disabled state.");
    }
  } catch (e) {
    console.error("Failed to initialize Firebase:", e);
  }
}

// Run Firebase initialization
initFirebase();

// Helper to wrap any promise with a timeout (default 4 seconds) to prevent infinite hanging on bad connections
function pvpTimeout(promise, ms = 4000, errorMsg = "連線超時，請檢查網路連線！") {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(errorMsg));
    }, ms);
    promise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

// ==========================================================================
// 4. POKEMON SVG ASSET COMPILERS
// ==========================================================================

function getPokedexId(name) {
  const specialMap = {
    "皮丘": 172,
    "皮卡丘": 25,
    "雷丘": 26,
    "雷帝形態": 26,
    "小火龍": 4,
    "火恐龍": 5,
    "噴火龍": 6,
    "超級噴火龍": 6,
    "傑尼龜": 7,
    "卡咪龜": 8,
    "水箭龜": 9,
    "超級水箭龜": 9,
    "妙蛙種子": 1,
    "妙蛙草": 2,
    "妙蛙花": 3,
    "超級妙蛙花": 3,
    "伊布": 133,
    "雷伊布": 135,
    "仙伊布": 700,
    "伊布精靈": 133,
    "胖丁": 39,
    "胖可丁": 40,
    "圓仙": 39,
    "幻圓仙": 40
  };
  if (specialMap[name]) return specialMap[name];
  const idx = Gen1Names.indexOf(name);
  if (idx !== -1) return idx + 1;
  return 25; // fallback to Pikachu
}

class PokemonAssets {
  // Get SVG/Img HTML String based on species name and evolution level (LV)
  static getSVG(name, lv = 1) {
    const id = getPokedexId(name);
    return `
      <img src="https://rawcdn.githack.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png" 
           class="anim-idle-float" 
           style="width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 4px 8px rgba(255, 255, 255, 0.15));" 
           alt="${name}"
           onerror="this.onerror=null; this.src='https://cdn.statically.io/gh/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png';">
    `;
  }
}

class CloudStorageManager {
  static async uploadProfile(profileName) {
    if (!firebaseEnabled || !db) {
      alert("❌ 雲端服務未啟用或連線失敗，無法上傳存檔！\n若您正在離線遊玩，請確認網路連線。");
      return { success: false };
    }

    try {
      const saveDataStr = localStorage.getItem(`poke_multi_save_${profileName}`);
      if (!saveDataStr) {
        alert(`❌ 找不到訓練家「${profileName}」的本地存檔！`);
        return { success: false };
      }

      // Generate a unique 6-character sync code
      const syncCode = this.generateSyncCode();

      await pvpTimeout(
        db.collection('saves').doc(syncCode).set({
          profileName: profileName,
          saveDataStr: saveDataStr,
          uploadedAt: firebase.firestore.FieldValue.serverTimestamp()
        }),
        4000,
        "雲端備份上傳超時！請檢查網路連線是否通暢。"
      );

      return { success: true, syncCode: syncCode };
    } catch (e) {
      console.error("Cloud upload failed:", e);
      alert("❌ 備份上傳失敗！錯誤：" + e.message);
      return { success: false };
    }
  }

  static async downloadProfile(syncCode) {
    if (!firebaseEnabled || !db) {
      alert("❌ 雲端服務未啟用或連線失敗，無法下載存檔！");
      return { success: false };
    }

    const cleanCode = syncCode.trim().toUpperCase();
    if (cleanCode.length !== 6) {
      alert("❌ 同步金鑰必須為 6 位字元！");
      return { success: false };
    }

    try {
      const doc = await pvpTimeout(
        db.collection('saves').doc(cleanCode).get(),
        4000,
        "下載雲端存檔超時！請檢查網路連線或確認金鑰正確。"
      );

      if (!doc.exists) {
        alert("❌ 找不到此金鑰對應的雲端存檔！請確認金鑰是否輸入正確。");
        return { success: false };
      }

      const cloudData = doc.data();
      const originalName = cloudData.profileName;
      const saveDataStr = cloudData.saveDataStr;

      // Check JSON validity
      const parsed = JSON.parse(saveDataStr);
      if (!parsed.starterLevels) {
        throw new Error("無效的存檔內容");
      }

      // Resolve naming conflict
      let targetName = originalName;
      const localProfiles = StorageManager.getProfilesList();
      if (localProfiles.includes(originalName)) {
        targetName = `${originalName}(雲端)`;
        let suffix = 1;
        while (localProfiles.includes(targetName)) {
          targetName = `${originalName}(雲端${suffix})`;
          suffix++;
        }
      }

      // Save it locally
      localProfiles.push(targetName);
      localStorage.setItem('poke_multi_profiles', JSON.stringify(localProfiles));
      localStorage.setItem(`poke_multi_save_${targetName}`, saveDataStr);
      
      // Set current active profile to the new downloaded profile
      StorageManager.setCurrentProfile(targetName);

      return { success: true, name: targetName };
    } catch (e) {
      console.error("Cloud download failed:", e);
      alert("❌ 下載存檔失敗！錯誤：" + e.message);
      return { success: false };
    }
  }

  static generateSyncCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No confusing chars
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }
}



class GameManager {
  constructor() {
    this.saveData = StorageManager.getSave();
    
    // Combat states
    this.selectedStarterKey = 'pika'; // 'pika', 'char', 'squir', 'bulb'
    this.selectedStarterName = '皮卡丘';
    
    this.playerHp = 3;
    this.maxPlayerHp = 3;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    
    // Answering timers
    this.speedTimer = null;
    this.speedTimeLeft = 4.0;
    this.maxSpeedTime = 4.0;
    this.questionStartTime = 0;
    
    // Wild Enemy details
    this.wildIndex = 0;
    this.wildPokemon = null;
    this.enemyHp = 100;
    this.maxEnemyHp = 100;
    this.perfectRunTracker = true; // True if full HP kept during capture

    // Question variables
    this.num1 = 0;
    this.num2 = 0;
    this.correctAnswer = 0;
    this.options = [];
    this.answeredThisQuestion = false;

    // Training camp mode
    this.trainingCampMode = false;

    // PVP states
    this.pvpMode = false;
    this.pvpRoomCode = null;
    this.pvpPlayerId = null; // 'p1' or 'p2'
    this.pvpUnsubscribe = null;
    this.pvpIsReady = false;
    this.pvpHost = false;
    this.pvpPrevMyHp = null;
    this.pvpPrevOppHp = null;

    this.registerDomEvents();
    this.drawStarterCards();
    this.drawAchievementsPanel();
  }

  // Starter name translations
  getStarterDetails(key) {
    const details = {
      pika: { name: '皮卡丘', type: 'electric' },
      char: { name: '小火龍', type: 'fire' },
      squir: { name: '傑尼龜', type: 'water' },
      bulb: { name: '妙蛙種子', type: 'grass' },
      eevee: { name: '伊布', type: 'normal' },
      jiggly: { name: '胖丁', type: 'normal' }
    };
    return details[key] || details.pika;
  }

  updateDifficultySelectionUI() {
    this.saveData = StorageManager.getSave();
    const diff = this.saveData.difficulty || 'medium';
    
    // Highlight active button
    ['easy', 'medium', 'hard', 'master'].forEach(d => {
      const btn = document.getElementById(`diff-btn-${d}`);
      if (btn) {
        if (d === diff) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      }
    });

    // Update difficulty badge description
    const badge = document.getElementById('difficulty-desc-badge');
    if (badge) {
      if (diff === 'easy') {
        badge.innerText = '🟢 簡單 (6.0s / 0.75x)';
        badge.style.background = 'hsla(142, 76%, 45%, 0.15)';
        badge.style.border = '1px solid var(--type-grass)';
        badge.style.color = 'var(--type-grass)';
        badge.style.boxShadow = '0 0 8px rgba(0, 255, 0, 0.2)';
      } else if (diff === 'medium') {
        badge.innerText = '🟡 中等 (4.0s / 1.0x)';
        badge.style.background = 'hsla(48, 100%, 50%, 0.15)';
        badge.style.border = '1px solid var(--type-electric)';
        badge.style.color = 'var(--type-electric)';
        badge.style.boxShadow = '0 0 8px rgba(255, 200, 0, 0.2)';
      } else if (diff === 'hard') {
        badge.innerText = '🔴 困難 (2.5s / 1.5x)';
        badge.style.background = 'hsla(355, 85%, 50%, 0.15)';
        badge.style.border = '1px solid var(--poke-red)';
        badge.style.color = 'var(--poke-red)';
        badge.style.boxShadow = '0 0 8px rgba(255, 0, 0, 0.2)';
      } else if (diff === 'master') {
        badge.innerText = '😈 大師 (1.5s / 2.5x / 扣雙倍血)';
        badge.style.background = 'rgba(147, 51, 234, 0.15)';
        badge.style.border = '1px solid #c084fc';
        badge.style.color = '#c084fc';
        badge.style.boxShadow = '0 0 8px rgba(192, 132, 252, 0.3)';
      }
    }
  }

  updateRangeSelectionUI() {
    this.saveData = StorageManager.getSave();
    const rangeType = this.saveData.questionRangeType || 'standard';
    const customMults = this.saveData.customMultipliers || [2, 3, 4, 5, 6, 7, 8, 9];

    const select = document.getElementById('question-range-select');
    if (select) {
      select.value = rangeType;
    }

    const panel = document.getElementById('custom-range-panel');
    if (panel) {
      panel.style.display = (rangeType === 'custom') ? 'flex' : 'none';
    }

    const checkboxes = document.querySelectorAll('.custom-mult-chk');
    checkboxes.forEach(chk => {
      const val = parseInt(chk.value);
      chk.checked = customMults.includes(val);

      const lbl = chk.closest('.custom-chk-lbl');
      if (lbl) {
        if (chk.checked) {
          lbl.style.borderColor = 'var(--type-electric)';
          lbl.style.color = 'white';
          lbl.style.background = 'rgba(255, 200, 0, 0.15)';
          lbl.style.boxShadow = '0 0 10px rgba(255, 200, 0, 0.25)';
        } else {
          lbl.style.borderColor = 'var(--panel-border)';
          lbl.style.color = 'var(--text-muted)';
          lbl.style.background = 'rgba(0,0,0,0.3)';
          lbl.style.boxShadow = 'none';
        }
      }
    });
  }

  // Draw starter select grid
  // Draw starter select sidebar list and details pane
  drawStarterCards() {
    this.updateDifficultySelectionUI();
    this.updateRangeSelectionUI();

    const profileLbl = document.getElementById('current-profile-name-lbl');
    if (profileLbl) {
      profileLbl.innerText = StorageManager.getCurrentProfile();
    }

    this.saveData = StorageManager.getSave();
    // Ensure all 6 starters are initialized in saveData to prevent undefined values on new launches
    if (!this.saveData.starterLevels) this.saveData.starterLevels = {};
    if (!this.saveData.starterExps) this.saveData.starterExps = {};
    ['pika', 'char', 'squir', 'bulb', 'eevee', 'jiggly'].forEach(k => {
      if (this.saveData.starterLevels[k] === undefined) this.saveData.starterLevels[k] = 1;
      if (this.saveData.starterExps[k] === undefined) this.saveData.starterExps[k] = 0;
    });

    if (!this.selectedStarterKey) {
      this.selectedStarterKey = 'pika';
    }

    const container = document.getElementById('starter-compact-list');
    if (container) {
      container.innerHTML = ''; // Clear previous items

      const starters = ['pika', 'char', 'squir', 'bulb', 'eevee', 'jiggly'];
      starters.forEach(key => {
        const details = this.getStarterDetails(key);
        const lv = this.saveData.starterLevels[key];
        const name = LevelSystem.getName(key, lv);
        const rank = LevelSystem.rankFromLevel(lv);
        const rankClass = `lv-rank-${rank}`;
        const isMax = lv >= LevelSystem.MAX_LEVEL;

        const activeClass = this.selectedStarterKey === key ? 'active' : '';
        const item = document.createElement('div');
        item.className = `starter-list-item ${activeClass} ${details.type}`;
        item.id = `select-${key}-btn`;
        item.innerHTML = `
          <div class="item-left-group">
            <div class="item-avatar">${PokemonAssets.getSVG(name, rank)}</div>
            <div class="item-meta">
              <span class="item-name">${name}</span>
              <span class="item-type-tag ${details.type}">${this.getTypeNameZh(details.type)}</span>
            </div>
          </div>
          <span class="item-level ${rankClass}">${isMax ? '✨MAX' : `LV.${lv}`}</span>
        `;

        item.addEventListener('click', () => {
          sound.playClick();
          this.selectedStarterKey = key;
          this.drawStarterCards();
        });

        container.appendChild(item);
      });
    }

    // Update active details panel
    this.updateActiveStarterDetail();
  }

  getTypeNameZh(type) {
    const types = {
      electric: '電氣系',
      fire: '火炎系',
      water: '水系',
      grass: '草系',
      normal: '一般系'
    };
    return types[type] || '一般系';
  }

  updateActiveStarterDetail() {
    const key = this.selectedStarterKey;
    const details = this.getStarterDetails(key);
    this.saveData = StorageManager.getSave();
    const lv   = this.saveData.starterLevels[key] || 1;
    const totalExp = this.saveData.starterExps[key] || 0;
    const name = LevelSystem.getName(key, lv);
    const rank = LevelSystem.rankFromLevel(lv);
    const rankClass = `lv-rank-${rank}`;
    const isMax = lv >= LevelSystem.MAX_LEVEL;

    // EXP bar towards next level
    const expBase     = LevelSystem.expForLevel(lv);
    const expNext     = isMax ? LevelSystem.expForLevel(LevelSystem.MAX_LEVEL) : LevelSystem.expForLevel(lv + 1);
    const expProgress = totalExp - expBase;
    const expNeeded   = expNext  - expBase;
    const expPct      = isMax ? 100 : Math.min(100, Math.round((expProgress / expNeeded) * 100));
    const dynHp = LevelSystem.maxHp(lv);

    const svgHtml = PokemonAssets.getSVG(name, rank);
    const svgClass = rank === 4 ? 'detail-pokemon-model rank-4-glow' : 'detail-pokemon-model';
    // Ability role details mappings
    const abilities = {
      pika: {
        role: '電能高壓打擊',
        move: '十萬伏特 ⚡',
        speed: '極限高壓 (1.0x)',
        desc: '特性：十萬伏特！答對題目時會釋放強烈電光打擊對手，連擊時釋放電流粒子。'
      },
      char: {
        role: '熾熱極限爆發',
        move: '噴射火焰 🔥',
        speed: '怒火爆發 (1.05x)',
        desc: '特性：噴射火焰！答對題目時會噴吐熾熱火柱，隨連擊段數提升火焰溫度與特效。'
      },
      squir: {
        role: '堅韌防禦水幕',
        move: '水槍 💧',
        speed: '穩健心算 (0.95x)',
        desc: '特性：水槍！答對題目時噴射強烈水炮，並提供水幕泡泡防護罩。'
      },
      bulb: {
        role: '敏捷綠葉連打',
        move: '飛葉快刀 🍃',
        speed: '疾風落葉 (1.02x)',
        desc: '特性：飛葉快刀！答對題目時投擲無數銳利綠葉，進行高頻率打擊。'
      },
      eevee: {
        role: '全面無限潛力',
        move: '撞擊 💥',
        speed: '全面成長 (1.0x)',
        desc: '特性：強力撞擊！全面成長型，答對時進行強力物理衝撞，潛力無限。'
      },
      jiggly: {
        role: '穩固高血防禦',
        move: '拍打 ✋',
        speed: '悠閒護盾 (0.9x)',
        desc: '特性：連環拍打！高生命值與氣球防禦，答對題目時進行連續高速巴掌拍打。'
      }
    };

    const ability = abilities[key] || abilities.pika;

    const pane = document.getElementById('starter-detail-pane');
    if (pane) {
      pane.innerHTML = `
        <div class="${svgClass}">
          ${svgHtml}
        </div>
        
        <div class="detail-header-row">
          <div class="detail-name-lv">
            <span class="detail-name">${name}</span>
            <span class="detail-level ${rankClass}">${isMax ? '✨ MAX' : `LV.${lv}`}</span>
          </div>
          <span class="detail-type-badge type-${details.type}">${this.getTypeNameZh(details.type)}</span>
        </div>

        <div class="detail-bar-container">
          <div class="bar-label-row">
            <span>EXP 進度 ${isMax ? '(已滿等)' : `▶ 升到 LV.${lv + 1}`}</span>
            <span>${isMax ? 'MAX' : `${expProgress} / ${expNeeded} EXP`}</span>
          </div>
          <div class="bar-bg">
            <div class="bar-fill exp ${rankClass}-bar" style="width: ${expPct}%;"></div>
          </div>
        </div>

        <div class="detail-stats-grid">
          <div class="stat-box">
            <span class="stat-lbl">屬性定位</span>
            <strong class="stat-val text-cyan">${ability.role}</strong>
          </div>
          <div class="stat-box">
            <span class="stat-lbl">解鎖絕招</span>
            <strong class="stat-val text-yellow">${ability.move}</strong>
          </div>
          <div class="stat-box">
            <span class="stat-lbl">出戰速度</span>
            <strong class="stat-val text-green">${ability.speed}</strong>
          </div>
          <div class="stat-box">
            <span class="stat-lbl text-red">MAX HP</span>
            <strong class="stat-val text-red">❤ ${dynHp} 格 (LV.${lv})</strong>
          </div>
        </div>

        <div class="detail-ability-section">
          <h4 class="ability-title">🌟 特殊戰鬥能力</h4>
          <p class="ability-desc">${ability.desc}</p>
        </div>

        <button class="btn-poke primary main-battle-btn" id="start-battle-with-active-btn">
          ⚔️ 帶上牠出戰！
        </button>
      `;

      const battleBtn = document.getElementById('start-battle-with-active-btn');
      if (battleBtn) {
        battleBtn.onclick = () => {
          sound.playClick();
          this.selectStarterAndFight(key);
        };
      }
    }
  }

  // UI setups
  selectStarterAndFight(key) {
    this.selectedStarterKey = key;
    this.saveData = StorageManager.getSave();

    // Dynamic HP based on companion level
    const starterLv = this.saveData.starterLevels[key] || 1;
    const dynHp = LevelSystem.maxHp(starterLv);
    this.playerHp   = dynHp;
    this.maxPlayerHp = dynHp;
    this.combo = 0;
    this.maxCombo = 0;
    this.score = 0;
    this.perfectRunTracker = true;

    // Start BGM battle chiptunes loop!
    sound.startBGM();

    this.spawnWildPokemon();
    this.switchView('game-view');
  }

  // Wild Monster Generator
  spawnWildPokemon() {
    this.saveData = StorageManager.getSave();
    
    // Random select from wild database
    const rand = Math.random();
    if (rand < 0.08) {
      // Pick a random legendary! (8% chance)
      const legendaries = WildDatabase.filter(w => w.legendary);
      this.wildPokemon = legendaries[Math.floor(Math.random() * legendaries.length)];
    } else {
      // General random select (excluding legendaries)
      const normals = WildDatabase.filter(w => !w.legendary);
      this.wildPokemon = normals[Math.floor(Math.random() * normals.length)];
    }

    this.enemyHp = this.wildPokemon.hp;
    this.maxEnemyHp = this.wildPokemon.hp;
    
    // Dynamic countdown time based on difficulty and wild pokemon
    const diff = this.saveData.difficulty || 'medium';
    let diffMultiplier = 1.0;
    let minTime = 1.2;
    if (diff === 'easy') {
      diffMultiplier = 1.5;
      minTime = 2.0;
    } else if (diff === 'hard') {
      diffMultiplier = 0.65;
      minTime = 1.2;
    } else if (diff === 'master') {
      diffMultiplier = 0.4;
      minTime = 0.8;
    }

    const baseLimit = this.wildPokemon.timeLimit;
    this.maxSpeedTime = Math.max(minTime, baseLimit * diffMultiplier);
    this.maxSpeedTime = parseFloat(this.maxSpeedTime.toFixed(1)); // clean decimal
    this.speedTimeLeft = this.maxSpeedTime;

    // Update combat difficulty HUD
    const hudVal = document.getElementById('arena-difficulty-val');
    if (hudVal) {
      if (diff === 'easy') {
        hudVal.innerHTML = '🟢 簡單難度';
        hudVal.style.color = 'var(--type-grass)';
        hudVal.style.textShadow = '0 0 8px rgba(0,255,0,0.3)';
      } else if (diff === 'medium') {
        hudVal.innerHTML = '🟡 中等難度';
        hudVal.style.color = 'var(--type-electric)';
        hudVal.style.textShadow = '0 0 8px var(--type-electric-glow)';
      } else if (diff === 'hard') {
        hudVal.innerHTML = '🔴 困難難度';
        hudVal.style.color = 'var(--poke-red)';
        hudVal.style.textShadow = '0 0 8px var(--poke-red-glow)';
      } else if (diff === 'master') {
        hudVal.innerHTML = '😈 大師難度';
        hudVal.style.color = '#c084fc';
        hudVal.style.textShadow = '0 0 12px rgba(192,132,252,0.6)';
      }
    }

    // Injects SVGs & Names using LevelSystem 4-stage names
    const starterLv      = this.saveData.starterLevels[this.selectedStarterKey];
    const starterDetails = this.getStarterDetails(this.selectedStarterKey);
    const evolvedName    = LevelSystem.getName(this.selectedStarterKey, starterLv);
    const starterRank    = LevelSystem.rankFromLevel(starterLv);
    const rankClass      = `lv-rank-${starterRank}`;

    const starterTypeMap = {
      pika: ["電"],
      char: ["火"],
      squir: ["水"],
      bulb: ["草"],
      eevee: ["一般"],
      jiggly: ["一般"]
    };
    const playerTypes = starterTypeMap[this.selectedStarterKey] || ["一般"];
    const playerTypesHtml = playerTypes.map(t => getTypeBadgeHTML(t)).join("");

    document.getElementById('player-name-label').innerHTML = `${evolvedName} <span style="margin-left: 4px;">${playerTypesHtml}</span>`;
    document.getElementById('player-lv-label').className = `lv-label ${rankClass}`;
    document.getElementById('player-lv-label').innerText = `LV.${starterLv}`;
    document.getElementById('player-avatar-container').innerHTML = PokemonAssets.getSVG(evolvedName, starterRank);
    
    const enemyTypes = PokemonTypesMap[this.wildPokemon.name] || ["一般"];
    const enemyTypesHtml = enemyTypes.map(t => getTypeBadgeHTML(t)).join("");
    const tierName = this.wildPokemon.tier === 'Novice' ? '新手' : (this.wildPokemon.tier === 'Trainer' ? '訓練家' : '大師');
    document.getElementById('enemy-name-label').innerHTML = `野生${this.wildPokemon.name} <span class="tier-badge-inline tier-${this.wildPokemon.tier.toLowerCase()}">${tierName}</span><span style="margin-left: 6px;">${enemyTypesHtml}</span>`;
    document.getElementById('enemy-avatar-container').innerHTML = PokemonAssets.getSVG(this.wildPokemon.name);
    
    // Reset Poke Ball wobble container
    document.getElementById('pokeball-capture-shaker').style.display = 'none';
    document.getElementById('enemy-avatar-container').style.opacity = '1';

    this.updateHpBars();
    this.generateAnsweringFormula();
    this.startSpeedTicker();
  }

  // Dynamic EXP & HP updates
  updateHpBars() {
    const playerHpFill = document.getElementById('player-hp-fill');
    const playerHpText = document.getElementById('player-hp-text');
    const enemyHpFill = document.getElementById('enemy-hp-fill');
    const enemyHpText = document.getElementById('enemy-hp-text');
    const playerExpFill = document.getElementById('player-exp-fill');
    const playerExpText = document.getElementById('player-exp-text');

    // Player HP
    if (playerHpFill) {
      const pct = (this.playerHp / this.maxPlayerHp) * 100;
      playerHpFill.style.width = `${pct}%`;
      playerHpText.innerText = `${this.playerHp} / ${this.maxPlayerHp}`;
    }

    // Enemy HP
    if (enemyHpFill) {
      const pct = (this.enemyHp / this.maxEnemyHp) * 100;
      enemyHpFill.style.width = `${pct}%`;
      enemyHpText.innerText = `${this.enemyHp} / ${this.maxEnemyHp} HP`;
    }

    // EXP bar: show progress from current level → next
    if (playerExpFill) {
      const lv         = this.saveData.starterLevels[this.selectedStarterKey] || 1;
      const totalExp   = this.saveData.starterExps[this.selectedStarterKey] || 0;
      const isMax      = lv >= LevelSystem.MAX_LEVEL;
      const expBase    = LevelSystem.expForLevel(lv);
      const expNext    = isMax ? expBase : LevelSystem.expForLevel(lv + 1);
      const progress   = isMax ? 1 : (totalExp - expBase) / (expNext - expBase);
      const pct        = Math.min(100, Math.max(0, progress * 100));
      playerExpFill.style.width = `${pct}%`;
      const rankClass = `lv-rank-${LevelSystem.rankFromLevel(lv)}`;
      playerExpFill.className = `bar-fill exp-bar ${rankClass}-bar`;
      if (playerExpText) playerExpText.innerText = isMax ? `LV.MAX` : `LV.${lv} → LV.${lv + 1} (${Math.round(pct)}%)`;
    }

    // Capture progress hud
    document.getElementById('hud-capture-count').innerText = `收服: ${this.saveData.capturedList.length} / ${WildDatabase.length}`;
    document.getElementById('hud-highscore-val').innerText = this.saveData.highScore.toLocaleString();
  }

  // Answer countdown ticker
  startSpeedTicker() {
    this.stopSpeedTicker();
    
    const intervalMs = 50;
    this.speedTimer = setInterval(() => {
      this.speedTimeLeft -= intervalMs / 1000;
      if (this.speedTimeLeft <= 0) {
        this.speedTimeLeft = 0;
        this.handleTimeOutPenalty();
      }

      // Render Time bar shrink
      const fill = document.getElementById('speed-time-fill');
      const text = document.getElementById('speed-time-lbl');
      if (fill) {
        const pct = (this.speedTimeLeft / this.maxSpeedTime) * 100;
        fill.style.width = `${pct}%`;
      }
      if (text) {
        text.innerText = `${Math.max(0, this.speedTimeLeft).toFixed(1)}s`;
      }
    }, intervalMs);
  }

  stopSpeedTicker() {
    if (this.speedTimer) {
      clearInterval(this.speedTimer);
      this.speedTimer = null;
    }
  }

  // Floating Damage indicators (+EXP, -1 HP)
  spawnFloater(text, isPlayer, colorClass = '') {
    const parent = isPlayer ? document.getElementById('player-fighter-panel') : document.getElementById('enemy-fighter-panel');
    if (!parent) return;

    const span = document.createElement('span');
    span.innerText = text;
    span.className = `floating-text-dmg ${colorClass}`;
    span.style.left = '40%';
    span.style.top = '30%';

    parent.appendChild(span);
    setTimeout(() => span.remove(), 800);
  }

  // Answering timed out penalty
  handleTimeOutPenalty() {
    this.stopSpeedTicker();
    this.combo = 0;
    this.perfectRunTracker = false;
    document.getElementById('combo-floater-lbl').style.display = 'none';

    if (this.pvpMode) {
      sound.playWrong();
      
      const pvpDmg = 2;
      const roomRef = db.collection('rooms').doc(this.pvpRoomCode);

      db.runTransaction(async (transaction) => {
        const sfDoc = await transaction.get(roomRef);
        if (!sfDoc.exists) return;
        const currentMyHp = sfDoc.data()[this.pvpPlayerId].hp;
        const newMyHp = Math.max(0, currentMyHp - pvpDmg);
        
        transaction.update(roomRef, {
          [`${this.pvpPlayerId}.hp`]: newMyHp,
          [`${this.pvpPlayerId}.combo`]: 0
        });
      }).then(() => {
        if (this.playerHp > 0) {
          // Refill timer for same question so they can try again
          this.speedTimeLeft = this.maxSpeedTime;
          this.questionStartTime = Date.now();
          this.startSpeedTicker();
        }
      }).catch(err => console.warn("PVP timeout sync failed:", err));
      return;
    }

    // Record question stats for timeout error
    this.saveData = StorageManager.getSave();
    const key = `${this.num1}_${this.num2}`;
    if (!this.saveData.questionStats[key]) {
      this.saveData.questionStats[key] = { correct: 0, incorrect: 0, appeared: 0 };
    }
    this.saveData.questionStats[key].incorrect++;
    this.saveData.questionStats[key].appeared++;
    StorageManager.save(this.saveData);

    // Player takes elemental damage based on difficulty
    const diff = this.saveData.difficulty || 'medium';
    const dmg = diff === 'master' ? 2 : 1;
    this.playerHp -= dmg;
    this.spawnFloater(`-${dmg} HP`, true, 'glow-danger');
    sound.playEnemyAttack();

    // Arena animations
    const enemyPanel = document.getElementById('enemy-avatar-container');
    enemyPanel.classList.add('anim-attack-left');
    setTimeout(() => enemyPanel.classList.remove('anim-attack-left'), 500);

    const playerPanel = document.getElementById('player-avatar-container');
    playerPanel.classList.add('anim-hit');
    setTimeout(() => playerPanel.classList.remove('anim-hit'), 400);

    this.updateHpBars();

    if (this.playerHp <= 0) {
      setTimeout(() => this.endCaptureSession(false), 600);
    } else {
      // Continue SAME question! Refill timer so player can re-answer.
      this.speedTimeLeft = this.maxSpeedTime;
      this.questionStartTime = Date.now(); // Reset question start time for a fresh attempt
      this.startSpeedTicker();
    }
  }

  // Generate equations
  generateAnsweringFormula() {
    this.answeredThisQuestion = false;
    this.questionStartTime = Date.now();

    // Reset button layouts
    for (let i = 0; i < 4; i++) {
      const btn = document.getElementById(`poke-ans-btn-0`);
      document.getElementById(`poke-ans-btn-${i}`).className = 'btn-answer';
    }

    // Training camp mode: lock to top weakness questions only
    if (this.trainingCampMode) {
      const weaknesses = this.getTopWeaknesses();
      if (weaknesses.length > 0) {
        const pick = weaknesses[Math.floor(Math.random() * weaknesses.length)];
        this.num1 = pick.n1;
        this.num2 = pick.n2;
        this.correctAnswer = this.num1 * this.num2;
        const optSet = new Set([this.correctAnswer]);
        while (optSet.size < 4) {
          const v = Math.max(1, this.correctAnswer + (Math.floor(Math.random()*8)+1) * (Math.random()>0.5?1:-1));
          if (v !== this.correctAnswer && v <= 400) optSet.add(v);
        }
        this.options = [...optSet].sort(() => Math.random() - 0.5);
        document.getElementById('q-val-1').innerText = this.num1;
        document.getElementById('q-val-2').innerText = this.num2;
        document.getElementById('q-val-ans').innerText = '?';
        for (let i = 0; i < 4; i++) {
          document.getElementById(`poke-ans-btn-${i}`).innerText = this.options[i];
        }
        this.startSpeedTicker();
        return;
      }
    }

    // Dynamic Spaced Repetition adaptive出題加權演算法
    const pool = [];
    let totalWeight = 0;
    const statsDb = this.saveData.questionStats || {};

    const getQuestionWeight = (stats) => {
      const correct = stats ? (stats.correct || 0) : 0;
      const incorrect = stats ? (stats.incorrect || 0) : 0;
      const appeared = stats ? (stats.appeared || 0) : 0;
      let w = 100;
      if (appeared === 0) w += 200; // Bonus for unseen
      w += incorrect * 150; // Boost for errors
      w = Math.max(20, w - correct * 30); // Mastered decay
      return w;
    };

    // Resolve active multipliers list
    let multipliers = [2, 3, 4, 5, 6, 7, 8, 9];
    const rangeType = this.saveData.questionRangeType || 'standard';
    
    if (rangeType === 'basic') {
      multipliers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    } else if (rangeType === 'extended') {
      multipliers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    } else if (rangeType === 'mega') {
      multipliers = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
    } else if (rangeType === 'custom') {
      multipliers = this.saveData.customMultipliers || [2, 3, 4, 5, 6, 7, 8, 9];
      if (multipliers.length < 2) {
        multipliers = [2, 3, 4, 5, 6, 7, 8, 9];
      }
    }

    for (let i = 0; i < multipliers.length; i++) {
      for (let j = 0; j < multipliers.length; j++) {
        const n1 = multipliers[i];
        const n2 = multipliers[j];
        const key = `${n1}_${n2}`;
        const stats = statsDb[key] || { correct: 0, incorrect: 0, appeared: 0 };
        const w = getQuestionWeight(stats);
        pool.push({ n1, n2, weight: w });
        totalWeight += w;
      }
    }

    let rand = Math.random() * totalWeight;
    let chosen = pool[0];
    for (let i = 0; i < pool.length; i++) {
      rand -= pool[i].weight;
      if (rand <= 0) {
        chosen = pool[i];
        break;
      }
    }

    this.num1 = chosen.n1;
    this.num2 = chosen.n2;
    this.correctAnswer = this.num1 * this.num2;

    const optionsSet = new Set();
    optionsSet.add(this.correctAnswer);

    while (optionsSet.size < 4) {
      const distractionTypes = [
        () => this.num1 * (this.num2 + (Math.random() > 0.5 ? 1 : -1)),
        () => (this.num1 + (Math.random() > 0.5 ? 1 : -1)) * this.num2,
        () => this.correctAnswer + (Math.floor(Math.random() * 8) + 1) * (Math.random() > 0.5 ? 1 : -1),
        () => {
          // A random product from other possibilities in the selected multipliers table
          const otherN1 = multipliers[Math.floor(Math.random() * multipliers.length)];
          const otherN2 = multipliers[Math.floor(Math.random() * multipliers.length)];
          return otherN1 * otherN2;
        }
      ];

      const val = Math.max(1, distractionTypes[Math.floor(Math.random() * distractionTypes.length)]());
      if (val !== this.correctAnswer && val <= 400) {
        optionsSet.add(val);
      }
    }

    this.options = Array.from(optionsSet).sort((a, b) => a - b);

    // Update HTML Formula
    document.getElementById('q-val-1').innerText = this.num1;
    document.getElementById('q-val-2').innerText = this.num2;
    document.getElementById('q-val-ans').innerText = '?';

    for (let i = 0; i < 4; i++) {
      document.getElementById(`poke-ans-btn-${i}`).innerText = this.options[i];
    }
  }

  // Answer click triggers
  submitAnswer(selectedAns, btnElement) {
    if (this.answeredThisQuestion) return;
    
    // Prevent double clicking already guessed wrong options
    if (btnElement.classList.contains('incorrect') || btnElement.classList.contains('correct')) return;

    const correct = selectedAns === this.correctAnswer;
    const elapsedSecs = (Date.now() - this.questionStartTime) / 1000;

    if (this.pvpMode) {
      if (correct) {
        this.answeredThisQuestion = true;
        this.stopSpeedTicker();
        this.combo++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;

        btnElement.classList.add('correct');
        sound.playCaptureSuccess();
        
        // Spawn particles
        if (typeof particles !== 'undefined' && particles.spawnBurst) {
          particles.spawnBurst(btnElement.getBoundingClientRect().left + 40, btnElement.getBoundingClientRect().top + 10, 'electric');
        }

        // Animate attack strike
        const playerPanel = document.getElementById('player-avatar-container');
        playerPanel.classList.add('anim-attack-right');
        setTimeout(() => playerPanel.classList.remove('anim-attack-right'), 500);

        // PVP Damage Calculation
        const sk = this.selectedStarterKey;
        const myLevel = this.saveData.starterLevels[sk] || 1;
        const baseDmg = 2 + Math.floor(myLevel / 10);
        const comboBonus = Math.floor(this.combo / 3);
        const totalDmg = baseDmg + comboBonus;

        const opponentId = this.pvpPlayerId === 'p1' ? 'p2' : 'p1';
        const roomRef = db.collection('rooms').doc(this.pvpRoomCode);
        
        db.runTransaction(async (transaction) => {
          const sfDoc = await transaction.get(roomRef);
          if (!sfDoc.exists) return;
          const currentOppHp = sfDoc.data()[opponentId].hp;
          const newOppHp = Math.max(0, currentOppHp - totalDmg);
          
          transaction.update(roomRef, {
            [`${opponentId}.hp`]: newOppHp,
            [`${this.pvpPlayerId}.combo`]: this.combo
          });
        }).catch(err => console.warn("PVP dmg sync failed:", err));

        // Show my combos
        const comboFloater = document.getElementById('combo-floater-lbl');
        document.getElementById('combo-counter-val').innerText = this.combo;
        comboFloater.style.display = 'block';

        // Proceed to next question after 800ms
        setTimeout(() => {
          this.generatePvpQuestion();
        }, 800);
      } else {
        // Wrong answer in PVP -> take damage ourselves!
        this.combo = 0;
        document.getElementById('combo-floater-lbl').style.display = 'none';

        btnElement.classList.add('incorrect');
        sound.playWrong();

        // Shake active card
        const qCard = document.getElementById('pokemon-question-card');
        qCard.classList.add('shake');
        setTimeout(() => qCard.classList.remove('shake'), 400);

        const pvpDmg = 2;
        const roomRef = db.collection('rooms').doc(this.pvpRoomCode);

        db.runTransaction(async (transaction) => {
          const sfDoc = await transaction.get(roomRef);
          if (!sfDoc.exists) return;
          const currentMyHp = sfDoc.data()[this.pvpPlayerId].hp;
          const newMyHp = Math.max(0, currentMyHp - pvpDmg);
          
          transaction.update(roomRef, {
            [`${this.pvpPlayerId}.hp`]: newMyHp,
            [`${this.pvpPlayerId}.combo`]: 0
          });
        }).catch(err => console.warn("PVP self-dmg sync failed:", err));
      }
      return; // Stop offline single player execution
    }

    if (correct) {
      this.answeredThisQuestion = true;
      this.stopSpeedTicker();
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      // Record question stats + answer time
      this.saveData = StorageManager.getSave();
      const key = `${this.num1}_${this.num2}`;
      if (!this.saveData.questionStats[key]) {
        this.saveData.questionStats[key] = { correct: 0, incorrect: 0, appeared: 0, totalTime: 0, totalCorrectWithTime: 0 };
      }
      const qs = this.saveData.questionStats[key];
      qs.correct++;
      qs.appeared++;
      if (qs.totalTime === undefined) qs.totalTime = 0;
      if (qs.totalCorrectWithTime === undefined) qs.totalCorrectWithTime = 0;
      qs.totalTime += elapsedSecs;
      qs.totalCorrectWithTime++;

      // Rolling log of last 15 response times
      if (!this.saveData.recentAnsweringLogs) this.saveData.recentAnsweringLogs = [];
      this.saveData.recentAnsweringLogs.push({ q: `${this.num1}×${this.num2}`, time: parseFloat(elapsedSecs.toFixed(2)) });
      if (this.saveData.recentAnsweringLogs.length > 15) this.saveData.recentAnsweringLogs.shift();

      StorageManager.save(this.saveData);

      // Achievements validation
      if (elapsedSecs <= 1.5) {
        StorageManager.unlockAchievement('speed_master');
      }
      if (this.combo >= 10) {
        StorageManager.unlockAchievement('combo_furious');
      }

      btnElement.classList.add('correct');
      
      // Starter element strike sound & particles
      const starterType = this.getStarterDetails(this.selectedStarterKey).type;
      if (starterType === 'electric') {
        sound.playElectricShock();
        particles.spawnBurst(btnElement.getBoundingClientRect().left + 40, btnElement.getBoundingClientRect().top + 10, 'electric');
      } else if (starterType === 'fire') {
        sound.playFireBlast();
        particles.spawnBurst(btnElement.getBoundingClientRect().left + 40, btnElement.getBoundingClientRect().top + 10, 'fire');
      } else if (starterType === 'water') {
        sound.playWaterGun();
        particles.spawnBurst(btnElement.getBoundingClientRect().left + 40, btnElement.getBoundingClientRect().top + 10, 'water');
      } else if (starterType === 'grass') {
        sound.playRazorLeaf();
        particles.spawnBurst(btnElement.getBoundingClientRect().left + 40, btnElement.getBoundingClientRect().top + 10, 'grass');
      } else if (starterType === 'normal') {
        sound.playNormalTackle();
        particles.spawnBurst(btnElement.getBoundingClientRect().left + 40, btnElement.getBoundingClientRect().top + 10, 'normal');
      }

      // Display correct answer on cards
      document.getElementById('q-val-ans').innerText = this.correctAnswer;

      // Monster damage calculations
      const starterLvNow = this.saveData.starterLevels[this.selectedStarterKey] || 1;
      const baseDamage  = 10;
      const comboBonus  = Math.min(30, Math.floor(this.combo / 2) * 5);
      const lvMult      = LevelSystem.dmgMultiplier(starterLvNow);
      const totalDamage = Math.round((baseDamage + comboBonus) * lvMult);
      
      this.enemyHp -= totalDamage;
      if (this.enemyHp < 0) this.enemyHp = 0;
      this.updateHpBars();

      this.spawnFloater(`-${totalDamage} HP`, false);

      // Arena fight motions
      const playerPanel = document.getElementById('player-avatar-container');
      playerPanel.classList.add('anim-attack-right');
      setTimeout(() => playerPanel.classList.remove('anim-attack-right'), 500);

      const enemyPanel = document.getElementById('enemy-avatar-container');
      enemyPanel.classList.add('anim-hit');
      setTimeout(() => enemyPanel.classList.remove('anim-hit'), 400);

      // Score computations with difficulty multipliers
      const diff = this.saveData.difficulty || 'medium';
      let multiplier = 1.0;
      if (diff === 'easy') multiplier = 0.75;
      else if (diff === 'hard') multiplier = 1.5;
      else if (diff === 'master') multiplier = 2.5;

      const pts = Math.round(100 * (1 + Math.floor(this.combo / 3)) * multiplier);
      this.score += pts;

      // Show combos
      const comboFloater = document.getElementById('combo-floater-lbl');
      document.getElementById('combo-counter-val').innerText = this.combo;
      comboFloater.style.display = 'block';

      if (this.enemyHp <= 0) {
        // Trigger Pokéball throw capture shaker overlay!
        setTimeout(() => this.triggerCaptureCutscene(), 800);
      } else {
        // Progress next question
        setTimeout(() => {
          this.speedTimeLeft = this.maxSpeedTime;
          this.generateAnsweringFormula();
          this.startSpeedTicker();
        }, 1100);
      }

    } else {
      // WRONG ANSWER - Allow player to keep trying!
      this.combo = 0;
      this.perfectRunTracker = false;
      document.getElementById('combo-floater-lbl').style.display = 'none';

      // Record question stats for wrong answers
      this.saveData = StorageManager.getSave();
      const key = `${this.num1}_${this.num2}`;
      if (!this.saveData.questionStats[key]) {
        this.saveData.questionStats[key] = { correct: 0, incorrect: 0, appeared: 0 };
      }
      this.saveData.questionStats[key].incorrect++;
      this.saveData.questionStats[key].appeared++;
      StorageManager.save(this.saveData);

      btnElement.classList.add('incorrect');
      sound.playWrong();

      // Shake active card
      const qCard = document.getElementById('pokemon-question-card');
      qCard.classList.add('shake');
      setTimeout(() => qCard.classList.remove('shake'), 400);

      // Monster counterstrikes based on difficulty (takes 2 HP on Master)
      const diff = this.saveData.difficulty || 'medium';
      const dmg = diff === 'master' ? 2 : 1;
      this.playerHp -= dmg;
      this.spawnFloater(`-${dmg} HP`, true, 'glow-danger');
      sound.playEnemyAttack();

      const enemyPanel = document.getElementById('enemy-avatar-container');
      enemyPanel.classList.add('anim-attack-left');
      setTimeout(() => enemyPanel.classList.remove('anim-attack-left'), 500);

      const playerPanel = document.getElementById('player-avatar-container');
      playerPanel.classList.add('anim-hit');
      setTimeout(() => playerPanel.classList.remove('anim-hit'), 400);

      this.updateHpBars();

      if (this.playerHp <= 0) {
        // Game Over! Lock answers and transition
        this.answeredThisQuestion = true;
        this.stopSpeedTicker();
        setTimeout(() => this.endCaptureSession(false), 800);
      }
    }
  }

  // Interactive Poke Ball shake capture success/fail
  triggerCaptureCutscene() {
    this.stopSpeedTicker();
    sound.playThrowBall();

    const shaker = document.getElementById('pokeball-capture-shaker');
    const wildAvatar = document.getElementById('enemy-avatar-container');
    
    // Hide monster SVG, show shaking Pokéball
    wildAvatar.style.opacity = '0';
    shaker.style.display = 'block';

    // Spawn ball throw splash particles
    const rect = shaker.getBoundingClientRect();
    particles.spawnBurst(rect.left + 50, rect.top + 50, 'capture');

    // Simulate 3 classic Pokéball shake sounds (1 every 600ms)
    setTimeout(() => sound.playBallShake(), 400);
    setTimeout(() => sound.playBallShake(), 1000);
    setTimeout(() => sound.playBallShake(), 1600);

    setTimeout(() => {
      // Capture success!
      shaker.style.display = 'none';
      particles.spawnBurst(rect.left + 50, rect.top + 50, 'electric');
      this.endCaptureSession(true);
    }, 2200);
  }

  // Ending capture battle session
  endCaptureSession(victory) {
    this.stopSpeedTicker();
    
    // Stop BGM loop!
    sound.stopBGM();
    
    this.saveData = StorageManager.getSave();

    const emojiEl = document.getElementById('res-emoji');
    const titleEl = document.getElementById('res-title');
    const msgEl = document.getElementById('res-message');
    const expValEl = document.getElementById('res-exp-val');
    const comboValEl = document.getElementById('res-combo-val');
    const svgHolder = document.getElementById('res-pokemon-svg-holder');

    comboValEl.innerText = `${this.maxCombo} Combo`;
    svgHolder.innerHTML = PokemonAssets.getSVG(this.wildPokemon.name);

    if (victory) {
      sound.playCaptureSuccess();
      particles.spawnBurst(window.innerWidth/2, window.innerHeight/2, 'electric');

      emojiEl.innerText = '🎉';
      titleEl.innerText = `成功收服！`;
      msgEl.innerText = `太完美了！野生 ${this.wildPokemon.name} 被順利裝進精靈球裡！牠已經登錄在你的心算圖鑑 (PokeDex) 中。`;

      // Gain starter EXP via LevelSystem
      const diff       = this.saveData.difficulty || 'medium';
      const logs       = this.saveData.recentAnsweringLogs || [];
      const avgTime    = logs.length > 0 ? logs.reduce((a, l) => a + l.time, 0) / logs.length : 4.0;
      const speedBonus = avgTime < 2.0;
      const gainedExp  = LevelSystem.calcBattleExp(
        this.wildPokemon.expYield, diff, this.maxCombo, speedBonus, this.perfectRunTracker
      );
      expValEl.innerText = `+${gainedExp} EXP`;
      if (speedBonus)   expValEl.innerText += ' ⚡速度加成';
      if (this.perfectRunTracker) expValEl.innerText += ' 🛡完美加成';

      // Log to PokeDex and achievements first (saves directly to localStorage)
      StorageManager.addCaptured(this.wildPokemon.name);
      StorageManager.unlockAchievement('first_capture');

      // Check legendary Capture Mewtwo
      if (this.wildPokemon.legendary) {
        StorageManager.unlockAchievement('legendary_catch');
      }

      // Check perfect defense run
      if (this.perfectRunTracker) {
        StorageManager.unlockAchievement('perfect_defense');
      }

      // High points score achievements
      if (this.score >= 2000) {
        StorageManager.unlockAchievement('high_points');
      }

      // Reload fresh saveData from localStorage
      this.saveData = StorageManager.getSave();

      // --- Apply EXP gain & check level-up ---
      const sk  = this.selectedStarterKey;
      const lvBefore = this.saveData.starterLevels[sk];
      this.saveData.starterExps[sk] = (this.saveData.starterExps[sk] || 0) + gainedExp;
      // Cap at max
      const maxTotalExp = LevelSystem.expForLevel(LevelSystem.MAX_LEVEL);
      if (this.saveData.starterExps[sk] > maxTotalExp) this.saveData.starterExps[sk] = maxTotalExp;

      const lvAfter = LevelSystem.levelFromExp(this.saveData.starterExps[sk]);
      this.saveData.starterLevels[sk] = lvAfter;

      if (this.score > this.saveData.highScore) this.saveData.highScore = this.score;
      StorageManager.save(this.saveData);

      // --- Level-up handling ---
      if (lvAfter > lvBefore) {
        if (LevelSystem.isEvoLevel(lvAfter)) {
          // Evolution ceremony
          setTimeout(() => this.triggerEvolutionProcess(lvBefore, lvAfter), 1000);
          return;
        } else {
          // Lightweight level-up floater (shown on result view)
          this._pendingLevelUp = { from: lvBefore, to: lvAfter };
        }
      }

    } else {
      // Player defeated
      sound.playDefeat();
      emojiEl.innerText = '💤';
      titleEl.innerText = '挑戰失敗！';
      msgEl.innerText = `野生 ${this.wildPokemon.name} 頑強抵抗，我方的寶可夢因精力耗盡而退場了！快重新整隊，再試一試吧！`;
      expValEl.innerText = '0 EXP';
    }

    this.switchView('result-view');
  }

  // ==========================================
  // starters EVOLUTION CEREMONY
  // ==========================================
  triggerEvolutionProcess(lvBefore, lvAfter) {
    this.saveData = StorageManager.getSave();
    const sk = this.selectedStarterKey;

    const oldName = LevelSystem.getName(sk, lvBefore);
    const newName = LevelSystem.getName(sk, lvAfter);
    const oldRank = LevelSystem.rankFromLevel(lvBefore);
    const newRank = LevelSystem.rankFromLevel(lvAfter);
    const isFinal = newRank === 4;

    // Setup Evolution Screen
    const modal           = document.getElementById('evo-ceremony-modal');
    const avatarContainer = document.getElementById('evo-pokemon-avatar-box');
    const textLabel       = document.getElementById('evo-text-label');
    const continueBtn     = document.getElementById('evo-continue-btn');

    avatarContainer.innerHTML = PokemonAssets.getSVG(oldName, oldRank);
    textLabel.innerText = `等等... 我的${oldName}好像有點不對勁！`;
    continueBtn.style.display = 'none';

    modal.classList.add('active');
    sound.playEvolutionTheme();

    // Flashing morph animation
    let flasher = true;
    const flashTimer = setInterval(() => {
      avatarContainer.innerHTML = PokemonAssets.getSVG(flasher ? newName : oldName, flasher ? newRank : oldRank);
      avatarContainer.className = 'evo-pokemon-container evolving-flash';
      flasher = !flasher;
    }, 250);

    setTimeout(() => {
      clearInterval(flashTimer);
      sound.playLevelUp();
      particles.spawnBurst(window.innerWidth / 2, window.innerHeight / 2, 'electric');

      avatarContainer.innerHTML = PokemonAssets.getSVG(newName, newRank);
      // Apply gold glow class for rank-4 form
      avatarContainer.className = `evo-pokemon-container anim-idle-float${isFinal ? ' evo-final-form' : ''}`;

      const suffix = isFinal ? '\n✨ 傳說最終形態！生命值上限大幅強化！' : '\n生命值上限與攻擊力獲得強化！';
      textLabel.innerText = `恭喜！您的 ${oldName} 進化成了【${newName}】！${suffix}`;

      continueBtn.style.display = 'inline-flex';
      StorageManager.unlockAchievement('starter_evolution');
      this.drawStarterCards();
    }, 2800);

    // Use once-only listener to avoid duplicate callbacks accumulating
    const onContinue = () => {
      sound.playClick();
      modal.classList.remove('active');
      continueBtn.removeEventListener('click', onContinue);
      this.switchView('result-view');
    };
    continueBtn.addEventListener('click', onContinue);
  }

  // ==========================================
  // POKEDEX & ACHIEVEMENT VIEW RENDERERS
  // ==========================================
  drawPokedexPanel() {
    this.saveData = StorageManager.getSave();
    const container = document.getElementById('pokedex-grid-container');
    if (!container) return;
    container.innerHTML = '';

    // 1. Calculate type statistics for categories
    const typeStats = {};
    Object.keys(TypeColors).forEach(type => {
      typeStats[type] = { total: 0, captured: 0 };
    });

    WildDatabase.forEach((wild) => {
      const isCaptured = this.saveData.capturedList.includes(wild.name);
      const types = PokemonTypesMap[wild.name] || ["一般"];
      types.forEach(type => {
        if (!typeStats[type]) {
          typeStats[type] = { total: 0, captured: 0 };
        }
        typeStats[type].total++;
        if (isCaptured) {
          typeStats[type].captured++;
        }
      });
    });

    // Render type counts panel
    const countsContainer = document.getElementById('dex-type-counts-container');
    if (countsContainer) {
      countsContainer.innerHTML = '';
      Object.keys(TypeColors).forEach(type => {
        const stat = typeStats[type];
        if (stat.total === 0) return; // skip unused types if any

        const emoji = TypeEmojis[type] || "🔘";
        const cfg = TypeColors[type] || { bg: "hsl(60, 10%, 60%)", text: "#fff" };

        const badge = document.createElement('div');
        badge.style.cssText = `
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 8px;
          background: ${cfg.bg};
          color: ${cfg.text};
          font-size: 0.8rem;
          font-weight: 700;
          box-shadow: 0 0 8px ${cfg.bg}66, inset 0 1px 1px rgba(255,255,255,0.2);
          border: 1px solid rgba(255, 255, 255, 0.1);
          text-shadow: 1px 1px 2px rgba(0,0,0,0.6);
          transition: transform 0.2s ease;
          cursor: default;
        `;
        badge.onmouseenter = () => badge.style.transform = 'scale(1.05)';
        badge.onmouseleave = () => badge.style.transform = 'scale(1.0)';

        badge.innerHTML = `
          <span>${emoji} ${type}系</span>
          <span style="background: rgba(0,0,0,0.3); padding: 1px 6px; border-radius: 4px; font-size: 0.75rem; font-family: var(--font-pixel);">${stat.captured}/${stat.total}</span>
        `;
        countsContainer.appendChild(badge);
      });
    }

    // 2. Render Pokedex cards
    WildDatabase.forEach((wild, idx) => {
      const isCaptured = this.saveData.capturedList.includes(wild.name);
      const card = document.createElement('div');
      card.className = `dex-card ${isCaptured ? 'captured' : ''}`;
      
      const numStr = "N0." + String(idx + 1).padStart(3, '0');
      const svgHtml = isCaptured 
        ? PokemonAssets.getSVG(wild.name)
        : `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="gray" opacity="0.3"/></svg>`; // shadow silhouette
      
      const tierBadge = isCaptured 
        ? `<span class="tier-badge tier-${wild.tier.toLowerCase()}">${wild.tier === 'Novice' ? '新手' : (wild.tier === 'Trainer' ? '訓練家' : '大師')}</span>`
        : '';

      const count = isCaptured && this.saveData.capturedCounts ? (this.saveData.capturedCounts[wild.name] || 1) : 0;

      const types = PokemonTypesMap[wild.name] || ["一般"];
      const typesHtml = isCaptured 
        ? types.map(t => getTypeBadgeHTML(t)).join("")
        : `<span style="display: inline-block; padding: 2px 8px; font-size: 0.68rem; font-weight: 700; border-radius: 4px; background-color: rgba(255,255,255,0.05); color: var(--text-muted); border: 1px solid rgba(255,255,255,0.1); font-family: var(--font-main);">未知屬性</span>`;

      card.innerHTML = `
        <div class="dex-num" style="display:flex; justify-content:space-between; width:100%; align-items:center; gap: 5px;">
          <span>${numStr}</span>
          ${tierBadge}
        </div>
        <div class="dex-avatar">${svgHtml}</div>
        <div class="dex-name" style="margin-bottom: 4px;">${isCaptured ? wild.name : '？？？'}</div>
        <div style="margin-bottom: 8px; display: flex; justify-content: center; flex-wrap: wrap; gap: 4px;">
          ${typesHtml}
        </div>
        <div style="font-size:0.7rem; color:var(--text-muted); text-align:center; line-height: 1.4;">
          ${isCaptured ? `等級別：${wild.legendary ? '傳說級別' : '一般野生'}<br>已收服：${count} 隻<br>限時答題：${wild.timeLimit}s` : '尚未捕捉收服'}
        </div>
      `;
      container.appendChild(card);
    });

    let totalCaptures = 0;
    if (this.saveData.capturedCounts) {
      Object.values(this.saveData.capturedCounts).forEach(c => totalCaptures += c);
    } else {
      totalCaptures = this.saveData.capturedList.length;
    }

    const summary = document.getElementById('dex-summary-text');
    if (summary) {
      summary.innerText = `已收服種類: ${this.saveData.capturedList.length} / ${WildDatabase.length} 隻 (收服總隻數: ${totalCaptures} 隻)`;
    }
  }

  drawAchievementsPanel() {
    this.saveData = StorageManager.getSave();
    const container = document.getElementById('achievements-grid-container');
    if (!container) return;
    container.innerHTML = '';

    let count = 0;
    Object.keys(AchievementsData).forEach(id => {
      const isUnlocked = this.saveData.achievements.includes(id);
      if (isUnlocked) count++;

      const card = document.createElement('div');
      card.className = `badge-card ${isUnlocked ? 'unlocked' : ''}`;
      
      const emojis = {
        starter_evolution: '🧬', first_capture: '🔴', speed_master: '⚡',
        legendary_catch: '🌌', pokedex_full: '👑', combo_furious: '🔥',
        high_points: '🎓', perfect_defense: '🛡'
      };

      card.innerHTML = `
        <div class="badge-icon" style="font-size:2.8rem;">${emojis[id]}</div>
        <div class="badge-name" style="font-size:1.1rem; font-weight:800; margin-top:5px; color:${isUnlocked ? 'var(--type-electric)' : 'var(--text-muted)'};">${AchievementsData[id].name}</div>
        <div class="badge-desc" style="font-size:0.8rem; color:var(--text-muted); text-align:center; margin-top:5px;">${AchievementsData[id].desc}</div>
      `;
      container.appendChild(card);
    });

    const summary = document.getElementById('achievements-count-summary');
    if (summary) {
      summary.innerText = `勳章: ${count} / 8`;
    }
  }

  // -----------------------------------------------------------------------
  // Analytics helpers
  // -----------------------------------------------------------------------

  /** Returns up to 3 weakest multiplication pairs (most errors + slowest) */
  getTopWeaknesses() {
    const statsDb = (this.saveData || StorageManager.getSave()).questionStats || {};
    const candidates = [];
    for (let n1 = 2; n1 <= 9; n1++) {
      for (let n2 = 2; n2 <= 9; n2++) {
        const key = `${n1}_${n2}`;
        const s = statsDb[key];
        if (!s) continue;
        const inc = s.incorrect || 0;
        const cor = s.correct || 0;
        const avgTime = s.totalCorrectWithTime > 0 ? s.totalTime / s.totalCorrectWithTime : 0;
        // Weighted score: higher = weaker
        const score = inc * 3 + avgTime * 1.5 - cor * 0.5;
        if (inc > 0 || (s.appeared > 0 && avgTime > 2.0)) {
          candidates.push({ n1, n2, inc, avgTime, score });
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, 3);
  }

  /** Draw a 6-axis neon radar chart on the given canvas element */
  drawRadarChart(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2, cy = H / 2;
    const R = Math.min(W, H) * 0.38;
    const statsDb = (this.saveData || StorageManager.getSave()).questionStats || {};
    const logs = (this.saveData || StorageManager.getSave()).recentAnsweringLogs || [];

    // Calculate 6 axes values (0-1)
    const calcZoneAccuracy = (from, to) => {
      let total = 0, correct = 0;
      for (let n1 = from; n1 <= to; n1++) {
        for (let n2 = 2; n2 <= 9; n2++) {
          const s = statsDb[`${n1}_${n2}`];
          if (s && s.appeared > 0) { total++; correct += (s.correct || 0) / Math.max(1, s.appeared); }
        }
      }
      return total === 0 ? 0 : Math.min(1, correct / total);
    };

    const avgTimeSec = logs.length > 0 ? logs.reduce((a, l) => a + l.time, 0) / logs.length : 4.0;
    const speedScore = Math.min(1, Math.max(0, (4.0 - avgTimeSec) / 3.2));

    let maxComboEver = 0;
    try { maxComboEver = (StorageManager.getSave().achievements || []).length > 0 ? Math.min(30, (StorageManager.getSave().highScore || 0) / 5) : 0; } catch(e){}
    const enduranceScore = Math.min(1, this.maxCombo / 30);

    // Recovery: previously wrong questions now mastered
    let wasWrongNowMastered = 0, wasWrong = 0;
    Object.values(statsDb).forEach(s => {
      if ((s.incorrect || 0) > 0) {
        wasWrong++;
        if ((s.correct || 0) >= 3 && (s.incorrect || 0) === 0) wasWrongNowMastered++;
      }
    });
    const recoveryScore = wasWrong === 0 ? 0 : wasWrongNowMastered / wasWrong;

    const axes = [
      { label: '基礎區\n(2-3)', value: calcZoneAccuracy(2, 3) },
      { label: '中階區\n(4-6)', value: calcZoneAccuracy(4, 6) },
      { label: '高難區\n(7-9)', value: calcZoneAccuracy(7, 9) },
      { label: '速度\nSpeed', value: speedScore },
      { label: '耐力\nCombo', value: enduranceScore },
      { label: '克服\nRecovery', value: recoveryScore },
    ];
    const N = axes.length;
    const angleStep = (Math.PI * 2) / N;
    const startAngle = -Math.PI / 2;

    // Draw grid rings
    for (let ring = 1; ring <= 5; ring++) {
      const r = R * (ring / 5);
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const angle = startAngle + angleStep * i;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = ring === 5 ? 'rgba(0,200,255,0.25)' : 'rgba(255,255,255,0.07)';
      ctx.lineWidth = ring === 5 ? 1.5 : 0.8;
      ctx.stroke();
    }

    // Draw axis lines
    axes.forEach((_, i) => {
      const angle = startAngle + angleStep * i;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * R, cy + Math.sin(angle) * R);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    // Draw filled polygon (player data)
    ctx.beginPath();
    axes.forEach((axis, i) => {
      const angle = startAngle + angleStep * i;
      const r = axis.value * R;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    grad.addColorStop(0, 'rgba(0,200,255,0.45)');
    grad.addColorStop(1, 'rgba(0,100,200,0.1)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,220,255,0.85)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00d4ff';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Draw axis dots
    axes.forEach((axis, i) => {
      const angle = startAngle + angleStep * i;
      const r = axis.value * R;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#00e5ff';
      ctx.fill();
    });

    // Draw axis labels
    ctx.font = '600 9px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    axes.forEach((axis, i) => {
      const angle = startAngle + angleStep * i;
      const lx = cx + Math.cos(angle) * (R + 22);
      const ly = cy + Math.sin(angle) * (R + 22);
      const pct = Math.round(axis.value * 100);
      const lines = axis.label.split('\n');
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      lines.forEach((line, li) => {
        ctx.fillText(line, lx, ly + (li - (lines.length - 1) / 2) * 11);
      });
      ctx.fillStyle = axis.value >= 0.75 ? '#4ade80' : axis.value >= 0.4 ? '#fde047' : '#f87171';
      ctx.font = 'bold 8px monospace';
      ctx.fillText(`${pct}%`, lx, ly + lines.length * 6);
      ctx.font = '600 9px "Outfit", sans-serif';
    });
  }

  /** Draw a scrolling answering speed trendline on the given canvas */
  drawTrendlineChart(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const logs = (this.saveData || StorageManager.getSave()).recentAnsweringLogs || [];
    const PAD = { top: 18, right: 14, bottom: 32, left: 36 };
    const chartW = W - PAD.left - PAD.right;
    const chartH = H - PAD.top - PAD.bottom;

    if (logs.length < 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = '11px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('答題資料不足，繼續作答以顯示趨勢圖！', W / 2, H / 2);
      return;
    }

    const maxT = Math.min(5.0, Math.max(...logs.map(l => l.time)) + 0.5);
    const toX = (i) => PAD.left + (i / (logs.length - 1)) * chartW;
    const toY = (t) => PAD.top + chartH - (t / maxT) * chartH;

    // Grid
    for (let t = 0; t <= maxT; t += 1) {
      const y = toY(t);
      ctx.beginPath();
      ctx.moveTo(PAD.left, y); ctx.lineTo(PAD.left + chartW, y);
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '8px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${t}s`, PAD.left - 4, y + 3);
    }

    // Average line
    const avgT = logs.reduce((a, l) => a + l.time, 0) / logs.length;
    const avgY = toY(avgT);
    ctx.beginPath();
    ctx.moveTo(PAD.left, avgY); ctx.lineTo(PAD.left + chartW, avgY);
    ctx.strokeStyle = 'rgba(255,200,0,0.45)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,200,0,0.7)';
    ctx.font = '8px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`平均 ${avgT.toFixed(1)}s`, PAD.left + chartW + 2, avgY + 3);

    // Gradient area fill
    const areaGrad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + chartH);
    areaGrad.addColorStop(0, 'rgba(0,255,160,0.3)');
    areaGrad.addColorStop(1, 'rgba(0,255,160,0.01)');
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(logs[0].time));
    logs.forEach((l, i) => ctx.lineTo(toX(i), toY(l.time)));
    ctx.lineTo(toX(logs.length - 1), PAD.top + chartH);
    ctx.lineTo(toX(0), PAD.top + chartH);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Line
    ctx.beginPath();
    logs.forEach((l, i) => {
      const x = toX(i), y = toY(l.time);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#00ffa0';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#00ffa0';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Dots with question label
    logs.forEach((l, i) => {
      const x = toX(i), y = toY(l.time);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = l.time < avgT ? '#4ade80' : '#f87171';
      ctx.fill();
    });

    // X axis label
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '9px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`最近 ${logs.length} 次答對紀錄`, W / 2, H - 4);
  }

  drawStatsPanel() {
    this.saveData = StorageManager.getSave();
    const statsDb = this.saveData.questionStats || {};

    const pool = [];
    let totalWeight = 0;
    let totalCorrect = 0;
    let totalIncorrect = 0;
    let unseenCount = 0;
    let masteredCount = 0;

    const getQuestionWeight = (stats) => {
      const correct = stats ? (stats.correct || 0) : 0;
      const incorrect = stats ? (stats.incorrect || 0) : 0;
      const appeared = stats ? (stats.appeared || 0) : 0;
      let w = 100;
      if (appeared === 0) w += 200;
      w += incorrect * 150;
      w = Math.max(20, w - correct * 30);
      return w;
    };

    for (let n1 = 2; n1 <= 9; n1++) {
      for (let n2 = 2; n2 <= 9; n2++) {
        const key = `${n1}_${n2}`;
        const stats = statsDb[key] || { correct: 0, incorrect: 0, appeared: 0 };
        const w = getQuestionWeight(stats);
        pool.push({ n1, n2, stats, weight: w });
        totalWeight += w;

        totalCorrect += stats.correct || 0;
        totalIncorrect += stats.incorrect || 0;
        if (stats.appeared === 0) {
          unseenCount++;
        }
        if ((stats.correct || 0) >= 3 && (stats.incorrect || 0) === 0) {
          masteredCount++;
        }
      }
    }

    pool.sort((a, b) => b.weight - a.weight);

    document.getElementById('stats-unseen-val').innerText = `${unseenCount} / 64`;
    document.getElementById('stats-correct-val').innerText = totalCorrect;
    document.getElementById('stats-incorrect-val').innerText = totalIncorrect;
    
    const masteryPct = Math.round((masteredCount / 64) * 100);
    document.getElementById('stats-mastery-lbl').innerText = `精通度: ${masteryPct}%`;

    // Render the 8x8 dynamic mastery heatmap grid
    const gridContainer = document.getElementById('stats-mastery-grid');
    if (gridContainer) {
      gridContainer.innerHTML = '';
      for (let r = 2; r <= 9; r++) {
        for (let c = 2; c <= 9; c++) {
          const key = `${r}_${c}`;
          const stats = statsDb[key] || { correct: 0, incorrect: 0, appeared: 0 };
          const cell = document.createElement('div');
          
          let bg = 'rgba(255,255,255,0.03)';
          let border = '1px solid rgba(255,255,255,0.1)';
          let color = 'var(--text-muted)';
          let glow = 'none';
          
          const isMastered = (stats.correct || 0) >= 3 && (stats.incorrect || 0) === 0;
          const isUnseen = stats.appeared === 0;
          
          if (isMastered) {
            bg = 'rgba(0, 255, 0, 0.15)';
            border = '1px solid var(--type-grass)';
            color = 'var(--type-grass)';
            glow = '0 0 8px rgba(0, 255, 0, 0.2)';
          } else if (!isUnseen) {
            bg = 'rgba(255, 200, 0, 0.15)';
            border = '1px solid var(--type-electric)';
            color = 'var(--type-electric)';
            glow = '0 0 8px rgba(255, 200, 0, 0.2)';
          }
          
          cell.style.cssText = `
            background: ${bg};
            border: ${border};
            color: ${color};
            box-shadow: ${glow};
            text-align: center;
            padding: 8px 4px;
            font-size: 0.72rem;
            font-weight: 800;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s;
            font-family: var(--font-pixel);
          `;
          
          cell.innerText = `${r}×${c}`;
          cell.title = `題目: ${r} × ${c} = ${r * c}\n答對: ${stats.correct || 0} 次\n答錯: ${stats.incorrect || 0} 次\n遭遇: ${stats.appeared || 0} 次`;
          
          cell.onmouseover = () => {
            cell.style.transform = 'scale(1.1)';
            cell.style.zIndex = '10';
            cell.style.borderColor = isMastered ? '#00ff00' : (!isUnseen ? 'white' : 'rgba(255,255,255,0.4)');
          };
          cell.onmouseout = () => {
            cell.style.transform = 'none';
            cell.style.zIndex = '1';
            cell.style.borderColor = isMastered ? 'var(--type-grass)' : (!isUnseen ? 'var(--type-electric)' : 'rgba(255,255,255,0.1)');
          };
          
          gridContainer.appendChild(cell);
        }
      }
    }

    const tbody = document.getElementById('stats-incorrect-table-body');
    if (tbody) {
      tbody.innerHTML = '';
      
      if (totalCorrect === 0 && totalIncorrect === 0 && unseenCount === 64) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" style="padding: 20px; text-align: center; color: var(--text-muted);">
              暫無對戰數據，快去挑選夥伴開戰吧！
            </td>
          </tr>
        `;
        return;
      }

      pool.forEach(item => {
        const prob = ((item.weight / totalWeight) * 100).toFixed(2);
        
        let statusHtml = '';
        if (item.stats.appeared === 0) {
          statusHtml = `<span style="color: var(--type-water); font-weight:800;">🆕 未遭遇</span>`;
        } else if ((item.stats.incorrect || 0) > 0) {
          statusHtml = `<span style="color: var(--color-danger); font-weight:800;">⚠️ 易出錯</span>`;
        } else if ((item.stats.correct || 0) >= 3) {
          statusHtml = `<span style="color: var(--color-success); font-weight:800;">🏆 已精通</span>`;
        } else {
          statusHtml = `<span style="color: var(--text-muted);">學習中</span>`;
        }

        const avgTimeSec = item.stats.totalCorrectWithTime > 0
          ? (item.stats.totalTime / item.stats.totalCorrectWithTime).toFixed(1)
          : '-';

        const row = document.createElement('tr');
        row.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
        row.innerHTML = `
          <td style="padding: 10px; font-weight: 800; font-family: var(--font-pixel); font-size: 0.75rem;">
            ${item.n1} × ${item.n2} = ${item.n1 * item.n2}
          </td>
          <td style="padding: 10px;">
            <span style="color: var(--color-success); font-weight: 800;">${item.stats.correct || 0}</span> / 
            <span style="color: var(--color-danger); font-weight: 800;">${item.stats.incorrect || 0}</span>
            <span style="color: var(--text-muted); font-size: 0.7rem; margin-left: 6px;">均 ${avgTimeSec}s</span>
          </td>
          <td style="padding: 10px;">${statusHtml}</td>
          <td style="padding: 10px; text-align: right; font-weight: 800; color: var(--type-electric);">
            ${prob}%
          </td>
        `;
        tbody.appendChild(row);
      });
    }

    // ---- Render Canvas Charts ----
    // Defer slightly so DOM is ready
    requestAnimationFrame(() => {
      this.drawRadarChart(document.getElementById('radar-chart-canvas'));
      this.drawTrendlineChart(document.getElementById('trendline-chart-canvas'));
    });

    // ---- Weakness Diagnostic Card ----
    const weakContainer = document.getElementById('stats-weakness-container');
    if (weakContainer) {
      const weaknesses = this.getTopWeaknesses();
      if (weaknesses.length === 0) {
        weakContainer.innerHTML = `
          <div style="text-align:center; color: var(--type-grass); font-weight: 800; padding: 15px; font-size: 0.9rem;">
            🎉 太厲害了！目前尚無明顯的記憶盲區，繼續保持！
          </div>`;
      } else {
        const isActive = this.trainingCampMode;
        weakContainer.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
              <span style="font-size: 0.9rem; font-weight: 800; color: #fb923c;">⚠️ 系統偵測到你的記憶盲區 Top ${weaknesses.length}：</span>
              <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">以下算式的答錯率或反應時間較高，強烈建議針對性練習！</p>
            </div>
            <button id="training-camp-toggle-btn" style="
              padding: 8px 16px; border-radius: var(--radius-sm); font-size: 0.82rem; font-weight: 800; cursor: pointer;
              background: ${isActive ? 'rgba(251,146,60,0.2)' : 'rgba(0,0,0,0.4)'};
              border: 2px solid ${isActive ? '#fb923c' : 'rgba(255,255,255,0.15)'};
              color: ${isActive ? '#fb923c' : 'var(--text-muted)'};
              box-shadow: ${isActive ? '0 0 14px rgba(251,146,60,0.5)' : 'none'};
              transition: all 0.2s; font-family: var(--font-main);
            ">${isActive ? '🔥 特訓中 (點擊關閉)' : '🎯 啟動盲區特訓營出戰'}</button>
          </div>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            ${weaknesses.map((w, i) => {
              const s = statsDb[`${w.n1}_${w.n2}`] || {};
              const errorRate = s.appeared > 0 ? Math.round((s.incorrect || 0) / s.appeared * 100) : 0;
              const avgT = w.avgTime > 0 ? w.avgTime.toFixed(1) : '-';
              return `
                <div style="flex: 1; min-width: 120px; background: rgba(251,146,60,0.08); border: 1px solid rgba(251,146,60,0.4); border-radius: var(--radius-sm); padding: 10px; text-align: center;">
                  <div style="font-family: var(--font-pixel); font-size: 1rem; color: #fb923c; margin-bottom: 4px;">${w.n1} × ${w.n2}</div>
                  <div style="font-size: 1.4rem; font-weight: 900; color: white; margin-bottom: 4px;">= ${w.n1 * w.n2}</div>
                  <div style="font-size: 0.68rem; color: var(--color-danger); font-weight: 700;">答錯率: ${errorRate}%</div>
                  <div style="font-size: 0.68rem; color: var(--text-muted);">均答題時間: ${avgT}s</div>
                </div>
              `;
            }).join('')}
          </div>
        `;

        // Bind toggle button
        const toggleBtn = document.getElementById('training-camp-toggle-btn');
        if (toggleBtn) {
          toggleBtn.onclick = () => {
            this.trainingCampMode = !this.trainingCampMode;
            sound.playClick();
            this.drawStatsPanel(); // Re-render panel to update button state
          };
        }
      }
    }
  }


  drawProfilesPanel() {
    const list = StorageManager.getProfilesList();
    const current = StorageManager.getCurrentProfile();

    // Update profiles count
    const countLbl = document.getElementById('profiles-count-lbl');
    if (countLbl) {
      countLbl.innerText = `共 ${list.length} 個帳號`;
    }

    const container = document.getElementById('profiles-list-element');
    if (!container) return;
    container.innerHTML = '';

    list.forEach(name => {
      // Temporarily load this profile's save to show stats (e.g. captured count and highscore)
      let profileData = {};
      try {
        profileData = JSON.parse(localStorage.getItem(`poke_multi_save_${name}`)) || {};
      } catch (e) {
        profileData = {};
      }
      
      const captured = profileData.capturedList ? profileData.capturedList.length : 0;
      const score = profileData.highScore ? profileData.highScore : 0;
      const isActive = name === current;

      // Extract and map all 6 starters' levels
      const starterLevels = profileData.starterLevels || { pika: 1, char: 1, squir: 1, bulb: 1, eevee: 1, jiggly: 1 };
      const startersList = ['pika', 'char', 'squir', 'bulb', 'eevee', 'jiggly'];
      const starterTags = startersList.map(key => {
        const lv = starterLevels[key] || 1;
        const sName = LevelSystem.getName(key, lv);
        const rank = LevelSystem.rankFromLevel(lv);
        const rankClass = `lv-rank-${rank}`;
        const isMax = lv >= LevelSystem.MAX_LEVEL;
        const tagText = isMax ? `${sName} MAX` : `${sName} L.${lv}`;
        return `<span class="${rankClass}" style="font-size: 0.65rem; padding: 2px 5px; border-radius: 4px; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.05); white-space: nowrap; font-weight: 700;">${tagText}</span>`;
      }).join('');

      const card = document.createElement('div');
      card.className = `glass-card profile-card ${isActive ? 'active' : ''}`;
      card.style.cssText = `
        background: ${isActive ? 'hsla(48, 100%, 50%, 0.1)' : 'hsla(225, 30%, 8%, 0.4)'};
        border: 2px solid ${isActive ? 'var(--type-electric)' : 'var(--panel-border)'};
        border-radius: var(--radius-md);
        padding: 15px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        position: relative;
        cursor: pointer;
        transition: all 0.2s ease;
      `;
      
      card.onmouseover = () => {
        card.style.borderColor = isActive ? 'var(--type-electric)' : 'hsla(225, 50%, 60%, 0.6)';
        card.style.transform = 'translateY(-2px)';
      };
      card.onmouseout = () => {
        card.style.borderColor = isActive ? 'var(--type-electric)' : 'var(--panel-border)';
        card.style.transform = 'translateY(0)';
      };

      const activeBadge = isActive 
        ? `<span style="background: var(--type-electric); color: var(--text-dark); font-size: 0.6rem; padding: 2px 6px; border-radius: 4px; font-weight: 800; text-transform: uppercase;">🔴 使用中</span>`
        : '';

      const renameBtn = `<button class="profile-btn-rename" style="background: none; border: none; color: var(--type-electric); font-size: 0.8rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 4px; padding: 3px 6px; border-radius: 4px; transition: all 0.2s;" onmouseover="this.style.background='rgba(255,200,0,0.15)'" onmouseout="this.style.background='none'">✏️ 更名</button>`;

      const deleteBtn = !isActive 
        ? `<button class="profile-btn-delete" style="background: none; border: none; color: var(--color-danger); font-size: 0.8rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 4px; padding: 3px 6px; border-radius: 4px; transition: background 0.2s;" onmouseover="this.style.background='rgba(255,0,0,0.15)'" onmouseout="this.style.background='none'">🗑️ 刪除</button>`
        : '';

      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
          <strong style="color: white; font-size: 1.1rem; font-family: var(--font-main);">${name}</strong>
          ${activeBadge}
        </div>
        <div style="font-size:0.75rem; color:var(--text-muted); line-height: 1.4;">
          📖 圖鑑進度：${captured} / 151 隻<br>
          🏆 最高分數：${score.toLocaleString()} 分
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:5px; margin-top: 3px; border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 8px;">
          ${starterTags}
        </div>
        <div style="display:flex; justify-content:flex-end; gap: 10px; width:100%; margin-top: 5px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 5px;">
          ${renameBtn}
          ${deleteBtn}
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.profile-btn-rename')) {
          e.stopPropagation();
          const newName = prompt(`請輸入訓練家「${name}」的新名稱（最多 8 個字）：`, name);
          if (newName === null) return;
          const res = StorageManager.renameProfile(name, newName);
          if (res.success) {
            sound.playClick();
            this.drawProfilesPanel();
            this.drawStarterCards();
          } else {
            alert(res.msg);
          }
        } else if (e.target.closest('.profile-btn-delete')) {
          e.stopPropagation();
          if (confirm(`確定要永久刪除訓練家「${name}」的全部數據嗎？\n此操作將無法復原！`)) {
            const res = StorageManager.deleteProfile(name);
            if (res.success) {
              sound.playClick();
              this.drawProfilesPanel();
            } else {
              alert(res.msg);
            }
          }
        } else {
          if (!isActive) {
            sound.playClick();
            StorageManager.setCurrentProfile(name);
            
            this.saveData = StorageManager.getSave();
            this.score = 0;
            this.combo = 0;
            this.maxCombo = 0;
            
            this.drawStarterCards();
            this.drawProfilesPanel();
          }
        }
      });

      container.appendChild(card);
    });
    
    // 重新更新雲端登入狀態的 UI 顯示
    this.updateAuthUI();
  }

  safeAddListener(id, event, callback) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener(event, callback);
    } else {
      console.warn(`Element with ID '${id}' not found, skipping event listener.`);
    }
  }

  // Bind key menu buttons to draw pokedex
  registerDomEvents() {
    // Multiplayer & Cloud Sync bindings
    this.safeAddListener('open-multi-btn', 'click', () => {
      sound.playClick();
      this.switchView('multiplayer-view');
      document.getElementById('multi-room-screen').style.display = 'none';
      document.getElementById('multi-lobby-screen').style.display = 'flex';
    });

    this.safeAddListener('multi-back-btn', 'click', () => {
      sound.playClick();
      this.switchView('starter-select-view');
      this.drawStarterCards();
    });

    this.safeAddListener('multi-create-btn', 'click', () => {
      this.createPvpRoom();
    });

    this.safeAddListener('multi-join-btn', 'click', () => {
      const input = document.getElementById('join-room-input');
      if (input) {
        this.joinPvpRoom(input.value);
      }
    });

    this.safeAddListener('multi-ready-btn', 'click', () => {
      this.togglePvpReady();
    });

    this.safeAddListener('multi-start-btn', 'click', () => {
      this.startPvpGame();
    });

    this.safeAddListener('multi-leave-btn', 'click', () => {
      sound.playClick();
      if (confirm("是否確定退出對戰房間？")) {
        this.leavePvpRoom();
      }
    });

    this.safeAddListener('cloud-backup-btn', 'click', async () => {
      sound.playClick();
      const btn = document.getElementById('cloud-backup-btn');
      btn.disabled = true;
      btn.innerText = "📤 上傳中...";
      
      const activeProfile = StorageManager.getCurrentProfile();
      const res = await CloudStorageManager.uploadProfile(activeProfile);
      
      btn.disabled = false;
      btn.innerText = "📤 上傳存檔生金鑰";
      
      if (res.success) {
        sound.playAchievement();
        const syncInput = document.getElementById('cloud-sync-input');
        if (syncInput) syncInput.value = res.syncCode;
        
        alert(`🎉 備份成功！\n您的專屬 6 位數同步金鑰為：【 ${res.syncCode} 】\n已自動填入右側輸入框中。您可以在任何其他瀏覽器中輸入此金鑰以還原或同步您的訓練家存檔！`);
      }
    });

    this.safeAddListener('cloud-restore-btn', 'click', async () => {
      sound.playClick();
      const syncInput = document.getElementById('cloud-sync-input');
      if (!syncInput) return;
      const code = syncInput.value.trim().toUpperCase();
      if (!code) {
        alert("請先輸入 6 位數同步金鑰！");
        return;
      }
      
      if (confirm(`⚠️ 確定要下載金鑰【 ${code} 】的存檔嗎？\n這會將該雲端帳號下載並載入為您的當前訓練家！`)) {
        const btn = document.getElementById('cloud-restore-btn');
        btn.disabled = true;
        btn.innerText = "📥 下載中...";
        
        const res = await CloudStorageManager.downloadProfile(code);
        
        btn.disabled = false;
        btn.innerText = "📥 下載並覆蓋存檔";
        
        if (res.success) {
          sound.playAchievement();
          alert(`🎉 存檔下載成功！\n已為您新增並切換至雲端訓練家：【 ${res.name} 】！\n點選確定以重新載入專案。`);
          window.location.reload();
        }
      }
    });

    // Menu navigation
    ['easy', 'medium', 'hard', 'master'].forEach(diff => {
      this.safeAddListener(`diff-btn-${diff}`, 'click', () => {
        sound.playClick();
        this.saveData = StorageManager.getSave();
        this.saveData.difficulty = diff;
        StorageManager.save(this.saveData);
        this.updateDifficultySelectionUI();
      });
    });

    // Question Range Selection Dropdown Event
    this.safeAddListener('question-range-select', 'change', (e) => {
      sound.playClick();
      const val = e.target.value;
      this.saveData = StorageManager.getSave();
      this.saveData.questionRangeType = val;
      StorageManager.save(this.saveData);
      this.updateRangeSelectionUI();
    });

    // Individual checkboxes toggling
    const checkboxes = document.querySelectorAll('.custom-mult-chk');
    checkboxes.forEach(chk => {
      chk.addEventListener('change', () => {
        sound.playClick();

        // Calculate all checked options
        const checkedList = [];
        document.querySelectorAll('.custom-mult-chk').forEach(c => {
          if (c.checked) checkedList.push(parseInt(c.value));
        });

        // Prevention: must keep at least 2 multipliers checked
        if (checkedList.length < 2) {
          alert("自訂練習範圍至少需點選 2 個乘數！");
          chk.checked = true; // Rollback
          return;
        }

        this.saveData = StorageManager.getSave();
        this.saveData.customMultipliers = checkedList;
        StorageManager.save(this.saveData);
        this.updateRangeSelectionUI();
      });
    });

    // Custom select all
    this.safeAddListener('custom-range-all', 'click', () => {
      sound.playClick();
      document.querySelectorAll('.custom-mult-chk').forEach(c => c.checked = true);
      const allVals = Array.from({ length: 12 }, (_, i) => i + 1);
      this.saveData = StorageManager.getSave();
      this.saveData.customMultipliers = allVals;
      StorageManager.save(this.saveData);
      this.updateRangeSelectionUI();
    });

    // Custom clear all (safely falls back to 2 & 3)
    this.safeAddListener('custom-range-none', 'click', () => {
      sound.playClick();
      document.querySelectorAll('.custom-mult-chk').forEach(c => {
        const val = parseInt(c.value);
        c.checked = (val === 2 || val === 3);
      });
      this.saveData = StorageManager.getSave();
      this.saveData.customMultipliers = [2, 3];
      StorageManager.save(this.saveData);
      this.updateRangeSelectionUI();
    });

    this.safeAddListener('open-dex-btn', 'click', () => {
      sound.playClick();
      this.switchView('pokedex-view');
      this.drawPokedexPanel();
    });

    this.safeAddListener('open-achieve-btn', 'click', () => {
      sound.playClick();
      this.switchView('achievements-view');
      this.drawAchievementsPanel();
    });

    this.safeAddListener('open-stats-btn', 'click', () => {
      sound.playClick();
      this.switchView('stats-view');
      this.drawStatsPanel();
    });

    this.safeAddListener('switch-profile-btn', 'click', () => {
      sound.playClick();
      this.switchView('profile-view');
      this.drawProfilesPanel();
    });

    this.safeAddListener('create-profile-btn', 'click', () => {
      const input = document.getElementById('new-profile-input');
      if (!input) return;
      const name = input.value.trim();
      if (!name) {
        alert("請輸入訓練家名稱！");
        return;
      }
      const res = StorageManager.createProfile(name);
      if (res.success) {
        sound.playClick();
        input.value = '';
        this.drawProfilesPanel();
      } else {
        alert(res.msg);
      }
    });

    this.safeAddListener('audio-toggle-btn', 'click', () => {
      const isMuted = sound.toggle();
      const el = document.getElementById('audio-toggle-btn');
      if (el) el.innerText = isMuted ? '🔇 已靜音' : '🔊 啟用音效';
      sound.playTone(500, 'sine', 0.1);
    });

    // Aborts and Back navigations
    const backs = ['dex-back-btn', 'achieve-back-btn', 'stats-back-btn', 'profile-back-btn', 'run-away-btn', 'res-starter-btn'];
    backs.forEach(id => {
      this.safeAddListener(id, 'click', () => {
        sound.playClick();
        this.stopSpeedTicker();
        
        // Stop BGM!
        sound.stopBGM();

        this.switchView('starter-select-view');
        this.drawStarterCards();
      });
    });

    // Result buttons
    this.safeAddListener('res-continue-btn', 'click', () => {
      sound.playClick();
      this.playerHp = 3;
      this.perfectRunTracker = true;
      
      // Start BGM!
      sound.startBGM();

      this.spawnWildPokemon();
      this.switchView('game-view');
    });

    this.safeAddListener('res-dex-btn', 'click', () => {
      sound.playClick();
      this.switchView('pokedex-view');
      this.drawPokedexPanel();
    });

    // Choice answer buttons
    for (let i = 0; i < 4; i++) {
      this.safeAddListener(`poke-ans-btn-${i}`, 'click', (e) => {
        this.submitAnswer(parseInt(e.target.innerText), e.target);
      });
    }

    // Toggle Diagnostics button
    this.safeAddListener('toggle-diagnostics-btn', 'click', () => {
      sound.playClick();
      const panel = document.getElementById('diagnostics-panel');
      if (panel) {
        const isHidden = panel.style.display === 'none';
        panel.style.display = isHidden ? 'flex' : 'none';
        if (isHidden) {
          this.runDiagnostics();
        }
      }
    });

    // Import save button
    this.safeAddListener('do-import-save-btn', 'click', () => {
      const textarea = document.getElementById('import-save-textarea');
      if (!textarea) return;
      const val = textarea.value.trim();
      if (!val) {
        alert("請貼上有效的 JSON 備份！");
        return;
      }
      try {
        const data = JSON.parse(val);
        if (typeof data === 'object') {
          // If it is a full localStorage export
          if (data.poke_multi_profiles) {
            if (confirm("偵測到完整儲存體備份，是否還原所有帳號資料？")) {
              Object.entries(data).forEach(([k, v]) => {
                localStorage.setItem(k, v);
              });
              sound.playAchievement();
              alert("完整還原成功！請重新整理網頁！");
              window.location.reload();
              return;
            }
          }
          
          // Otherwise, it might be a single profile save
          if (!data.starterLevels) {
            throw new Error("無效的存檔格式：缺少 starterLevels");
          }
          const defaultName = "預設訓練家";
          localStorage.setItem(`poke_multi_save_${defaultName}`, JSON.stringify(data));
          sound.playAchievement();
          alert("匯入成功！已覆蓋「預設訓練家」的數據，請重新整理網頁！");
          window.location.reload();
        } else {
          throw new Error("格式非有效的 JSON 物件");
        }
      } catch(e) {
        alert("匯入失敗，請確認貼上的 JSON 是否完整且格式正確！\n錯誤：" + e.message);
      }
    });

    // 下載存檔備份 JSON 檔案功能
    this.safeAddListener('download-save-file-btn', 'click', () => {
      sound.playClick();
      try {
        const backupObj = {};
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('poke_multi_') || key === 'poke_muted')) {
            backupObj[key] = localStorage.getItem(key);
          }
        }

        const dataStr = JSON.stringify(backupObj, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        const activeProfile = StorageManager.getCurrentProfile();
        a.href = url;
        a.download = `pokemon_math_backup_${activeProfile}_${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        sound.playAchievement();
        alert("🎉 備份檔案下載成功！\n請妥善保管此 JSON 檔案。");
      } catch (e) {
        alert("備份檔案下載失敗：" + e.message);
      }
    });

    // 觸發選擇 JSON 檔案還原按鈕
    this.safeAddListener('select-file-restore-btn', 'click', () => {
      sound.playClick();
      const fileInput = document.getElementById('import-save-file-input');
      if (fileInput) fileInput.click();
    });

    // 檔案選取與 FileReader 還原邏輯
    const fileInput = document.getElementById('import-save-file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const rawContent = event.target.result;
            const data = JSON.parse(rawContent);

            if (typeof data !== 'object' || data === null) {
              throw new Error("無效的 JSON 檔案格式！");
            }

            let isFullBackup = false;
            if (data.poke_multi_profiles) {
              isFullBackup = true;
            }

            if (isFullBackup) {
              if (confirm("偵測到完整的多帳號存檔備份檔案，是否要還原所有訓練家資料？\n這將會覆蓋您目前的本地資料！")) {
                Object.entries(data).forEach(([k, v]) => {
                  if (k.startsWith('poke_multi_') || k === 'poke_muted') {
                    localStorage.setItem(k, v);
                  }
                });
                sound.playAchievement();
                alert("🎉 完整還原成功！網頁即將重新整理。");
                window.location.reload();
              }
            } else if (data.starterLevels) {
              const profileName = prompt("偵測到單一訓練家存檔！請輸入欲匯入的訓練家名稱：", "匯入的訓練家");
              if (profileName === null) return;
              
              const cleanName = profileName.trim();
              if (!cleanName) {
                alert("訓練家名稱不可為空！");
                return;
              }

              let list = StorageManager.getProfilesList();
              if (list.includes(cleanName)) {
                if (!confirm(`帳號「${cleanName}」已存在。是否要覆蓋該帳號的資料？`)) {
                  return;
                }
              } else {
                list.push(cleanName);
                localStorage.setItem('poke_multi_profiles', JSON.stringify(list));
              }

              localStorage.setItem(`poke_multi_save_${cleanName}`, JSON.stringify(data));
              StorageManager.setCurrentProfile(cleanName);
              
              sound.playAchievement();
              alert(`🎉 帳號「${cleanName}」匯入成功！網頁即將重新整理。`);
              window.location.reload();
            } else {
              throw new Error("無效的存檔內容：缺少必要的遊戲資料欄位");
            }
          } catch (err) {
            alert("讀取備份檔案失敗，請確認檔案格式是否正確！\n錯誤：" + err.message);
          } finally {
            fileInput.value = '';
          }
        };
        reader.readAsText(file);
      });
    }

    // 訓練家雲端登入與註冊事件綁定
    this.safeAddListener('do-login-btn', 'click', () => {
      this.handleLogin();
    });

    this.safeAddListener('do-register-btn', 'click', () => {
      this.handleRegister();
    });

    this.safeAddListener('do-logout-btn', 'click', () => {
      this.handleLogout();
    });
  }

  // 更新登入 UI 狀態面板
  updateAuthUI() {
    const statusLbl = document.getElementById('auth-status-lbl');
    const syncIndicator = document.getElementById('auth-sync-indicator');
    const logoutBtn = document.getElementById('do-logout-btn');
    const formContainer = document.getElementById('auth-form-container');
    const usernameInput = document.getElementById('auth-username-input');
    const passwordInput = document.getElementById('auth-password-input');

    if (!statusLbl) return;

    if (auth && auth.currentUser && !auth.currentUser.isAnonymous) {
      const email = auth.currentUser.email || '';
      const username = email.split('@')[0];
      
      statusLbl.innerHTML = `🟢 狀態：已登入為 訓練家 <span style="color:var(--type-electric); font-weight:800;">【 ${username} 】</span>`;
      if (syncIndicator) syncIndicator.style.display = 'inline-flex';
      if (logoutBtn) logoutBtn.style.display = 'inline-block';
      if (formContainer) formContainer.style.display = 'none';
    } else {
      statusLbl.innerText = `⚪ 狀態：遊客模式 (進度僅存在本機，清除快取會遺失)`;
      if (syncIndicator) syncIndicator.style.display = 'none';
      if (logoutBtn) logoutBtn.style.display = 'none';
      if (formContainer) formContainer.style.display = 'flex';
      if (usernameInput) usernameInput.value = '';
      if (passwordInput) passwordInput.value = '';
    }
  }

  // 註冊訓練家帳號（虛擬信箱映射）
  async handleRegister() {
    const usernameInput = document.getElementById('auth-username-input');
    const passwordInput = document.getElementById('auth-password-input');
    if (!usernameInput || !passwordInput) return;

    const username = usernameInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    const cleanUsername = username.replace(/[^a-z0-9]/g, '');
    if (!cleanUsername || cleanUsername.length < 3) {
      alert("❌ 帳號格式錯誤：只能使用英文字母與數字，且最少 3 個字元！");
      return;
    }
    if (password.length < 6) {
      alert("❌ 密碼最少需要 6 位字元！");
      return;
    }

    const email = `${cleanUsername}@poke-math.com`;
    const btn = document.getElementById('do-register-btn');
    btn.disabled = true;
    btn.innerText = "註冊中...";

    try {
      sound.playClick();
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      sound.playAchievement();
      
      // 自動將目前本機存檔即時同步到雲端新帳號
      await StorageManager.uploadCurrentStateToCloudSilent();
      
      alert(`🎉 註冊成功！\n已為您建立訓練家帳號：【 ${cleanUsername} 】\n您目前的本機進度已自動備份並綁定至您的帳號中！`);
      this.updateAuthUI();
    } catch (e) {
      console.error("Registration failed:", e);
      let errMsg = e.message;
      if (e.code === 'auth/email-already-in-use') {
        errMsg = "此帳號已被註冊！請換一個名稱。";
      }
      alert("❌ 註冊失敗！\n錯誤：" + errMsg);
    } finally {
      btn.disabled = false;
      btn.innerText = "📝 註冊帳號";
    }
  }

  // 登入訓練家帳號（虛擬信箱映射）
  async handleLogin() {
    const usernameInput = document.getElementById('auth-username-input');
    const passwordInput = document.getElementById('auth-password-input');
    if (!usernameInput || !passwordInput) return;

    const username = usernameInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    const cleanUsername = username.replace(/[^a-z0-9]/g, '');
    if (!cleanUsername) {
      alert("❌ 請輸入有效的帳號！");
      return;
    }
    if (!password) {
      alert("❌ 請輸入密碼！");
      return;
    }

    const email = `${cleanUsername}@poke-math.com`;
    const btn = document.getElementById('do-login-btn');
    btn.disabled = true;
    btn.innerText = "登入中...";

    try {
      sound.playClick();
      const cred = await auth.signInWithEmailAndPassword(email, password);
      sound.playAchievement();

      // 檢查雲端存檔與本機存檔衝突，引導安全對比
      await this.resolveProgressConflictAfterLogin(cred.user.uid);
      
      this.updateAuthUI();
    } catch (e) {
      console.error("Login failed:", e);
      let errMsg = e.message;
      if (e.code === 'auth/wrong-password' || e.code === 'auth/user-not-found') {
        errMsg = "帳號或密碼輸入錯誤，請重新確認！";
      } else if (e.code === 'auth/invalid-credential') {
        errMsg = "帳號或密碼輸入錯誤，請重新確認！";
      }
      alert("❌ 登入失敗！\n錯誤：" + errMsg);
    } finally {
      btn.disabled = false;
      btn.innerText = "🔐 登入";
    }
  }

  // 登出帳號
  async handleLogout() {
    if (confirm("確定要登出目前的訓練家帳號嗎？\n登出後網頁會退回臨時遊客模式。")) {
      sound.playClick();
      try {
        await auth.signOut();
        alert("👋 已成功登出訓練家帳號！網頁即將刷新套用遊客模式。");
        window.location.reload();
      } catch (e) {
        alert("登出失敗：" + e.message);
      }
    }
  }

  // 登入後處理存檔衝突與對比
  async resolveProgressConflictAfterLogin(uid) {
    if (!db) return;

    try {
      const doc = await db.collection('users_saves').doc(uid).get();
      if (!doc.exists) {
        // 雲端尚無備份，直接將目前本機存檔上傳
        await StorageManager.uploadCurrentStateToCloudSilent();
        alert("🎉 登入成功！\n偵測到此帳號尚無雲端備份，已為您自動將本機玩樂進度上傳同步至雲端。");
        return;
      }

      const cloudData = doc.data();
      const cloudBackup = cloudData.backupData || {};

      // 解析本機資訊
      let localProfiles = [];
      try { localProfiles = JSON.parse(localStorage.getItem('poke_multi_profiles')) || []; } catch(e){}
      const localActive = localStorage.getItem('poke_multi_current_profile') || '無';
      let localStats = "無進度";
      if (localActive !== '無') {
        try {
          const lData = JSON.parse(localStorage.getItem(`poke_multi_save_${localActive}`)) || {};
          const lv = lData.starterLevels ? lData.starterLevels.pika : 1;
          const cap = lData.capturedList ? lData.capturedList.length : 0;
          localStats = `皮卡丘 L.${lv} | 收服 ${cap} 隻`;
        } catch(e){}
      }

      // 解析雲端資訊
      let cloudProfiles = [];
      try { cloudProfiles = JSON.parse(cloudBackup.poke_multi_profiles) || []; } catch(e){}
      const cloudActive = cloudBackup.poke_multi_current_profile || '無';
      let cloudStats = "無進度";
      if (cloudActive !== '無') {
        try {
          const cData = JSON.parse(cloudBackup[`poke_multi_save_${cloudActive}`]) || {};
          const lv = cData.starterLevels ? cData.starterLevels.pika : 1;
          const cap = cData.capturedList ? cData.capturedList.length : 0;
          cloudStats = `皮卡丘 L.${lv} | 收服 ${cap} 隻`;
        } catch(e){}
      }

      const msg = `🔓 登入成功！偵測到存檔資料不一致。\n\n` +
                  `💻 【本機目前進度】：\n` +
                  `   帳號清單: ${localProfiles.join(', ') || '無'}\n` +
                  `   作用中角色: ${localActive} (${localStats})\n\n` +
                  `☁️ 【雲端帳號進度】：\n` +
                  `   帳號清單: ${cloudProfiles.join(', ') || '無'}\n` +
                  `   作用中角色: ${cloudActive} (${cloudStats})\n\n` +
                  `請選擇要執行的動作（注意：此動作會覆蓋另一方的進度！）：\n\n` +
                  `👉 點選「確定」：下載雲端進度，覆蓋本機（推薦，回復您的雲端角色）\n` +
                  `👉 點選「取消」：將本機進度上傳，覆蓋雲端帳號`;

      if (confirm(msg)) {
        // 下載覆蓋本機
        Object.entries(cloudBackup).forEach(([k, v]) => {
          localStorage.setItem(k, v);
        });
        sound.playAchievement();
        alert("🎉 雲端存檔還原成功！點選確定以重新整理網頁。");
        window.location.reload();
      } else {
        // 上傳覆蓋雲端
        await StorageManager.uploadCurrentStateToCloudSilent();
        alert("🎉 本機進度成功上傳覆蓋至雲端帳號中！雲端同步已開啟。");
      }
    } catch(e) {
      console.error("Failed to resolve progress conflict:", e);
      alert("❌ 載入雲端存檔時出錯，預設開啟本機同步。錯誤：" + e.message);
    }
  }

  runDiagnostics() {
    const statusText = document.getElementById('diagnostics-status-text');
    if (!statusText) return;

    let html = `<strong>當前網址來源 (Origin):</strong> ${window.location.origin}<br>`;
    html += `<strong>當前完整網址 (URL):</strong> ${window.location.href}<br><br>`;

    html += `<strong>🔍 瀏覽器快取儲存體分析:</strong><br>`;
    const keys = [];
    let legacySaveFound = null;
    let profilesListFound = null;
    let currentProfileFound = null;
    const saveProfiles = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const val = localStorage.getItem(key);
      keys.push(key);
      if (key === 'poke_multi_save') {
        legacySaveFound = val;
      } else if (key === 'poke_multi_profiles') {
        profilesListFound = val;
      } else if (key === 'poke_multi_current_profile') {
        currentProfileFound = val;
      } else if (key.startsWith('poke_multi_save_')) {
        saveProfiles.push({ name: key.replace('poke_multi_save_', ''), val: val });
      }
    }

    if (keys.length === 0) {
      html += `❌ 儲存體完全為空 (表示您可能開在一個全新或不同的網址/Port！)<br>`;
    } else {
      html += `找到 ${keys.length} 個儲存鍵值：<br>`;
      keys.forEach(k => {
        const size = (localStorage.getItem(k) || '').length;
        html += `• <code>${k}</code> (${size} 字元)<br>`;
      });
    }

    html += `<br><strong>📋 帳號狀態:</strong><br>`;
    html += `• 作用中訓練家: <span style="color:var(--type-electric);">${currentProfileFound || '無'}</span><br>`;
    html += `• 帳號清單: <span style="color:var(--type-electric);">${profilesListFound || '無'}</span><br>`;

    if (saveProfiles.length > 0) {
      html += `<br><strong>👥 存檔帳號分析:</strong><br>`;
      saveProfiles.forEach(p => {
        let stats = '未知';
        try {
          const parsed = JSON.parse(p.val);
          const lv = parsed.starterLevels ? parsed.starterLevels.pika : 1;
          const captured = parsed.capturedList ? parsed.capturedList.length : 0;
          stats = `皮卡丘 LV.${lv} | 已收服 ${captured} 隻`;
        } catch(e) {}
        html += `• 帳號「${p.name}」: <span style="color:var(--type-water);">${stats}</span><br>`;
      });
    }

    if (legacySaveFound) {
      html += `<br><span style="color:var(--color-success); font-weight:800;">💡 偵測到舊版單人存檔 (poke_multi_save)！</span><br>`;
      html += `<button class="btn-poke" id="force-restore-legacy-btn" style="font-size:0.75rem; padding:4px 10px; margin-top:5px; background:hsla(48,100%,50%,0.2); border-color:var(--type-electric);">⚡ 點此強制還原此舊存檔為「預設訓練家」</button><br>`;
    }

    // Export raw JSON backup
    const backupObj = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      backupObj[key] = localStorage.getItem(key);
    }
    const backupStr = JSON.stringify(backupObj);

    html += `<br><strong>📤 完整備份 JSON 數據 (請複製整個方框內容並貼在對話中)：</strong><br>`;
    html += `<textarea readonly onclick="this.select()" style="width:100%; height:80px; background:#111; color:#0f0; border:1px solid #444; padding:5px; font-size:0.7rem; font-family:monospace; margin-top:5px; outline:none; resize:none;">${backupStr}</textarea>`;

    statusText.innerHTML = html;

    // Bind force restore legacy if exists
    const forceBtn = document.getElementById('force-restore-legacy-btn');
    if (forceBtn && legacySaveFound) {
      forceBtn.onclick = () => {
        sound.playAchievement();
        const defaultName = "預設訓練家";
        localStorage.setItem(`poke_multi_save_${defaultName}`, legacySaveFound);
        localStorage.removeItem('poke_multi_save');
        alert("舊版存檔強制還原成功！已為您覆蓋「預設訓練家」數據，請重新整理網頁查看！");
        window.location.reload();
      };
    }
  }

  switchView(viewId) {
    const containers = document.querySelectorAll('.view-container');
    containers.forEach(c => c.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');

    // Handle lightweight level-up floater on result view
    if (viewId === 'result-view') {
      const floater = document.getElementById('res-level-up-floater');
      if (floater) {
        if (this._pendingLevelUp) {
          const { from, to } = this._pendingLevelUp;
          this._pendingLevelUp = null; // Clear pending state

          // Update text in the floater banner
          const txt = document.getElementById('res-level-up-text');
          if (txt) {
            txt.innerText = `升級了！ LV.${from} ➜ LV.${to}`;
          }

          // Trigger level up sound
          sound.playLevelUp();

          // Add show class
          floater.classList.add('show');

          // Burst particles above the card
          if (typeof particles !== 'undefined' && particles.spawnBurst) {
            setTimeout(() => {
              particles.spawnBurst(window.innerWidth / 2, window.innerHeight / 2 - 80, 'electric');
            }, 100);
          }

          // Automatically hide after 3.2s
          setTimeout(() => {
            floater.classList.remove('show');
          }, 3200);
        } else {
        }
      }
    }
  }

  // ==========================================================================
  // PVP MULTIPLAYER EVENT LOOP & LIFECYCLE METHODS
  // ==========================================================================

  async createPvpRoom() {
    this.saveData = StorageManager.getSave(); // Defensive reload
    
    if (!firebaseEnabled || !db) {
      alert("❌ 雲端服務未啟用或連線失敗，無法進行連線對戰！\n請確認您的網路連線或稍後再試。");
      return;
    }
    
    sound.playClick();
    const code = Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit code
    this.pvpRoomCode = code;
    this.pvpPlayerId = 'p1';
    this.pvpIsReady = true; // Host is automatically ready
    this.pvpHost = true;
    
    const myName = StorageManager.getCurrentProfile();
    const myLevel = this.saveData.starterLevels[this.selectedStarterKey] || 1;
    const myMaxHp = LevelSystem.maxHp(myLevel);

    const roomRef = db.collection('rooms').doc(code);
    const roomData = {
      status: 'waiting',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      p1: {
        name: myName,
        starterKey: this.selectedStarterKey,
        starterLv: myLevel,
        hp: myMaxHp,
        maxHp: myMaxHp,
        combo: 0,
        ready: true,
        activeQuestion: null,
        victory: false
      },
      p2: null,
      winner: ''
    };

    // Optimistic UI Transition - Open the waiting room immediately for instant visual feedback!
    document.getElementById('multi-room-code-display').innerText = code;
    document.getElementById('multi-lobby-screen').style.display = 'none';
    document.getElementById('multi-room-screen').style.display = 'flex';
    
    // Setup Host Button UI
    document.getElementById('multi-start-btn').style.display = 'inline-flex';
    document.getElementById('multi-start-btn').disabled = true;
    document.getElementById('multi-ready-btn').style.display = 'none'; // Host ready is implicit
    
    // Draw initial host card details optimistically
    const p1EvolvedName = LevelSystem.getName(this.selectedStarterKey, myLevel);
    const p1Rank = LevelSystem.rankFromLevel(myLevel);
    document.getElementById('room-p1-name').innerText = myName;
    document.getElementById('room-p1-starter-details').innerText = `${p1EvolvedName} (LV.${myLevel})`;
    document.getElementById('room-p1-avatar').innerHTML = PokemonAssets.getSVG(p1EvolvedName, p1Rank);
    
    const p1Badge = document.getElementById('room-p1-ready-badge');
    p1Badge.innerText = '✅ 已準備';
    p1Badge.style.background = '#22c55e';
    p1Badge.style.boxShadow = '0 0 10px rgba(34, 197, 94, 0.4)';

    // Reset guest card optimistically
    document.getElementById('room-p2-name').innerText = "等待玩家加入...";
    document.getElementById('room-p2-starter-details').innerText = "等級 --";
    document.getElementById('room-p2-avatar').innerHTML = `
      <svg viewBox="0 0 100 100" style="opacity: 0.2;">
        <circle cx="50" cy="50" r="40" fill="none" stroke="white" stroke-width="2" stroke-dasharray="5,5"/>
        <text x="50" y="55" font-size="12" fill="white" text-anchor="middle" font-weight="800">WAITING</text>
      </svg>
    `;
    const p2Badge = document.getElementById('room-p2-ready-badge');
    p2Badge.innerText = '❌ 未準備';
    p2Badge.style.background = '#ef4444';
    p2Badge.style.boxShadow = 'none';
    document.getElementById('room-p2-card').style.borderColor = 'var(--panel-border)';
    document.getElementById('room-p2-card').style.boxShadow = 'none';

    try {
      // Connect and save doc with a 4-second timeout to prevent infinite hangs
      await pvpTimeout(
        roomRef.set(roomData),
        4000,
        "建立對戰房連線超時！請檢查網路連線或重試。"
      );
      
      // Start listening to the room once successfully registered
      this.listenToPvpRoom(code);
    } catch (e) {
      console.error("Create room failed:", e);
      alert("❌ 建立房間失敗，連線中斷！\n錯誤：" + e.message);
      
      // Revert UI lobby on failure
      document.getElementById('multi-room-screen').style.display = 'none';
      document.getElementById('multi-lobby-screen').style.display = 'flex';
      
      this.pvpRoomCode = null;
      this.pvpPlayerId = null;
      this.pvpIsReady = false;
      this.pvpHost = false;
    }
  }

  async joinPvpRoom(code) {
    this.saveData = StorageManager.getSave(); // Defensive reload
    
    if (!firebaseEnabled || !db) {
      alert("❌ 雲端服務未啟用或連線失敗，無法進行連線對戰！\n請確認您的網路連線或稍後再試。");
      return;
    }

    const cleanCode = code.trim();
    if (cleanCode.length !== 4 || isNaN(cleanCode)) {
      alert("❌ 請輸入 4 位數字房間代碼！");
      return;
    }

    sound.playClick();
    
    // Disable join controls with a loading visual
    const joinBtn = document.getElementById('multi-join-btn');
    const origText = joinBtn.innerText;
    joinBtn.disabled = true;
    joinBtn.innerText = "⚔️ 連線中...";

    const roomRef = db.collection('rooms').doc(cleanCode);

    try {
      // Fetch room data with a 4-second timeout to prevent infinite hangs
      const roomSnapshot = await pvpTimeout(
        roomRef.get(),
        4000,
        "連線房間超時！請確認房間代碼正確或網路連線通暢。"
      );

      if (!roomSnapshot.exists) {
        alert("❌ 找不到此房間！請確認代碼是否正確。");
        joinBtn.disabled = false;
        joinBtn.innerText = origText;
        return;
      }

      const roomData = roomSnapshot.data();
      if (roomData.status !== 'waiting') {
        alert("❌ 此房間已經開始對戰或已結束！");
        joinBtn.disabled = false;
        joinBtn.innerText = origText;
        return;
      }

      if (roomData.p2) {
        alert("❌ 此對戰房已滿！");
        joinBtn.disabled = false;
        joinBtn.innerText = origText;
        return;
      }

      this.pvpRoomCode = cleanCode;
      this.pvpPlayerId = 'p2';
      this.pvpIsReady = false;
      this.pvpHost = false;

      const myName = StorageManager.getCurrentProfile();
      const myLevel = this.saveData.starterLevels[this.selectedStarterKey] || 1;
      const myMaxHp = LevelSystem.maxHp(myLevel);

      const p2Data = {
        name: myName,
        starterKey: this.selectedStarterKey,
        starterLv: myLevel,
        hp: myMaxHp,
        maxHp: myMaxHp,
        combo: 0,
        ready: false,
        activeQuestion: null,
        victory: false
      };

      // Write joint guest data with 4s timeout
      await pvpTimeout(
        roomRef.update({ p2: p2Data }),
        4000,
        "登錄參戰資料超時！請確認網路連線。"
      );

      // Re-enable join button for future lobbies
      joinBtn.disabled = false;
      joinBtn.innerText = origText;

      // Update UI displays
      document.getElementById('multi-room-code-display').innerText = cleanCode;
      document.getElementById('multi-lobby-screen').style.display = 'none';
      document.getElementById('multi-room-screen').style.display = 'flex';
      
      // Setup Guest Button UI
      document.getElementById('multi-start-btn').style.display = 'none'; // Guest can't start
      document.getElementById('multi-ready-btn').style.display = 'inline-flex';
      document.getElementById('multi-ready-btn').innerText = "👍 準備就緒！";
      document.getElementById('multi-ready-btn').style.background = 'var(--poke-red)';
      
      // Start listening
      this.listenToPvpRoom(cleanCode);
    } catch (e) {
      console.error("Join room failed:", e);
      alert("❌ 加入房間失敗！錯誤：" + e.message);
      
      // Restore join button
      joinBtn.disabled = false;
      joinBtn.innerText = origText;
    }
  }

  listenToPvpRoom(code) {
    if (this.pvpUnsubscribe) {
      this.pvpUnsubscribe();
    }

    this.pvpUnsubscribe = db.collection('rooms').doc(code).onSnapshot((doc) => {
      if (!doc.exists) {
        // Room was deleted by P1
        if (this.pvpMode || document.getElementById('multi-room-screen').style.display === 'flex') {
          alert("🚪 房主已解散對戰房！已自動返回首頁。");
          this.leavePvpRoom();
        }
        return;
      }

      this.handlePvpRoomUpdate(doc.data());
    }, (error) => {
      console.error("Room snapshot listener error:", error);
    });
  }

  async togglePvpReady() {
    if (!this.pvpRoomCode || this.pvpPlayerId !== 'p2') return;

    sound.playClick();
    this.pvpIsReady = !this.pvpIsReady;
    
    const readyBtn = document.getElementById('multi-ready-btn');
    if (this.pvpIsReady) {
      readyBtn.innerText = "✅ 已準備！";
      readyBtn.style.background = '#22c55e';
    } else {
      readyBtn.innerText = "👍 準備就緒！";
      readyBtn.style.background = 'var(--poke-red)';
    }

    try {
      await db.collection('rooms').doc(this.pvpRoomCode).update({
        'p2.ready': this.pvpIsReady
      });
    } catch (e) {
      console.error("Toggle ready failed:", e);
    }
  }

  async startPvpGame() {
    if (!this.pvpRoomCode || !this.pvpHost) return;

    sound.playClick();
    try {
      await db.collection('rooms').doc(this.pvpRoomCode).update({
        status: 'playing'
      });
    } catch (e) {
      console.error("Start game failed:", e);
      alert("❌ 無法啟動對決：" + e.message);
    }
  }

  async leavePvpRoom() {
    if (this.pvpUnsubscribe) {
      this.pvpUnsubscribe();
      this.pvpUnsubscribe = null;
    }

    const code = this.pvpRoomCode;
    const playerId = this.pvpPlayerId;
    const isHost = this.pvpHost;

    // Reset local state
    this.pvpMode = false;
    this.pvpRoomCode = null;
    this.pvpPlayerId = null;
    this.pvpIsReady = false;
    this.pvpHost = false;
    this.pvpPrevMyHp = null;
    this.pvpPrevOppHp = null;
    this.stopSpeedTicker();
    sound.stopBGM();

    // Reset UI view
    document.getElementById('multi-room-screen').style.display = 'none';
    document.getElementById('multi-lobby-screen').style.display = 'flex';
    this.switchView('starter-select-view');
    this.drawStarterCards();

    // Clean up database doc if still waiting
    if (code && firebaseEnabled && db) {
      try {
        const roomRef = db.collection('rooms').doc(code);
        const snapshot = await roomRef.get();
        if (snapshot.exists) {
          const roomData = snapshot.data();
          if (roomData.status === 'waiting') {
            if (isHost) {
              await roomRef.delete();
            } else {
              await roomRef.update({
                p2: null
              });
            }
          }
        }
      } catch (e) {
        console.warn("Leave cleanup failed:", e);
      }
    }
  }

  handlePvpRoomUpdate(roomData) {
    if (!roomData) return;

    const myId = this.pvpPlayerId;
    const oppId = myId === 'p1' ? 'p2' : 'p1';

    // 1. Lobby Waiting Screen Rendering
    if (roomData.status === 'waiting') {
      // P1 details
      const p1 = roomData.p1;
      const p1EvolvedName = LevelSystem.getName(p1.starterKey, p1.starterLv);
      const p1Rank = LevelSystem.rankFromLevel(p1.starterLv);
      document.getElementById('room-p1-name').innerText = p1.name;
      document.getElementById('room-p1-starter-details').innerText = `${p1EvolvedName} (LV.${p1.starterLv})`;
      document.getElementById('room-p1-avatar').innerHTML = PokemonAssets.getSVG(p1EvolvedName, p1Rank);
      
      const p1Badge = document.getElementById('room-p1-ready-badge');
      p1Badge.innerText = '✅ 已準備';
      p1Badge.style.background = '#22c55e';
      p1Badge.style.boxShadow = '0 0 10px rgba(34, 197, 94, 0.4)';

      // P2 details
      const p2 = roomData.p2;
      const p2Card = document.getElementById('room-p2-card');
      const p2Badge = document.getElementById('room-p2-ready-badge');
      
      if (p2) {
        const p2EvolvedName = LevelSystem.getName(p2.starterKey, p2.starterLv);
        const p2Rank = LevelSystem.rankFromLevel(p2.starterLv);
        document.getElementById('room-p2-name').innerText = p2.name;
        document.getElementById('room-p2-starter-details').innerText = `${p2EvolvedName} (LV.${p2.starterLv})`;
        document.getElementById('room-p2-avatar').innerHTML = PokemonAssets.getSVG(p2EvolvedName, p2Rank);
        
        if (p2.ready) {
          p2Badge.innerText = '✅ 已準備';
          p2Badge.style.background = '#22c55e';
          p2Badge.style.boxShadow = '0 0 10px rgba(34, 197, 94, 0.4)';
          p2Card.style.borderColor = '#22c55e';
          p2Card.style.boxShadow = '0 0 12px rgba(34, 197, 94, 0.15)';
        } else {
          p2Badge.innerText = '❌ 未準備';
          p2Badge.style.background = '#ef4444';
          p2Badge.style.boxShadow = '0 0 10px rgba(239, 68, 68, 0.4)';
          p2Card.style.borderColor = 'var(--panel-border)';
          p2Card.style.boxShadow = 'none';
        }

        // Toggle host start button
        if (this.pvpHost) {
          document.getElementById('multi-start-btn').disabled = !p2.ready;
        }
      } else {
        document.getElementById('room-p2-name').innerText = "等待玩家加入...";
        document.getElementById('room-p2-starter-details').innerText = "等級 --";
        document.getElementById('room-p2-avatar').innerHTML = `
          <svg viewBox="0 0 100 100" style="opacity: 0.2;">
            <circle cx="50" cy="50" r="40" fill="none" stroke="white" stroke-width="2" stroke-dasharray="5,5"/>
            <text x="50" y="55" font-size="12" fill="white" text-anchor="middle" font-weight="800">WAITING</text>
          </svg>
        `;
        p2Badge.innerText = '❌ 未準備';
        p2Badge.style.background = '#ef4444';
        p2Badge.style.boxShadow = 'none';
        p2Card.style.borderColor = 'var(--panel-border)';
        p2Card.style.boxShadow = 'none';

        if (this.pvpHost) {
          document.getElementById('multi-start-btn').disabled = true;
        }
      }
    }

    // 2. Battle Screen Transition
    if (roomData.status === 'playing' && !this.pvpMode) {
      this.pvpMode = true;
      
      const myData = roomData[myId];
      const oppData = roomData[oppId];

      this.playerHp = myData.hp;
      this.maxPlayerHp = myData.maxHp;
      this.enemyHp = oppData.hp;
      this.maxEnemyHp = oppData.maxHp;

      this.pvpPrevMyHp = myData.hp;
      this.pvpPrevOppHp = oppData.hp;

      // Injects SVGs & Names for the fight HUD
      const myEvolvedName = LevelSystem.getName(myData.starterKey, myData.starterLv);
      const myRank = LevelSystem.rankFromLevel(myData.starterLv);
      const myRankClass = `lv-rank-${myRank}`;
      
      const oppEvolvedName = LevelSystem.getName(oppData.starterKey, oppData.starterLv);
      const oppRank = LevelSystem.rankFromLevel(oppData.starterLv);
      const oppRankClass = `lv-rank-${oppRank}`;

      document.getElementById('player-name-label').innerText = myEvolvedName;
      document.getElementById('player-lv-label').className = `lv-label ${myRankClass}`;
      document.getElementById('player-lv-label').innerText = `LV.${myData.starterLv}`;
      document.getElementById('player-avatar-container').innerHTML = PokemonAssets.getSVG(myEvolvedName, myRank);
      
      document.getElementById('enemy-name-label').innerHTML = `${oppData.name}的${oppEvolvedName}`;
      document.getElementById('enemy-lv-label').className = `lv-label ${oppRankClass}`;
      document.getElementById('enemy-lv-label').innerText = `LV.${oppData.starterLv}`;
      document.getElementById('enemy-avatar-container').innerHTML = PokemonAssets.getSVG(oppEvolvedName, oppRank);

      // Hide Poke Ball throw overlay
      document.getElementById('pokeball-capture-shaker').style.display = 'none';
      document.getElementById('enemy-avatar-container').style.opacity = '1';

      // Set difficulty title to online
      const hudVal = document.getElementById('arena-difficulty-val');
      if (hudVal) {
        hudVal.innerHTML = '⚡ 雲端多人連線 PVP 對決 ⚡';
        hudVal.style.color = 'var(--type-electric)';
        hudVal.style.textShadow = '0 0 10px var(--type-electric-glow)';
      }

      this.updateHpBars();
      
      // Stop BGM to make sure battle chiptunes loops
      sound.stopBGM();
      sound.startBGM();
      
      // Switch view and generate first question!
      this.switchView('game-view');
      this.generatePvpQuestion();
    }

    // 3. Match Event Listener (Damage ticks & win/loss checks)
    if (roomData.status === 'playing' && this.pvpMode) {
      const myData = roomData[myId];
      const oppData = roomData[oppId];

      const currentMyHp = myData.hp;
      const currentOppHp = oppData.hp;

      // Detect if we were damaged
      if (this.pvpPrevMyHp !== null && currentMyHp < this.pvpPrevMyHp) {
        const dmg = this.pvpPrevMyHp - currentMyHp;
        const playerPanel = document.getElementById('player-avatar-container');
        playerPanel.classList.add('anim-hit-pvp');
        setTimeout(() => playerPanel.classList.remove('anim-hit-pvp'), 450);
        sound.playEnemyAttack();
        this.spawnFloater(`-${dmg} HP`, true, 'glow-danger');
      }

      // Detect if opponent was damaged
      if (this.pvpPrevOppHp !== null && currentOppHp < this.pvpPrevOppHp) {
        const dmg = this.pvpPrevOppHp - currentOppHp;
        const enemyPanel = document.getElementById('enemy-avatar-container');
        enemyPanel.classList.add('anim-hit-pvp');
        setTimeout(() => enemyPanel.classList.remove('anim-hit-pvp'), 450);
        
        // If we didn't just submit a correct answer, play enemy tackle sound
        if (dmg > 0) {
          this.spawnFloater(`-${dmg} HP`, false);
        }
      }

      // Sync HP values locally
      this.playerHp = currentMyHp;
      this.enemyHp = currentOppHp;
      this.pvpPrevMyHp = currentMyHp;
      this.pvpPrevOppHp = currentOppHp;

      this.updateHpBars();

      // Show opponent combo changes
      const comboCounter = document.getElementById('combo-counter-val');
      if (oppData.combo > 0) {
        document.getElementById('combo-floater-lbl').style.display = 'block';
        // Note: showing my combo takes priority locally, but if ours is 0 show opponent's!
        if (this.combo === 0) {
          comboCounter.innerText = `${oppData.combo} (對手)`;
        }
      }

      // Win/Loss triggers
      if (this.playerHp <= 0) {
        this.stopSpeedTicker();
        db.collection('rooms').doc(this.pvpRoomCode).update({
          status: 'finished',
          winner: oppId
        }).catch(() => {});
        this.endPvpSession(false);
      } else if (this.enemyHp <= 0) {
        this.stopSpeedTicker();
        db.collection('rooms').doc(this.pvpRoomCode).update({
          status: 'finished',
          winner: myId
        }).catch(() => {});
        this.endPvpSession(true);
      }
    }

    // 4. Force End Check (if P1 deletes room during gameplay)
    if (roomData.status === 'finished' && this.pvpMode) {
      const isWinner = roomData.winner === myId;
      this.endPvpSession(isWinner);
    }
  }

  generatePvpQuestion() {
    this.answeredThisQuestion = false;
    this.questionStartTime = Date.now();

    // Reset button layouts
    for (let i = 0; i < 4; i++) {
      document.getElementById(`poke-ans-btn-${i}`).className = 'btn-answer';
    }

    // Standard multipliers
    let multipliers = [2, 3, 4, 5, 6, 7, 8, 9];
    const rangeType = this.saveData.questionRangeType || 'standard';
    
    if (rangeType === 'basic') {
      multipliers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    } else if (rangeType === 'extended') {
      multipliers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    } else if (rangeType === 'mega') {
      multipliers = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
    } else if (rangeType === 'custom') {
      multipliers = this.saveData.customMultipliers || [2, 3, 4, 5, 6, 7, 8, 9];
      if (multipliers.length < 2) multipliers = [2, 3, 4, 5, 6, 7, 8, 9];
    }

    // Pick random question from list
    const n1 = multipliers[Math.floor(Math.random() * multipliers.length)];
    const n2 = multipliers[Math.floor(Math.random() * multipliers.length)];

    this.num1 = n1;
    this.num2 = n2;
    this.correctAnswer = n1 * n2;

    const optionsSet = new Set();
    optionsSet.add(this.correctAnswer);

    while (optionsSet.size < 4) {
      const distractors = [
        n1 * (n2 + (Math.random() > 0.5 ? 1 : -1)),
        (n1 + (Math.random() > 0.5 ? 1 : -1)) * n2,
        this.correctAnswer + (Math.floor(Math.random() * 8) + 1) * (Math.random() > 0.5 ? 1 : -1),
        multipliers[Math.floor(Math.random() * multipliers.length)] * multipliers[Math.floor(Math.random() * multipliers.length)]
      ];
      const val = Math.max(1, distractors[Math.floor(Math.random() * distractors.length)]);
      if (val !== this.correctAnswer && val <= 400) {
        optionsSet.add(val);
      }
    }

    this.options = Array.from(optionsSet).sort((a, b) => a - b);

    // Update HTML Formula
    document.getElementById('q-val-1').innerText = this.num1;
    document.getElementById('q-val-2').innerText = this.num2;
    document.getElementById('q-val-ans').innerText = '?';

    for (let i = 0; i < 4; i++) {
      document.getElementById(`poke-ans-btn-${i}`).innerText = this.options[i];
    }

    // PVP Dynamic Speed Timer (Master difficulty has shorter times)
    const diff = this.saveData.difficulty || 'medium';
    let timeLimit = 4.0;
    if (diff === 'easy') timeLimit = 6.0;
    else if (diff === 'hard') timeLimit = 3.0;
    else if (diff === 'master') timeLimit = 2.0;

    this.maxSpeedTime = timeLimit;
    this.speedTimeLeft = timeLimit;

    // Sync activeQuestion to Firestore so opponent knows what we are answering
    if (this.pvpRoomCode && firebaseEnabled && db) {
      db.collection('rooms').doc(this.pvpRoomCode).update({
        [`${this.pvpPlayerId}.activeQuestion`]: {
          n1: this.num1,
          n2: this.num2,
          ans: this.correctAnswer
        }
      }).catch(() => {});
    }

    this.startSpeedTicker();
  }

  async endPvpSession(victory) {
    this.stopSpeedTicker();
    sound.stopBGM();

    const roomCode = this.pvpRoomCode;
    const isWinner = victory;

    // Unsubscribe from live updates
    if (this.pvpUnsubscribe) {
      this.pvpUnsubscribe();
      this.pvpUnsubscribe = null;
    }

    this.pvpMode = false;
    this.pvpRoomCode = null;
    this.pvpPrevMyHp = null;
    this.pvpPrevOppHp = null;

    // Load fresh profile details
    this.saveData = StorageManager.getSave();

    const emojiEl = document.getElementById('res-emoji');
    const titleEl = document.getElementById('res-title');
    const msgEl = document.getElementById('res-message');
    const expValEl = document.getElementById('res-exp-val');
    const comboValEl = document.getElementById('res-combo-val');
    const svgHolder = document.getElementById('res-pokemon-svg-holder');

    comboValEl.innerText = `${this.maxCombo} Combo`;
    
    const sk = this.selectedStarterKey;
    const myLevel = this.saveData.starterLevels[sk] || 1;
    const evolvedName = LevelSystem.getName(sk, myLevel);
    svgHolder.innerHTML = PokemonAssets.getSVG(evolvedName, LevelSystem.rankFromLevel(myLevel));

    if (isWinner) {
      sound.playCaptureSuccess();
      if (typeof particles !== 'undefined' && particles.spawnBurst) {
        particles.spawnBurst(window.innerWidth / 2, window.innerHeight / 2, 'electric');
      }

      emojiEl.innerText = '👑';
      titleEl.innerText = `PVP 決鬥勝利！`;
      msgEl.innerText = `太震撼了！您完美的乘法極速運算，徹底擊敗了對手的精靈，贏得了訓練家大對決的最高榮譽！`;

      // Big EXP reward for winning
      const baseYield = 250;
      const gainedExp = LevelSystem.calcBattleExp(baseYield, this.saveData.difficulty || 'medium', this.maxCombo, false, false);
      expValEl.innerText = `+${gainedExp} EXP (勝者加成)`;

      const lvBefore = this.saveData.starterLevels[sk];
      this.saveData.starterExps[sk] = (this.saveData.starterExps[sk] || 0) + gainedExp;

      const maxTotalExp = LevelSystem.expForLevel(LevelSystem.MAX_LEVEL);
      if (this.saveData.starterExps[sk] > maxTotalExp) this.saveData.starterExps[sk] = maxTotalExp;

      const lvAfter = LevelSystem.levelFromExp(this.saveData.starterExps[sk]);
      this.saveData.starterLevels[sk] = lvAfter;

      StorageManager.unlockAchievement('first_capture'); // Unlock general badge
      StorageManager.save(this.saveData);

      // Level evolution ceremony check
      if (lvAfter > lvBefore) {
        if (LevelSystem.isEvoLevel(lvAfter)) {
          setTimeout(() => this.triggerEvolutionProcess(lvBefore, lvAfter), 1000);
          return;
        } else {
          this._pendingLevelUp = { from: lvBefore, to: lvAfter };
        }
      }
    } else {
      sound.playDefeat();
      emojiEl.innerText = '💀';
      titleEl.innerText = `PVP 決鬥敗北...`;
      msgEl.innerText = `對手的答題速度與準確度更勝一籌！我方的精靈精力耗盡而倒下了。勝敗乃兵家常事，快整隊再度發起挑戰吧！`;

      // Comfort EXP for trying
      const baseYield = 80;
      const gainedExp = LevelSystem.calcBattleExp(baseYield, this.saveData.difficulty || 'medium', this.maxCombo, false, false);
      expValEl.innerText = `+${gainedExp} EXP (安慰獎勵)`;

      const lvBefore = this.saveData.starterLevels[sk];
      this.saveData.starterExps[sk] = (this.saveData.starterExps[sk] || 0) + gainedExp;

      const maxTotalExp = LevelSystem.expForLevel(LevelSystem.MAX_LEVEL);
      if (this.saveData.starterExps[sk] > maxTotalExp) this.saveData.starterExps[sk] = maxTotalExp;

      const lvAfter = LevelSystem.levelFromExp(this.saveData.starterExps[sk]);
      this.saveData.starterLevels[sk] = lvAfter;
      StorageManager.save(this.saveData);

      if (lvAfter > lvBefore) {
        if (LevelSystem.isEvoLevel(lvAfter)) {
          setTimeout(() => this.triggerEvolutionProcess(lvBefore, lvAfter), 1000);
          return;
        } else {
          this._pendingLevelUp = { from: lvBefore, to: lvAfter };
        }
      }
    }

    this.switchView('result-view');

    // Clean up room in Firestore (delete document to save space)
    if (roomCode && firebaseEnabled && db && this.pvpHost) {
      setTimeout(() => {
        db.collection('rooms').doc(roomCode).delete().catch(() => {});
      }, 5000);
    }
  }
}

// Start game manager when DOM finishes loading
window.addEventListener('DOMContentLoaded', () => {
  window.gameEngine = new GameManager();
});
