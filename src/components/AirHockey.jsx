import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

// Table geometry in SVG units (viewBox 240 × 140).
const WIDTH = 240;
const HEIGHT = 140;
const WALL = { left: 24, right: 216, top: 24, bottom: 116 };
const GOAL = { top: 52, bottom: 88 };
const HIT_DISTANCE = 16; // puck radius 6 + mallet radius 10
const MAX_SPEED = 6.5;
const SERVE_SPEED = 3.4;
const KEY_STEP = 9;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const toward = (mallet, x, y, speed) => {
  const dx = x - mallet.x;
  const dy = y - mallet.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= speed) {
    mallet.x = x;
    mallet.y = y;
  } else {
    mallet.x += (dx / distance) * speed;
    mallet.y += (dy / distance) * speed;
  }
};

export const createTable = () => ({
  puck: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0 },
  you: { x: 40, y: HEIGHT / 2 },
  fpga: { x: 200, y: HEIGHT / 2 },
});

/**
 * Advances the table by one frame. `target` is where the player is steering their mallet
 * (null lets it drift home). Returns 'you' or 'fpga' when that side scores, 'stopped' when
 * the puck has come to rest, otherwise null.
 */
export function stepTable(table, target) {
  const { puck, you, fpga } = table;

  if (target) toward(you, clamp(target.x, 26, WIDTH / 2 - 12), clamp(target.y, 26, 114), 7);
  else toward(you, 40, puck.vx < 0 ? clamp(puck.y, 28, 112) : HEIGHT / 2, 1.8);
  toward(fpga, 200, puck.vx > 0 ? clamp(puck.y, 28, 112) : HEIGHT / 2, 1.9);

  puck.x += puck.vx;
  puck.y += puck.vy;
  puck.vx *= 0.997;
  puck.vy *= 0.997;

  if (puck.y < WALL.top) { puck.y = WALL.top; puck.vy = Math.abs(puck.vy); }
  if (puck.y > WALL.bottom) { puck.y = WALL.bottom; puck.vy = -Math.abs(puck.vy); }
  const inGoalMouth = puck.y > GOAL.top && puck.y < GOAL.bottom;
  if (puck.x < WALL.left) {
    if (inGoalMouth) return 'fpga';
    puck.x = WALL.left;
    puck.vx = Math.abs(puck.vx);
  }
  if (puck.x > WALL.right) {
    if (inGoalMouth) return 'you';
    puck.x = WALL.right;
    puck.vx = -Math.abs(puck.vx);
  }

  [you, fpga].forEach((mallet) => {
    const dx = puck.x - mallet.x;
    const dy = puck.y - mallet.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= HIT_DISTANCE || distance === 0) return;
    const nx = dx / distance;
    const ny = dy / distance;
    const approach = puck.vx * nx + puck.vy * ny;
    if (approach < 0) {
      puck.vx -= 2 * approach * nx;
      puck.vy -= 2 * approach * ny;
    }
    puck.vx += nx * 0.9;
    puck.vy += ny * 0.9;
    const speed = Math.hypot(puck.vx, puck.vy);
    if (speed > MAX_SPEED) {
      puck.vx *= MAX_SPEED / speed;
      puck.vy *= MAX_SPEED / speed;
    }
    puck.x = mallet.x + nx * HIT_DISTANCE;
    puck.y = mallet.y + ny * HIT_DISTANCE;
  });

  return Math.hypot(puck.vx, puck.vy) < 0.3 ? 'stopped' : null;
}

/** Easter egg on the CS303 card: a hand-drawn, playable air-hockey table. */
const AirHockey = ({ onClose }) => {
  const filterId = `wobble-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const svgRef = useRef(null);
  const puckRef = useRef(null);
  const youRef = useRef(null);
  const fpgaRef = useRef(null);
  const tableRef = useRef(createTable());
  const targetRef = useRef(null);
  const loopRef = useRef({ frame: 0 });
  const [servePrompt] = useState(() => (
    window.matchMedia?.('(hover: none)')?.matches ? 'Tap to serve' : 'Click to serve'
  ));
  const [score, setScore] = useState([0, 0]);
  const [message, setMessage] = useState(servePrompt);

  const draw = () => {
    const { puck, you, fpga } = tableRef.current;
    puckRef.current?.setAttribute('cx', puck.x.toFixed(1));
    puckRef.current?.setAttribute('cy', puck.y.toFixed(1));
    youRef.current?.setAttribute('transform', `translate(${you.x.toFixed(1)} ${you.y.toFixed(1)})`);
    fpgaRef.current?.setAttribute('transform', `translate(${fpga.x.toFixed(1)} ${fpga.y.toFixed(1)})`);
  };

  useEffect(() => {
    const loop = loopRef.current;
    svgRef.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(loop.frame);
  }, []);

  const serve = () => {
    const loop = loopRef.current;
    if (loop.frame) return;
    const { puck } = tableRef.current;
    const direction = Math.random() < 0.5 ? -1 : 1;
    const angle = (Math.random() - 0.5) * 1.1;
    puck.vx = Math.cos(angle) * SERVE_SPEED * direction;
    puck.vy = Math.sin(angle) * SERVE_SPEED;
    setMessage('');

    const tick = () => {
      const result = stepTable(tableRef.current, targetRef.current);
      if (result === 'you' || result === 'fpga') {
        setScore(([you, fpga]) => (result === 'you' ? [you + 1, fpga] : [you, fpga + 1]));
        setMessage(result === 'you' ? 'Goal! Serve again' : 'FPGA scores. Serve?');
        Object.assign(tableRef.current.puck, createTable().puck);
      }
      draw();
      if (result === 'stopped') setMessage(servePrompt);
      loop.frame = result ? 0 : requestAnimationFrame(tick);
    };
    loop.frame = requestAnimationFrame(tick);
  };

  const steer = (x, y) => {
    targetRef.current = { x, y };
    if (!loopRef.current.frame) {
      const { you } = tableRef.current;
      you.x = clamp(x, 26, WIDTH / 2 - 12);
      you.y = clamp(y, 26, 114);
      draw();
    }
  };

  const onPointerMove = (event) => {
    const box = svgRef.current.getBoundingClientRect();
    steer(((event.clientX - box.left) / box.width) * WIDTH, ((event.clientY - box.top) / box.height) * HEIGHT);
  };

  const onKeyDown = (event) => {
    const { you } = tableRef.current;
    const moves = { ArrowUp: [0, -KEY_STEP], ArrowDown: [0, KEY_STEP], ArrowLeft: [-KEY_STEP, 0], ArrowRight: [KEY_STEP, 0] };
    if (moves[event.key]) {
      event.preventDefault();
      const [dx, dy] = moves[event.key];
      steer(you.x + dx, you.y + dy);
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      serve();
    } else if (event.key === 'Escape') {
      onClose();
    }
  };

  const { puck, you, fpga } = createTable();

  return (
    <div className="air-hockey">
      <div className="air-hockey__bar">
        <span className="air-hockey__score" aria-live="polite">You {score[0]} : {score[1]} FPGA</span>
        <button type="button" className="air-hockey__close" onClick={onClose} aria-label="Close air hockey">
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <svg
        ref={svgRef}
        className="air-hockey__table"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="application"
        tabIndex={0}
        aria-label="Air hockey. Press Space to serve and the arrow keys to move your mallet. Escape closes the game."
        onClick={serve}
        onKeyDown={onKeyDown}
        onPointerMove={onPointerMove}
        onPointerLeave={() => { targetRef.current = null; }}
      >
        <defs>
          <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="5" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g className="air-hockey__ink" filter={`url(#${filterId})`}>
          <rect className="air-hockey__surface" x="12" y="12" width="216" height="116" rx="16" />
          <path d="M120 16 V124" strokeDasharray="4 6" />
          <circle cx="120" cy="70" r="18" />
          <path d="M12 44 a26 26 0 0 1 0 52 M228 44 a26 26 0 0 0 0 52" />
          <path className="air-hockey__goal" d="M12 52 V88 M228 52 V88" />
        </g>
        <g ref={youRef} className="air-hockey__mallet" transform={`translate(${you.x} ${you.y})`}>
          <circle r="10" />
          <circle r="4" />
        </g>
        <g ref={fpgaRef} className="air-hockey__mallet" transform={`translate(${fpga.x} ${fpga.y})`}>
          <circle r="10" />
          <circle r="4" />
        </g>
        <circle ref={puckRef} className="air-hockey__puck" cx={puck.x} cy={puck.y} r="6" />
        {message && <text className="air-hockey__hint" x="120" y="110" textAnchor="middle">{message}</text>}
      </svg>
    </div>
  );
};

export default AirHockey;
