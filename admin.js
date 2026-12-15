// Admin-Menü (nur für dich): Geld geben, alles freischalten, Gratis-Spielen, Turbo, Teleport,
// Party, Spielstand löschen.
//
// So geht's auf:  Strg + Shift + A  ·  Adresse mit #admin am Ende (…/Arcade/#admin)
//                 ·  Handy: 5× schnell auf den Namen „NEON ALLEY“ im Startbildschirm tippen
// Dann die PIN eingeben. Start-PIN: 2580 (im Menü unter „PIN ändern“ austauschen).
//
// Wichtig: Das Menü ändert nur den Spielstand in DIESEM Browser. Es gibt keinen Server –
// jeder Besucher hat seinen eigenen Spielstand, den du nicht sehen oder ändern kannst.

const DEFAULT_PIN = '2580';

// kleine Prüfsumme, damit die PIN nicht im Klartext gespeichert wird (kein echter Schutz –
// wer sich auskennt, kann im Browser sowieso alles ändern)
function hashPin(pin) {
  let h = 2166136261;
  for (const ch of 'arcade:' + pin) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16);
}

export function setupAdmin(api) {
  const pinKey = 'arcade-admin-pin';
  const storedHash = () => localStorage.getItem(pinKey) || hashPin(DEFAULT_PIN);
  let unlocked = sessionStorage.getItem('arcade-admin-ok') === '1';

  // ---------- Fenster bauen ----------
  const el = document.createElement('div');
  el.id = 'admin';
  el.className = 'hidden';
  el.innerHTML = `
    <div class="admin-box">
      <div class="admin-head"><span>🛠 ADMIN</span><button data-a="close" aria-label="Schließen">✕</button></div>
      <div class="admin-pin">
        <p>PIN eingeben</p>
        <input type="password" inputmode="numeric" autocomplete="off" maxlength="12">
        <button data-a="login">Öffnen</button>
        <p class="admin-err"></p>
      </div>
      <div class="admin-body">
        <h3>💰 Geld</h3>
        <div class="row">
          <button data-a="coins" data-n="10">+10 🪙</button>
          <button data-a="coins" data-n="100">+100 🪙</button>
          <button data-a="tickets" data-n="100">+100 🎟</button>
          <button data-a="zero">🪙 auf 0</button>
        </div>
        <h3>⚙️ Schalter</h3>
        <div class="row">
          <button data-a="free" class="toggle">🎮 Gratis spielen</button>
          <button data-a="turbo" class="toggle">⚡ Turbo laufen</button>
        </div>
        <h3>🎁 Sachen</h3>
        <div class="row">
          <button data-a="unlock">🔓 Alles freischalten</button>
          <button data-a="party">🎉 Party starten</button>
          <button data-a="status">🪪 Status ansehen</button>
        </div>
        <h3>📍 Teleport</h3>
        <div class="row tp"></div>
        <h3>🧹 Sonstiges</h3>
        <div class="row">
          <button data-a="pin">🔑 PIN ändern</button>
          <button data-a="lock">🔒 Abmelden</button>
          <button data-a="reset" class="danger">🗑 Spielstand löschen</button>
        </div>
        <p class="admin-note">Gilt nur für den Spielstand in diesem Browser.</p>
      </div>
    </div>`;
  document.body.appendChild(el);
  const input = el.querySelector('input');
  const err = el.querySelector('.admin-err');
  const tp = el.querySelector('.tp');

  function render() {
    el.classList.toggle('locked', !unlocked);
    const f = api.flags();
    el.querySelector('[data-a="free"]').classList.toggle('on', !!f.free);
    el.querySelector('[data-a="turbo"]').classList.toggle('on', !!f.turbo);
    tp.innerHTML = '';
    for (const t of api.targets()) {
      const b = document.createElement('button');
      b.textContent = t.name;
      b.addEventListener('click', () => { close(); api.teleport(t); });
      tp.appendChild(b);
    }
  }

  function open() {
    if (api.busy()) return;          // nicht mitten im Spiel
    api.pause();
    render();
    el.classList.remove('hidden');
    if (!unlocked) { input.value = ''; err.textContent = ''; setTimeout(() => input.focus(), 50); }
  }
  function close() {
    el.classList.add('hidden');
    input.blur();
  }

  function login() {
    if (hashPin(input.value.trim()) === storedHash()) {
      unlocked = true;
      sessionStorage.setItem('arcade-admin-ok', '1');
      render();
    } else {
      err.textContent = 'Falsche PIN';
      input.value = '';
      input.focus();
    }
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a;
    const n = Number(b.dataset.n);
    switch (a) {
      case 'close': close(); break;
      case 'login': login(); break;
      case 'coins': api.giveCoins(n); break;
      case 'tickets': api.giveTickets(n); break;
      case 'zero': api.setCoins(0); break;
      case 'free': api.setFlag('free', !api.flags().free); render(); break;
      case 'turbo': api.setFlag('turbo', !api.flags().turbo); render(); break;
      case 'unlock': api.unlockAll(); break;
      case 'party': close(); api.resume(); api.party(); break;
      case 'status': close(); api.status(); break;
      case 'pin': {
        const p = prompt('Neue PIN (mindestens 4 Zeichen):');
        if (p && p.trim().length >= 4) { localStorage.setItem(pinKey, hashPin(p.trim())); api.toast('🔑 PIN geändert'); }
        else if (p !== null) alert('Zu kurz – PIN bleibt gleich.');
        break;
      }
      case 'lock':
        unlocked = false;
        sessionStorage.removeItem('arcade-admin-ok');
        close();
        break;
      case 'reset':
        if (confirm('Wirklich ALLES löschen? Münzen, Tickets, Highscores, Klamotten, Sammlung …')) api.reset();
        break;
    }
  });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') login();
    if (e.key === 'Escape') close();
  });

  // ---------- Wege, das Menü zu öffnen ----------
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyA') { e.preventDefault(); open(); }
    if (e.key === 'Escape' && !el.classList.contains('hidden')) close();
  });
  if (location.hash === '#admin') setTimeout(open, 300);
  window.addEventListener('hashchange', () => { if (location.hash === '#admin') open(); });
  // Handy: 5× schnell aufs Logo tippen
  const logo = document.querySelector('#start h1');
  let taps = [];
  logo?.addEventListener('click', () => {
    const now = performance.now();
    taps = taps.filter((t) => now - t < 3000);
    taps.push(now);
    if (taps.length >= 5) { taps = []; open(); }
  });

  return { open, close };
}
