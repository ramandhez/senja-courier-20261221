// Pseudo-3D rendering engine for Senja Courier: golden-hour sky, sun, clouds, sea, sparkling water, islands/heightfield terrain, runway, glowing rings, detailed aircraft chase view, polished HUD, and screens.

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  resize() {
    if (this.canvas.width !== window.innerWidth || this.canvas.height !== window.innerHeight) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
  }

  render(state) {
    this.resize();
    const { ctx, canvas } = this;
    const width = canvas.width;
    const height = canvas.height;
    const plane = state.plane;

    // 1. Sky Gradient (Golden Hour Sunset)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.7);
    skyGrad.addColorStop(0, '#0f0c29');   // Deep indigo upper atmosphere
    skyGrad.addColorStop(0.3, '#302b63'); // Rich violet
    skyGrad.addColorStop(0.6, '#8e384c'); // Crimson / magenta
    skyGrad.addColorStop(0.85, '#d9534f');// Warm coral
    skyGrad.addColorStop(1.0, '#f5a623'); // Golden horizon glow
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Sun Disc & Radiant Glow
    const sunX = width * 0.72;
    const sunY = height * 0.42 + plane.pitch * 250;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, 220);
    sunGrad.addColorStop(0, 'rgba(255, 255, 220, 1)');
    sunGrad.addColorStop(0.25, 'rgba(255, 200, 100, 0.9)');
    sunGrad.addColorStop(0.6, 'rgba(255, 120, 40, 0.4)');
    sunGrad.addColorStop(1, 'rgba(255, 80, 0, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 220, 0, Math.PI * 2);
    ctx.fill();

    // 3. Layered Clouds
    ctx.fillStyle = 'rgba(255, 230, 200, 0.45)';
    if (state.world && state.world.clouds) {
      for (const cloud of state.world.clouds) {
        const dx = cloud.x - plane.x;
        const dz = cloud.z - plane.z;
        const cosH = Math.cos(-plane.heading);
        const sinH = Math.sin(-plane.heading);
        const rx = dx * cosH - dz * sinH;
        const rz = dx * sinH + dz * cosH;

        if (rz > 80 && rz < 7000) {
          const scale = (1200 / rz) * cloud.scale;
          const screenX = width * 0.5 + (rx / rz) * width * 1.3;
          const screenY = height * 0.48 - ((cloud.y - plane.y) / rz) * height * 1.3 + plane.pitch * 250;
          
          if (screenX > -scale && screenX < width + scale && screenY > -scale && screenY < height + scale) {
            ctx.beginPath();
            ctx.arc(screenX, screenY, scale * 0.5, 0, Math.PI * 2);
            ctx.arc(screenX + scale * 0.35, screenY - scale * 0.1, scale * 0.4, 0, Math.PI * 2);
            ctx.arc(screenX - scale * 0.35, screenY + scale * 0.05, scale * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // 4. Horizon Water / Sea
    const horizonY = height * 0.5 + plane.pitch * 300 - (plane.y * 0.15);
    const seaGrad = ctx.createLinearGradient(0, Math.max(0, horizonY), 0, height);
    seaGrad.addColorStop(0, '#e07a5f'); // Sunset reflection on water near horizon
    seaGrad.addColorStop(0.15, '#2a6f97');
    seaGrad.addColorStop(0.6, '#014f86');
    seaGrad.addColorStop(1.0, '#012a4a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, Math.max(0, horizonY), width, height - Math.max(0, horizonY));

    // Water Sparkle / Sunset Glint
    ctx.fillStyle = 'rgba(255, 240, 180, 0.6)';
    for (let i = 0; i < 70; i++) {
      const sx = (Math.sin(i * 73 + state.time * 4) * 0.5 + 0.5) * width;
      const sy = Math.max(horizonY, horizonY + ((i * 47 + Math.floor(state.time * 20)) % (height - Math.max(0, horizonY))));
      const sz = ((i * 19) % 3) + 1;
      ctx.fillRect(sx, sy, sz * 2, sz);
    }

    // 5. Terrain & Islands (Heightfield Archipelago Projection)
    this.renderTerrain(ctx, width, height, state);

    // 6. Runway Strip with Markings
    this.renderRunway(ctx, width, height, state);

    // 7. Glowing Target Rings
    this.renderRings(ctx, width, height, state);

    // 8. Detailed Aircraft (Chase View from Behind, Lower-Third)
    this.renderAircraft(ctx, width, height, state);

    // 9. Polished HUD
    this.renderHUD(ctx, width, height, state);

    // 10. Screen Overlay (Start / Paused / Win / Lose)
    if (state.screen !== 'playing') {
      this.renderScreen(ctx, width, height, state);
    }
  }

  draw(state, screen, best) {
    if (screen) state.screen = screen;
    if (best !== undefined) state.bestScore = best;
    this.render(state);
  }

  renderTerrain(ctx, width, height, state) {
    const plane = state.plane;
    const cosH = Math.cos(-plane.heading);
    const sinH = Math.sin(-plane.heading);
    const maxDist = 4000;
    const steps = 65;

    for (let i = steps; i > 0; i--) {
      const dist = (i / steps) * maxDist;
      const sliceWidth = width * 1.8;
      const pts = [];
      const numCols = 30;

      for (let c = 0; c <= numCols; c++) {
        const t = c / numCols;
        const screenX = (t - 0.5) * sliceWidth + width * 0.5;
        const rx = (screenX - width * 0.5) / (width * 1.2) * dist;
        const rz = dist;
        const wx = plane.x + rx * cosH + rz * sinH;
        const wz = plane.z - rx * sinH + rz * cosH;

        const elev = state.world ? state.world.getElevation(wx, wz) : 0;
        const screenY = height * 0.5 + ((plane.y - elev) / dist) * 1200 + plane.pitch * 300;
        pts.push({ x: screenX, y: screenY, elev });
      }

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let c = 1; c < pts.length; c++) {
        ctx.lineTo(pts[c].x, pts[c].y);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();

      const fog = i / steps;
      const avgElev = pts.reduce((sum, p) => sum + p.elev, 0) / pts.length;
      
      let r, g, b;
      if (avgElev < 10) {
        r = Math.floor(190 + fog * 30);
        g = Math.floor(160 + fog * 40);
        b = Math.floor(110 + fog * 30);
      } else if (avgElev < 250) {
        r = Math.floor(60 + fog * 80);
        g = Math.floor(110 + fog * 60);
        b = Math.floor(50 + fog * 40);
      } else if (avgElev < 500) {
        r = Math.floor(110 + fog * 50);
        g = Math.floor(95 + fog * 50);
        b = Math.floor(80 + fog * 40);
      } else {
        r = Math.floor(160 + fog * 60);
        g = Math.floor(155 + fog * 60);
        b = Math.floor(150 + fog * 60);
      }

      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fill();
    }
  }

  renderRunway(ctx, width, height, state) {
    const plane = state.plane;
    const rw = state.world && state.world.runway;
    if (!rw) return;

    const dx = rw.x - state.plane.x;
    const dz = rw.z - state.plane.z;
    const cosH = Math.cos(-state.plane.heading);
    const sinH = Math.sin(-state.plane.heading);
    const rx = dx * cosH - dz * sinH;
    const rz = dx * sinH + dz * cosH;

    if (rz > 40 && rz < 5000) {
      const screenX = width * 0.5 + (rx / rz) * width * 1.2;
      const screenY = height * 0.5 + ((state.plane.y - rw.y) / rz) * 1200 + plane.pitch * 300;
      const scale = (1200 / rz);
      const rwW = rw.width * scale * 0.5;
      const rwL = rw.length * scale * 0.3;

      if (screenY > -200 && screenY < height + 200) {
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(-state.plane.heading + (rw.heading || 0));

        ctx.fillStyle = '#2d2d2d';
        ctx.fillRect(-rwW, -rwL, rwW * 2, rwL * 2);

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, scale * 2);
        ctx.strokeRect(-rwW, -rwL, rwW * 2, rwL * 2);

        ctx.fillStyle = '#ffd700';
        for (let j = -rwL + 20; j < rwL - 20; j += 40 * scale) {
          ctx.fillRect(-2, j, 4, Math.max(4, 15 * scale));
        }

        ctx.restore();
      }
    }
  }

  renderRings(ctx, width, height, state) {
    const plane = state.plane;
    const cosH = Math.cos(-plane.heading);
    const sinH = Math.sin(-plane.heading);
    const rings = state.world ? state.world.rings : [];

    for (const ring of rings) {
      if (ring.collected) continue;

      const dx = ring.x - plane.x;
      const dz = ring.z - plane.z;
      const rx = dx * cosH - dz * sinH;
      const rz = dx * sinH + dz * cosH;

      if (rz > 15 && rz < 6000) {
        const screenX = width * 0.5 + (rx / rz) * width * 1.2;
        const screenY = height * 0.5 + ((plane.y - ring.y) / rz) * 1200 + plane.pitch * 300;
        const radius = (1200 / rz) * ring.radius;

        if (screenX > -200 && screenX < width + 200 && screenY > -200 && screenY < height + 200) {
          ctx.save();
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = Math.max(3, radius * 0.12);
          ctx.shadowColor = '#00ffff';
          ctx.shadowBlur = 25;
          ctx.beginPath();
          ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#ffd700';
          ctx.lineWidth = Math.max(1.5, radius * 0.05);
          ctx.shadowColor = '#ffd700';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(screenX, screenY, radius * 0.8, 0, Math.PI * 2);
          ctx.stroke();

          ctx.restore();
        }
      }
    }
  }

  renderAircraft(ctx, width, height, state) {
    const p = state.plane;
    const cx = width * 0.5;
    const cy = height * 0.72 + p.pitch * 200;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p.roll);

    ctx.fillStyle = 'rgba(255, 140, 0, 0.4)';
    ctx.beginPath();
    ctx.arc(-8, 55 + Math.sin(state.time * 30) * 5, 8, 0, Math.PI * 2);
    ctx.arc(8, 55 + Math.cos(state.time * 30) * 5, 8, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(-20, -50, 20, 50);
    bodyGrad.addColorStop(0, '#e65c50');
    bodyGrad.addColorStop(0.5, '#d9534f');
    bodyGrad.addColorStop(1, '#a8322b');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 55, 0, 0, Math.PI * 2);
    ctx.fill();

    const wingGrad = ctx.createLinearGradient(-140, 0, 140, 0);
    wingGrad.addColorStop(0, '#f0ad4e');
    wingGrad.addColorStop(0.5, '#f5a623');
    wingGrad.addColorStop(1, '#e0961b');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-135, -15);
    ctx.lineTo(135, -15);
    ctx.lineTo(105, 25);
    ctx.lineTo(-105, 25);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-120, 5);
    ctx.lineTo(120, 5);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.lineTo(0, -90);
    ctx.lineTo(20, -55);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f0ad4e';
    ctx.beginPath();
    ctx.moveTo(-45, -35);
    ctx.lineTo(45, -35);
    ctx.lineTo(35, -15);
    ctx.lineTo(-35, -15);
    ctx.closePath();
    ctx.fill();

    const canopyGrad = ctx.createLinearGradient(-12, -35, 12, -5);
    canopyGrad.addColorStop(0, 'rgba(0, 220, 255, 0.85)');
    canopyGrad.addColorStop(0.5, 'rgba(100, 240, 255, 0.6)');
    canopyGrad.addColorStop(1, 'rgba(255, 180, 100, 0.7)');
    ctx.fillStyle = canopyGrad;
    ctx.beginPath();
    ctx.ellipse(0, -20, 14, 25, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cccccc';
    ctx.beginPath();
    ctx.arc(0, -55, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    const propAngle = state.time * 25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(propAngle) * 32, -55 + Math.sin(propAngle) * 12);
    ctx.lineTo(-Math.cos(propAngle) * 32, -55 - Math.sin(propAngle) * 12);
    ctx.stroke();

    const blink = Math.floor(state.time * 6) % 2 === 0;
    ctx.fillStyle = '#ff3333';
    ctx.shadowColor = '#ff3333';
    ctx.shadowBlur = blink ? 15 : 5;
    ctx.beginPath();
    ctx.arc(-135, -15, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#33ff33';
    ctx.shadowColor = '#33ff33';
    ctx.shadowBlur = blink ? 15 : 5;
    ctx.beginPath();
    ctx.arc(135, -15, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  renderHUD(ctx, width, height, state) {
    const p = state.plane;

    ctx.fillStyle = 'rgba(12, 10, 25, 0.75)';
    ctx.fillRect(25, 25, 230, 190);
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2;
    ctx.strokeRect(25, 25, 230, 190);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    const displayAlt = Math.max(12, Math.floor(p.y));
    ctx.fillText(`ALTITUDE: ${displayAlt} m`, 40, 55);
    ctx.fillText(`SPEED:    ${Math.floor(p.speed)} km/h`, 40, 80);
    ctx.fillText(`THROTTLE: ${Math.floor(p.throttle * 100)}%`, 40, 105);
    ctx.fillText(`SCORE:    ${state.score}`, 40, 130);
    ctx.fillText(`TIME:     ${Math.max(0, Math.floor(state.timer))}s`, 40, 155);
    ctx.fillText(`FUEL:     ${Math.max(0, Math.floor(state.fuel))}%`, 40, 180);

    const compX = width - 90;
    const compY = 85;
    ctx.fillStyle = 'rgba(12, 10, 25, 0.75)';
    ctx.beginPath();
    ctx.arc(compX, compY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', compX, compY - 34);
    ctx.fillText('S', compX, compY + 44);
    ctx.fillText('E', compX + 38, compY + 4);
    ctx.fillText('W', compX - 38, compY + 4);

    const needleAngle = -p.heading;
    ctx.strokeStyle = '#ff5555';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(compX, compY);
    ctx.lineTo(compX + Math.sin(needleAngle) * 36, compY - Math.cos(needleAngle) * 36);
    ctx.stroke();

    ctx.textAlign = 'left';
  }

  renderScreen(ctx, width, height, state) {
    ctx.fillStyle = 'rgba(15, 10, 30, 0.85)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5a623';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.shadowColor = '#f5a623';
    ctx.shadowBlur = 25;

    if (state.screen === 'start') {
      ctx.fillText('SENJA COURIER', width * 0.5, height * 0.28);
      ctx.fillStyle = '#ffffff';
      ctx.font = '22px system-ui, sans-serif';
      ctx.shadowBlur = 0;
      ctx.fillText('Golden-Hour Archipelago Mail Plane Simulator', width * 0.5, height * 0.36);

      ctx.fillStyle = '#dddddd';
      ctx.font = '15px monospace';
      ctx.fillText('Controls: Arrow Keys / WASD (Pitch & Roll), Shift/Ctrl (Throttle)', width * 0.5, height * 0.48);
      ctx.fillText('Mission: Navigate through glowing rings across islands and land safely!', width * 0.5, height * 0.54);

      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.shadowColor = '#00ffff';
      ctx.shadowBlur = 15;
      ctx.fillText('Press Space or Click to Launch Flight', width * 0.5, height * 0.68);
    } else if (state.screen === 'paused') {
      ctx.fillText('PAUSED', width * 0.5, height * 0.35);
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px system-ui, sans-serif';
      ctx.shadowBlur = 0;
      ctx.fillText('Flight simulation paused', width * 0.5, height * 0.45);
      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press P or Click to Resume', width * 0.5, height * 0.58);
    } else if (state.screen === 'win') {
      ctx.fillText('MISSION COMPLETE!', width * 0.5, height * 0.32);
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px system-ui, sans-serif';
      ctx.shadowBlur = 0;
      ctx.fillText(`Final Score: ${state.score} Points`, width * 0.5, height * 0.42);
      ctx.fillText('Successful Mail Delivery & Runway Landing!', width * 0.5, height * 0.50);

      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press R to Restart', width * 0.5, height * 0.65);
    } else if (state.screen === 'lose') {
      ctx.fillStyle = '#ff5555';
      ctx.shadowColor = '#ff5555';
      ctx.fillText('CRASHED / OUT OF FUEL', width * 0.5, height * 0.32);
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px system-ui, sans-serif';
      ctx.shadowBlur = 0;
      ctx.fillText(`Final Score: ${state.score} Points`, width * 0.5, height * 0.42);
      ctx.fillText('The mail did not reach its destination.', width * 0.5, height * 0.50);

      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press R to Restart', width * 0.5, height * 0.65);
    }
    ctx.shadowBlur = 0;
  }
}

export function createRenderer(canvas) {
  return new Renderer(canvas);
}
