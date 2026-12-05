'use client';

import React, { useEffect, useRef } from 'react';

export function MainMenuCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = (now * 0.001) % 30;

      ctx.fillStyle = '#060A13';
      ctx.fillRect(0, 0, w, h);

      // Emerald & gold museum tiles
      const tile = 56;
      for (let y = 0; y < h; y += tile) {
        for (let x = 0; x < w; x += tile) {
          const checker = ((x / tile + y / tile) | 0) % 2 === 0;
          ctx.fillStyle = checker ? '#0D2928' : '#091F20';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = 'rgba(212, 168, 83, 0.09)';
          ctx.strokeRect(x, y, tile, tile);
        }
      }

      // Central Golden Relic Pedestal
      const cx = w * 0.65;
      const cy = h * 0.5;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
      ctx.beginPath();
      ctx.arc(cx, cy, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating security lasers
      const laserOff = Math.sin(now * 0.0015) > -0.2;
      if (laserOff) {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 110, cy - 110);
        ctx.lineTo(cx + 110, cy - 110);
        ctx.moveTo(cx - 110, cy + 110);
        ctx.lineTo(cx + 110, cy + 110);
        ctx.stroke();
        ctx.restore();
      }

      // Sweeping guard vision cone
      const guardX = w * 0.52 + Math.sin(now * 0.0008) * 140;
      const guardY = h * 0.3;
      const gAngle = Math.cos(now * 0.0008) > 0 ? 0.3 : Math.PI - 0.3;
      const grad = ctx.createRadialGradient(guardX, guardY, 8, guardX, guardY, 210);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(guardX, guardY);
      ctx.arc(guardX, guardY, 210, gAngle - 0.45, gAngle + 0.45);
      ctx.closePath();
      ctx.fill();

      // Guard circle
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(guardX, guardY, 11, 0, Math.PI * 2);
      ctx.fill();

      // Three Ghost Thieves moving in synchronized loops
      const ghosts = [
        { phase: 0, rx: 220, ry: 150, label: 'T-1', col: '#22D3EE' },
        { phase: 2.1, rx: 160, ry: 100, label: 'T-2', col: '#38BDF8' },
        { phase: 4.2, rx: 270, ry: 190, label: 'T-3', col: '#A855F7' },
      ];

      ghosts.forEach((g) => {
        const ang = (t / 30) * Math.PI * 2 + g.phase;
        const gx = cx + Math.cos(ang) * g.rx;
        const gy = cy + Math.sin(ang) * g.ry;

        // Trail
        ctx.strokeStyle = g.col + '33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 18; k++) {
          const ta = ang - k * 0.05;
          const tx = cx + Math.cos(ta) * g.rx;
          const ty = cy + Math.sin(ta) * g.ry;
          if (k === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.stroke();

        ctx.fillStyle = g.col + '55';
        ctx.strokeStyle = g.col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = g.col;
        ctx.font = 'bold 10px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(g.label, gx, gy - 16);
      });

      // Vignette overlay for crisp menu contrast
      const vig = ctx.createLinearGradient(0, 0, w, 0);
      vig.addColorStop(0, 'rgba(6, 10, 19, 0.94)');
      vig.addColorStop(0.48, 'rgba(6, 10, 19, 0.65)');
      vig.addColorStop(1, 'rgba(6, 10, 19, 0.38)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={1280}
      height={720}
      className="fixed inset-0 w-full h-full object-cover pointer-events-none"
    />
  );
}
