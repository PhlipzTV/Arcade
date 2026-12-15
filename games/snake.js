// SNAKE – Pfeiltasten oder WASD.
// Jedes Spiel exportiert start(canvas, { color, best, sound }) und gibt eine Stopp-Funktion zurück.

export function start(canvas, { color, best, sound, tickets, pay }) {
  const g = canvas.getContext('2d');
  const N = 20;                 // Felder pro Reihe
  const S = canvas.width / N;   // Größe eines Feldes in Pixeln
  const FONT = '"Press Start 2P", monospace';

  let snake, dir, nextDir, food, score, state; // state: 'ready' | 'play' | 'over'

  const DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  };

  function reset() {
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    score = 0;
    food = spawnFood();
    state = 'ready';
    draw();
  }

  function spawnFood() {
    if (snake.length >= N * N) return { x: -1, y: -1 }; // Feld voll – kein Platz mehr
    let p;
    do {
      p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) };
    } while (snake.some((s) => s.x === p.x && s.y === p.y));
    return p;
  }

  function onKey(e) {
    if (DIRS[e.code]) {
      e.preventDefault();
      const [x, y] = DIRS[e.code];
      // nicht direkt umdrehen
      if (x !== -dir.x || y !== -dir.y) nextDir = { x, y };
      if (state === 'ready') begin();
    } else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state === 'over') reset();
      else if (state === 'ready') begin();
    }
  }

  // Münze einwerfen (pay() kommt von main.js – ohne Münze kein Start)
  function begin() {
    if (pay && !pay()) return;
    state = 'play';
  }

  function tick() {
    if (state !== 'play') return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    const hitWall = head.x < 0 || head.y < 0 || head.x >= N || head.y >= N;
    const hitSelf = snake.some((s) => s.x === head.x && s.y === head.y);
    if (hitWall || hitSelf) {
      state = 'over';
      sound(110, 0.4, 'sawtooth');
      const b = best.get();
      if (b === null || score > b) best.set(score);
      if (score > 0) tickets?.(score);   // 1 Ticket pro Futter
      draw();
      return;
    }

    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score++;
      sound(660 + score * 20, 0.06);
      food = spawnFood();
    } else {
      snake.pop();
    }
    draw();
  }

  function centerText(text, size, y, fill = '#fff') {
    g.font = `${size}px ${FONT}`;
    g.textAlign = 'center';
    g.fillStyle = fill;
    g.fillText(text, canvas.width / 2, y);
  }

  function draw() {
    // Hintergrund + Raster
    g.fillStyle = '#05020a';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let i = 1; i < N; i++) {
      g.beginPath(); g.moveTo(i * S, 0); g.lineTo(i * S, canvas.height); g.stroke();
      g.beginPath(); g.moveTo(0, i * S); g.lineTo(canvas.width, i * S); g.stroke();
    }

    // Futter
    g.shadowBlur = 15;
    g.shadowColor = '#ff2bd6';
    g.fillStyle = '#ff2bd6';
    g.fillRect(food.x * S + 4, food.y * S + 4, S - 8, S - 8);

    // Schlange
    g.shadowColor = color;
    g.fillStyle = color;
    snake.forEach((s) => g.fillRect(s.x * S + 1, s.y * S + 1, S - 2, S - 2));
    g.shadowBlur = 0;

    // Punkte
    g.font = `14px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.fillText(`SCORE ${score}`, 12, 28);

    if (state === 'ready') {
      centerText('ARROWS / WASD', 14, canvas.height / 2 + 60, '#ffe600');
    }
    if (state === 'over') {
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(0, 0, canvas.width, canvas.height);
      centerText('GAME OVER', 30, canvas.height / 2 - 10, '#ff2bd6');
      centerText(`SCORE ${score}`, 14, canvas.height / 2 + 30);
      centerText('SPACE = RETRY', 12, canvas.height / 2 + 70, '#ffe600');
    }
  }

  window.addEventListener('keydown', onKey);
  const timer = setInterval(tick, 110);
  reset();

  return () => {
    clearInterval(timer);
    window.removeEventListener('keydown', onKey);
  };
}
