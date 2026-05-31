// ===== DATA =====
const ABILITIES = [
  { key:'str', name:'Strength',     icon:'⚔' },
  { key:'dex', name:'Dexterity',    icon:'🏹' },
  { key:'con', name:'Constitution', icon:'🛡' },
  { key:'int', name:'Intelligence', icon:'📖' },
  { key:'wis', name:'Wisdom',       icon:'👁' },
  { key:'cha', name:'Charisma',     icon:'👑' },
];
const scores = { str:10, dex:10, con:10, int:10, wis:10, cha:10 };
const saveProficiency = { str:false, dex:false, con:true, int:false, wis:false, cha:true };

const SKILLS = [
  { name:'Acrobatics',       ability:'dex' },
  { name:'Animal Handling',  ability:'wis' },
  { name:'Arcana',           ability:'int' },
  { name:'Athletics',        ability:'str' },
  { name:'Deception',        ability:'cha' },
  { name:'History',          ability:'int' },
  { name:'Insight',          ability:'wis' },
  { name:'Intimidation',     ability:'cha' },
  { name:'Investigation',    ability:'int' },
  { name:'Medicine',         ability:'wis' },
  { name:'Nature',           ability:'int' },
  { name:'Perception',       ability:'wis' },
  { name:'Performance',      ability:'cha' },
  { name:'Persuasion',       ability:'cha' },
  { name:'Religion',         ability:'int' },
  { name:'Sleight of Hand',  ability:'dex' },
  { name:'Stealth',          ability:'dex' },
  { name:'Survival',         ability:'wis' },
];
const skillProf = {};  // 0=none 1=proficient 2=expert
SKILLS.forEach(s => skillProf[s.name] = 0);
// Defaults from class
['Deception','Intimidation','Performance','Persuasion'].forEach(s => skillProf[s] = 1);

const TALISMANS = [
  { num:'I',   name:'Seal of Command',       desc:'Your word brands. Obedience is destiny.' },
  { num:'II',  name:'Talisman of Chains',    desc:'Bind will to will. Break what cannot be bent.' },
  { num:'III', name:'Echo of the Damned',    desc:'Their screams amplify your voice.' },
  { num:'IV',  name:'Veil of Infernal Presence', desc:'You are not seen. You are felt.' },
  { num:'V',   name:'Soulflame Signet',      desc:'Channel your soul. Let it burn through their resistance.' },
  { num:'VI',  name:"Conduit's Crest",       desc:'You are the bridge. They are the cost.' },
];
const talismanActive = [false,false,false,false,false,false];

const CONDITIONS = [
  'Blinded','Charmed','Deafened','Frightened','Grappled','Incapacitated',
  'Invisible','Paralyzed','Petrified','Poisoned','Restrained','Stunned'
];
const conditionState = {};
CONDITIONS.forEach(c => conditionState[c] = false);

// Spell slots by level (rows 1-9, cols 1st-9th)
const SLOT_TABLE = [
  [2,0,0,0,0,0,0,0,0],
  [3,0,0,0,0,0,0,0,0],
  [4,2,0,0,0,0,0,0,0],
  [4,3,0,0,0,0,0,0,0],
  [4,3,2,0,0,0,0,0,0],
  [4,3,3,0,0,0,0,0,0],
  [4,3,3,1,0,0,0,0,0],
  [4,3,3,2,0,0,0,0,0],
  [4,3,3,3,1,0,0,0,0],
];
const slotUsed = Array.from({length:9}, (_,r)=> Array(9).fill(false));
const deathSaves = { successes:[false,false,false], failures:[false,false,false] };
const concState = [false,false,false,false,false];

let profBonus = 2;

// ===== HELPERS =====
function mod(score) { return Math.floor((score-10)/2); }
function fmt(n) { return n>=0 ? '+'+n : ''+n; }

function getProfBonus() {
  const lvl = parseInt(document.getElementById('char-level')?.value)||1;
  if(lvl<5) return 2;
  if(lvl<9) return 3;
  if(lvl<13) return 4;
  if(lvl<17) return 5;
  return 6;
}

// ===== RENDER ABILITIES =====
function renderAbilities() {
  const el = document.getElementById('abilities');
  el.innerHTML = '';
  ABILITIES.forEach(a => {
    const row = document.createElement('div');
    row.className = 'ability-row';
    const m = mod(scores[a.key]);
    row.innerHTML = `
      <span class="ability-name">${a.name}</span>
      <input class="ability-score" id="score-${a.key}" type="number" value="${scores[a.key]}" min="1" max="30"
        oninput="updateScore('${a.key}', this.value)"/>
      <div class="ability-mod" id="mod-${a.key}">${fmt(m)}</div>
    `;
    el.appendChild(row);
  });
}

function updateScore(key, val) {
  scores[key] = parseInt(val)||10;
  document.getElementById('mod-'+key).textContent = fmt(mod(scores[key]));
  recalcAll();
}

// ===== SAVING THROWS =====
function renderSavingThrows() {
  const el = document.getElementById('saving-throws');
  el.innerHTML = '';
  ABILITIES.forEach(a => {
    const prof = saveProficiency[a.key];
    const pb = getProfBonus();
    const total = mod(scores[a.key]) + (prof ? pb : 0);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;margin-bottom:3px;';
    row.innerHTML = `
      <div class="save-dot ${prof?'active':''}" onclick="toggleSaveProf('${a.key}', this)" title="Toggle proficiency"></div>
      <span style="font-size:10px;color:var(--text-dim);flex:1;">${a.name}</span>
      <span style="font-family:'Cinzel',serif;font-size:11px;color:var(--parchment-light);">${fmt(total)}</span>
    `;
    el.appendChild(row);
  });
}

function toggleSaveProf(key, dot) {
  saveProficiency[key] = !saveProficiency[key];
  dot.classList.toggle('active', saveProficiency[key]);
  renderSavingThrows();
}

// ===== SKILLS =====
function renderSkills() {
  const el = document.getElementById('skills-list');
  el.innerHTML = '';
  const pb = getProfBonus();
  SKILLS.forEach(s => {
    const prof = skillProf[s.name];
    const bonus = mod(scores[s.ability]) + (prof===2 ? pb*2 : prof===1 ? pb : 0);
    const row = document.createElement('div');
    row.className = 'skill-row';
    row.innerHTML = `
      <div class="skill-dot ${prof===1?'active':''} ${prof===2?'expert':''}"
        onclick="cycleSkill('${s.name}', this)"></div>
      <span class="skill-name">${s.name} <span style="font-size:9px;opacity:0.5;">(${s.ability.toUpperCase()})</span></span>
      <span class="skill-bonus">${fmt(bonus)}</span>
    `;
    el.appendChild(row);
  });
}

function cycleSkill(name, dot) {
  skillProf[name] = (skillProf[name] + 1) % 3;
  const p = skillProf[name];
  dot.classList.toggle('active', p===1);
  dot.classList.toggle('expert', p===2);
  renderSkills();
}

// ===== TALISMANS =====
function renderTalismans() {
  const el = document.getElementById('talismans');
  el.innerHTML = '';
  TALISMANS.forEach((t,i) => {
    const card = document.createElement('div');
    card.className = 'talisman-card';
    card.innerHTML = `
      <div class="talisman-num">${t.num}</div>
      <div class="talisman-name">${t.name}</div>
      <div class="talisman-desc">${t.desc}</div>
      <div class="talisman-active-dot ${talismanActive[i]?'active':''}"
        onclick="toggleTalisman(${i}, this)" title="Toggle active"></div>
    `;
    el.appendChild(card);
  });
}

function toggleTalisman(i, dot) {
  talismanActive[i] = !talismanActive[i];
  dot.classList.toggle('active', talismanActive[i]);
}

// ===== SPELL SLOTS =====
function renderSpellTable() {
  const body = document.getElementById('spell-body');
  body.innerHTML = '';
  SLOT_TABLE.forEach((row, r) => {
    const tr = document.createElement('tr');
    let cells = `<td class="spell-lvl">${r+1}</td>`;
    row.forEach((slots, c) => {
      let pips = '';
      if(slots > 0) {
        pips = '<div class="slot-pips">';
        for(let p=0; p<slots; p++) {
          pips += `<div class="slot-pip ${slotUsed[r][c*0+p]?'used':''}"
            onclick="toggleSlot(${r},${c},${p},this)"></div>`;
        }
        pips += '</div>';
      }
      cells += `<td>${pips}</td>`;
    });
    tr.innerHTML = cells;
    body.appendChild(tr);
  });
}

// Simplified slot tracking per level
const slotUsedByLevel = Array.from({length:9}, ()=>[]);

function toggleSlot(row, col, pip, el) {
  el.classList.toggle('used');
}

// ===== DEATH SAVES =====
function renderDeathSaves() {
  const el = document.getElementById('death-saves');
  el.innerHTML = `
    <div class="saves-line">
      <span class="saves-line-label">Successes</span>
      <div style="display:flex;gap:5px;">
        ${[0,1,2].map(i=>`<div class="death-pip ${deathSaves.successes[i]?'success-active':''}"
          onclick="toggleDeath('successes',${i},this)"></div>`).join('')}
      </div>
    </div>
    <div class="saves-line">
      <span class="saves-line-label">Failures</span>
      <div style="display:flex;gap:5px;">
        ${[0,1,2].map(i=>`<div class="death-pip ${deathSaves.failures[i]?'fail-active':''}"
          onclick="toggleDeath('failures',${i},this)"></div>`).join('')}
      </div>
    </div>
  `;
}

function toggleDeath(type, idx, el) {
  deathSaves[type][idx] = !deathSaves[type][idx];
  const cls = type==='successes' ? 'success-active' : 'fail-active';
  el.classList.toggle(cls, deathSaves[type][idx]);
}

// ===== CONCENTRATION =====
function toggleConc(i) {
  concState[i] = !concState[i];
  document.querySelectorAll('.skull-pip')[i].classList.toggle('active', concState[i]);
}

// ===== CONDITIONS =====
function renderConditions() {
  const el = document.getElementById('conditions');
  el.innerHTML = '';
  CONDITIONS.forEach(c => {
    const row = document.createElement('div');
    row.className = 'condition-row';
    row.onclick = () => toggleCondition(c, row);
    row.innerHTML = `
      <div class="condition-check ${conditionState[c]?'active':''}"></div>
      <span class="condition-name ${conditionState[c]?'active':''}">${c}</span>
    `;
    el.appendChild(row);
  });
}

function toggleCondition(name, row) {
  conditionState[name] = !conditionState[name];
  row.querySelector('.condition-check').classList.toggle('active', conditionState[name]);
  row.querySelector('.condition-name').classList.toggle('active', conditionState[name]);
}

// ===== WEAPONS =====
const weapons = [];

function showWeaponForm() {
  document.getElementById('weapon-form').style.display = 'block';
  document.getElementById('add-weapon-btn').style.display = 'none';
  document.getElementById('w-name').focus();
}
function cancelWeapon() {
  document.getElementById('weapon-form').style.display = 'none';
  document.getElementById('add-weapon-btn').style.display = 'block';
  clearWeaponForm();
}
function clearWeaponForm() {
  ['w-name','w-dice','w-type'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('w-bonus').value = '';
  document.getElementById('w-ability').value = 'str';
}
function saveWeapon() {
  const name = document.getElementById('w-name').value.trim() || 'Weapon';
  const ability = document.getElementById('w-ability').value;
  const dice = document.getElementById('w-dice').value.trim() || '1d6';
  const bonus = parseInt(document.getElementById('w-bonus').value) || 0;
  const type = document.getElementById('w-type').value.trim() || '—';
  weapons.push({ name, ability, dice, bonus, type });
  cancelWeapon();
  renderWeapons();
}
function removeWeapon(i) {
  weapons.splice(i, 1);
  renderWeapons();
}
function renderWeapons() {
  const el = document.getElementById('weapon-list');
  el.innerHTML = '';
  const pb = getProfBonus();
  weapons.forEach((w, i) => {
    const abilMod = mod(scores[w.ability]);
    const atk = abilMod + pb + (w.bonus || 0);
    const dmgMod = abilMod + (w.bonus || 0);
    const dmgStr = dmgMod === 0 ? w.dice : `${w.dice}${dmgMod>=0?'+':''}${dmgMod}`;
    const card = document.createElement('div');
    card.style.cssText = 'background:var(--surface2);border:1px solid var(--border);padding:6px 8px;position:relative;';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
        <span style="font-family:'Cinzel',serif;font-size:11px;color:var(--parchment-light);letter-spacing:0.05em;">${w.name}</span>
        <button onclick="removeWeapon(${i})" style="background:transparent;border:none;color:var(--red);font-size:13px;cursor:pointer;padding:0 0 0 8px;line-height:1;" title="Remove">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;">
        <div class="stat-box" style="padding:4px;">
          <div class="stat-box-label">Atk</div>
          <div style="font-family:'Cinzel',serif;font-size:14px;color:var(--gold);">${fmt(atk)}</div>
        </div>
        <div class="stat-box" style="padding:4px;">
          <div class="stat-box-label">Damage</div>
          <div style="font-family:'Cinzel',serif;font-size:12px;color:var(--parchment-light);">${dmgStr}</div>
        </div>
        <div class="stat-box" style="padding:4px;">
          <div class="stat-box-label">Type</div>
          <div style="font-size:11px;color:var(--text-dim);padding-top:2px;">${w.type}</div>
        </div>
      </div>
    `;
    el.appendChild(card);
  });
}

// ===== RECALC ALL =====
function recalcAll() {
  profBonus = getProfBonus();
  document.getElementById('prof-display').textContent = fmt(profBonus);
  const initVal = mod(scores.dex);
  document.getElementById('init-display').textContent = fmt(initVal);
  renderWeapons();
  renderSavingThrows();
  renderSkills();
}

// Level input (add to identity)
function buildLevelField() {
  const identity = document.querySelector('.panel');
  const lvlRow = document.createElement('div');
  lvlRow.className = 'field-row';
  lvlRow.innerHTML = `<span class="field-label">Level</span>
    <input class="field-input" id="char-level" type="number" value="1" min="1" max="20"
      oninput="recalcAll()" style="font-family:'Cinzel',serif;font-size:14px;font-weight:600;color:var(--gold);"/>`;
  identity.insertBefore(lvlRow, identity.querySelector('hr'));
}

// ===== PORTRAIT =====
function loadPortrait(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = document.getElementById('portrait-img');
    img.src = ev.target.result;
    img.style.display = 'block';
    document.getElementById('portrait-placeholder').style.display = 'none';
    document.getElementById('portrait-remove').style.display = 'block';
  };
  reader.readAsDataURL(file);
}
function removePortrait(e) {
  e.stopPropagation();
  document.getElementById('portrait-img').style.display = 'none';
  document.getElementById('portrait-img').src = '';
  document.getElementById('portrait-placeholder').style.display = 'block';
  document.getElementById('portrait-remove').style.display = 'none';
  document.getElementById('portrait-upload').value = '';
}
//===== Save/Load =====
function saveCharacter() {
  const data = {
    //Missing the name and other identity fields
    name: document.getElementById('char-name').value,
    titles: document.getElementById('char-titles').value,
    race: document.getElementById('char-race').value,
    class: document.getElementById('char-class').value,
    bg: document.getElementById('char-bg').value,
    align: document.getElementById('char-align').value,
    xp: document.getElementById('char-xp').value,

    scores,
    saveProficiency,
    skillProf,
    talismanActive,
    conditionState,
    slotUsed,
    deathSaves,
    concState,
    weapons,
  };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'infernal-conduit-character.json';
  a.click();
  URL.revokeObjectURL(url);
}

function loadCharacter(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      //adding the identity fields here, but they aren't currently rendered anywhere
      document.getElementById('char-name').value = '';
      document.getElementById('char-titles').value = '';
      document.getElementById('char-race').value = '';
      document.getElementById('char-class').value = '';
      document.getElementById('char-bg').value = '';
      document.getElementById('char-align').value = '';
      document.getElementById('char-xp').value = '';
      const data = JSON.parse(ev.target.result);
      Object.assign(scores, data.scores);
      Object.assign(saveProficiency, data.saveProficiency);
      Object.assign(skillProf, data.skillProf);
      Object.assign(talismanActive, data.talismanActive);
      Object.assign(conditionState, data.conditionState);
      Object.assign(slotUsed, data.slotUsed);
      Object.assign(deathSaves, data.deathSaves);
      Object.assign(concState, data.concState);
      weapons.splice(0, weapons.length, ...data.weapons);
      document.getElementById('char-name').value = data.name || '';
      document.getElementById('char-titles').value = data.titles || '';
      document.getElementById('char-race').value = data.race || '';
      document.getElementById('char-class').value = data.class || '';
      document.getElementById('char-bg').value = data.bg || '';
      document.getElementById('char-align').value = data.align || '';
      document.getElementById('char-xp').value = data.xp || '';
      renderAbilities();
      recalcAll();
      renderTalismans();
      renderConditions();
      renderSpellTable();
      renderDeathSaves();
      renderWeapons();
    } catch (err) {
      alert('Failed to load character: ' + err.message);
    }
  };
  reader.readAsText(file);
} 

// ===== INIT =====
renderAbilities();
buildLevelField();
renderTalismans();
renderSpellTable();
renderDeathSaves();
renderConditions();
renderWeapons();
recalcAll();
loadCharacter({ target: { files: [] } });

