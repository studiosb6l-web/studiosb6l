(() => {
  'use strict';
  const low = -42;
  const high = 9;
  const gold = '#f3cc83';
  const pale = '#b9c9d9';
  const green = '#62dca0';
  const amber = '#ffce62';
  const red = '#ff747e';
  const ink = '#fff4db';
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const color = value => value >= -1 ? red : value >= -3 ? amber : green;
  const number = value => value > 0 ? '+' + value : String(value).replace('-', '−');

  function position(value) {
    const db = clamp(value, low, high);
    if (db <= -3) return .52 * (db - low) / 39;
    if (db <= 1) return .52 + .26 * (db + 3) / 4;
    return .78 + .22 * (db - 1) / 8;
  }

  function draw(ctx, width, height, {current = [], maximum = [], channels = ['L', 'R']} = {}) {
    const left = 23;
    const right = width - 10;
    if (right <= left || height < 30) return;
    const X = db => left + (right - left) * position(db);
    const compact = height <= 64;
    const barHeight = Math.min(18, height * .15);
    const axis = height - (compact ? 11 : 23);
    const zero = X(0);
    ctx.save();
    ctx.fillStyle = '#0c1521';
    ctx.fillRect(0, 0, width, height);
    ctx.font = (width < 282 ? 9 : 11) + 'px system-ui';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (const [channel, name] of channels.entries()) {
      const y = Math.max(compact ? 5 : 12, height * ((compact ? .14 : .20) + channel * .28));
      const peak = current[channel];
      const best = maximum[channel];
      ctx.fillStyle = pale;
      ctx.fillText(name, 6, y + barHeight / 2);
      ctx.fillStyle = '#213246';
      ctx.fillRect(left, y, right-left, barHeight);
      for (const [start, end, tone] of [[low, -3, green], [-3, -1, amber], [-1, high, red]]) {
        const filled = X(Math.min(peak, end)) - X(start);
        if (filled > 0) {
          ctx.fillStyle = tone;
          ctx.fillRect(X(start), y, filled, barHeight);
        }
      }
      if (Number.isFinite(peak) && peak >= low) {
        ctx.fillStyle = ink;
        ctx.fillRect(X(peak) - 1, y, 2, barHeight);
      }
      if (Number.isFinite(best) && best >= low) {
        const x = X(best);
        ctx.fillStyle = gold;
        ctx.beginPath();
        const top = Math.max(1, y - 9);
        ctx.moveTo(x - 4, top);
        ctx.lineTo(x + 4, top);
        ctx.lineTo(x, y - 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = '#e1e9f1a0';
    ctx.fillRect(zero - .5, 6, 1, Math.max(0, axis - 10));
    const ticks = compact ? [low, 0, high] : [low, -18, -3, -1, 0, 3, 6, high];
    for (const tick of ticks) {
      const x = X(tick);
      ctx.fillStyle = tick === 0 ? ink : pale;
      ctx.fillRect(x - .5, axis - 3, 1, 4);
      ctx.textAlign = tick === low ? 'left' : tick === high ? 'right' : 'center';
      ctx.fillText(number(tick), x, axis + (tick === -1 || tick === 6 ? 14 : 6));
    }
    ctx.restore();
  }

  function readLevels(levels, channels, format, legacy = false) {
    return levels.map((value, channel) => {
      const label = channels[channel];
      if (!Number.isFinite(value) || value <= -60) return label + ' ≤ −60';
      const prefix = legacy && value >= 3.5 ? '≥ ' : '';
      return label + ' ' + prefix + (value > 0 ? '+' : '') + format(value);
    }).join(' · ') + ' dBTP';
  }

  function paint(canvas, reading) {
    const {width, height} = canvas.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    draw(ctx, width, height, reading);
  }

  function watch(canvas, reading) {
    const refresh = () => paint(canvas, reading);
    refresh();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(refresh);
      observer.observe(canvas);
      return refresh;
    }
    window.addEventListener('resize', refresh, {passive:true});
    return refresh;
  }

  globalThis.B6LTruePeak = Object.freeze({draw, position, color, readLevels, watch});
})();
