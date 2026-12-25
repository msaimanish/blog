// Project a twisting band of strands into the gap below the hero. Its center
// follows the pointer locally and a travelling pulse follows a market shock.
export function drawWave(
  ctx: CanvasRenderingContext2D, width: number, baseline: number, time: number,
  pointer: { x: number; y: number; strength: number }, shockAge: number, dark: boolean,
) {
  const compact = width < 701;
  const height = compact ? 23 : 62;
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  const colors = dark
    ? ['#8ce9d7','#9b86ff','#fcacb0','#b789ff','#60e2df']
    : ['#199e9a','#6844d2','#e37a63','#7550dc','#20a58c'];
  colors.forEach((color, i) => gradient.addColorStop(i / 4, color));
  const sections = Math.ceil(width / 13);
  const strands = compact ? 14 : 26;
  const bend = Math.sin(time * .6);
  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = .85;
  // Compute the cross section once, then connect corresponding points.
  const points = Array.from({ length: sections + 1 }, (_, i) => {
    const u = i / sections;
    const x = u * width;
    const edge = Math.pow(2 * u - 1, 8);
    const phase = 8 * u + time * .52;
    const lift = Math.sin(phase) * .24 + Math.cos(u * 16 - time * .35) * .12;
    const y = baseline + height * (lift - edge * (compact ? .7 : 1.85));
    const distance = ((x - pointer.x) ** 2 + (y - pointer.y) ** 2) / 48000;
    const pull = (pointer.y - y) * Math.exp(-distance) * .37 * pointer.strength;
    const wave = shockAge < 2 ? Math.exp(-((u - .78 + shockAge * .59) ** 2) * 120) : 0;
    return {
      x, y: y + pull - height * wave * .42,
      spread: height * (.42 + edge * .55 + .34 * wave) * Math.sin(phase + bend),
      twist: height * .26 * Math.cos(phase + bend),
    };
  });
  for (let i = 0; i < strands; i++) {
    const t = 2 * i / (strands - 1) - 1;
    ctx.globalAlpha = .23 + .26 * t * t;
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y + t * p.spread + (1 - t * t) * p.twist);
    ctx.stroke();
  }
  ctx.restore();
}

// Draw the margin strands around the moving star, using cached section positions.
export function drawThread(
  ctx: CanvasRenderingContext2D, margin: number, height: number, stops: number[],
  scroll: number, time: number, speed: number, dark: boolean,
) {
  const start = stops[0] - scroll, end = stops[stops.length - 1] - scroll;
  if (start > height || end < 0) return;
  // Let the strand reach the star. Velocity affects the sparkle, never its position.
  const head = height * .46;
  const free = Math.min(90, margin * .78);
  const center = margin - free * .64;
  const sway = .36 * Math.sin(time);
  const x = (y: number) => center + free * .19 * Math.sin((y - start) * .012 + sway);
  const color = dark ? '#c0a0ff' : '#6740d1';
  const gradient = ctx.createLinearGradient(0, head - 270, 0, head + 170);
  gradient.addColorStop(0, color + '50');
  gradient.addColorStop(.38, dark ? '#65f8d5' : '#19ab97');
  gradient.addColorStop(.61, color);
  gradient.addColorStop(1, color + '26');
  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = .95;
  const from = Math.max(-5, start), to = Math.min(height + 5, end);
  for (let strand = -2; strand <= 2; strand++) {
    ctx.globalAlpha = strand ? .34 : 1;
    ctx.beginPath();
    for (let y = from; y < to + 5; y += 5) {
      const at = Math.min(y, to);
      const dy = at - head;
      const spread = Math.sin(dy * .023) * (.035 + .075 * Math.exp(-dy * dy / 20000));
      ctx.lineTo(x(at) + strand * free * spread, at);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const stop of stops) {
    const y = stop - scroll;
    if (y < -10 || y > height + 10) continue;
    ctx.fillStyle = y <= head ? color : dark ? '#75659e' : '#a499bf';
    ctx.beginPath();
    ctx.arc(x(y), y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const reveal = Math.min(1, (head - start) / 56, (end - head) / 56);
  if (reveal <= 0) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = reveal * reveal * (3 - 2 * reveal);
  ctx.translate(x(head), head);
  ctx.rotate(time * .69 + start * .004);
  const size = Math.max(5, Math.min(12, free * .3)) * (1 + .1 * Math.sin(time * 4) + .25 * Math.abs(speed));
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = dark ? '#fffaff' : color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(size * .09, -size * .09, size, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fill();
  ctx.restore();
}
