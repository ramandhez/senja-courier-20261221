// World generation and game simulation logic for Senja Courier

import { CONFIG } from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_WIN = 4;
export const EVENT_HIT = 2;

export class World {
  constructor(rng = createRandom(1)) {
    this.rng = rng;
    this.islands = [];
    this.rings = [];
    this.clouds = [];
    this.runway = null;

    this.state = {
      world: this,
      plane: {
        x: 0,
        y: 200,
        z: 0,
        pitch: 0,
        roll: 0,
        heading: 0,
        speed: CONFIG.cruiseSpeed,
        throttle: 0.7,
        fuel: CONFIG.defaultFuel,
      },
      score: 0,
      timer: CONFIG.missionTime,
      fuel: CONFIG.defaultFuel,
      screen: 'start',
      time: 0,
      ringsCollected: 0,
    };

    this.generateIslands();
    this.generateRings();
    this.generateClouds();
    this.reset();
  }

  reset() {
    this.state.world = this;
    this.state.plane = {
      x: 0,
      y: 250,
      z: -100,
      pitch: 0,
      roll: 0,
      heading: 0,
      speed: CONFIG.cruiseSpeed,
      throttle: 0.7,
      fuel: CONFIG.defaultFuel,
    };
    this.state.score = 0;
    this.state.timer = CONFIG.missionTime;
    this.state.fuel = CONFIG.defaultFuel;
    this.state.screen = 'playing';
    this.state.time = 0;
    this.state.ringsCollected = 0;

    for (const ring of this.rings) {
      ring.collected = false;
    }
  }

  generateIslands() {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + this.rng.range(-0.15, 0.15);
      const dist = this.rng.range(1200, CONFIG.worldSize * 0.42);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist + CONFIG.worldSize * 0.35;
      const radius = this.rng.range(700, 1600);
      const maxHeight = this.rng.range(250, 800);
      this.islands.push({ x, z, radius, maxHeight });
    }

    const runwayAngle = Math.PI * 0.28;
    const runwayDist = CONFIG.worldSize * 0.65;
    const rx = Math.cos(runwayAngle) * runwayDist;
    const rz = Math.sin(runwayAngle) * runwayDist + CONFIG.worldSize * 0.35;

    this.islands.push({ x: rx, z: rz, radius: 1900, maxHeight: 120 });
    this.runway = {
      x: rx,
      z: rz,
      y: 12,
      heading: this.rng.range(0, Math.PI * 2),
      length: 900,
      width: 140,
    };
  }

  getElevation(x, z) {
    let elevation = 0;
    for (const island of this.islands) {
      const dx = x - island.x;
      const dz = z - island.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < island.radius) {
        const factor = Math.cos((d / island.radius) * Math.PI * 0.5);
        const h = island.maxHeight * Math.max(0, factor);
        if (h > elevation) elevation = h;
      }
    }
    const noise = Math.sin(x * 0.0025) * Math.cos(z * 0.0025) * 40;
    return Math.max(0, elevation + (elevation > 0 ? noise : 0));
  }

  generateRings() {
    let cx = 0;
    let cz = 200;
    let cy = 220;

    for (let i = 0; i < CONFIG.ringCount; i++) {
      const progress = (i + 1) / CONFIG.ringCount;
      const targetX = this.runway.x * progress + Math.sin(progress * Math.PI * 3.5) * 700;
      const targetZ = 300 + progress * (this.runway.z - 300);

      cx = cx * 0.25 + targetX * 0.75;
      cz = cz * 0.25 + targetZ * 0.75;
      const terrainH = this.getElevation(cx, cz);
      cy = Math.max(terrainH + 160, Math.min(650, cy + this.rng.range(-50, 50)));

      this.rings.push({
        x: cx,
        y: cy,
        z: cz,
        radius: 70,
        collected: false,
      });
    }
  }

  generateClouds() {
    for (let i = 0; i < 45; i++) {
      this.clouds.push({
        x: this.rng.range(-CONFIG.worldSize, CONFIG.worldSize),
        y: this.rng.range(900, 1800),
        z: this.rng.range(0, CONFIG.worldSize * 1.5),
        scale: this.rng.range(180, 500),
      });
    }
  }

  step(dt, input) {
    if (this.state.screen !== 'playing' && this.state.screen !== 'start') {
      return EVENT_NONE;
    }

    this.state.time += dt;
    this.state.timer = Math.max(0, this.state.timer - dt);

    const p = this.state.plane;

    // Handle input if playing
    if (this.state.screen === 'playing') {
      const pitchInput = input.getPitch ? input.getPitch() : 0;
      const rollInput = input.getRoll ? input.getRoll() : 0;
      const throttleDelta = input.getThrottleDelta ? input.getThrottleDelta() : 0;

      p.throttle = Math.max(0, Math.min(1, p.throttle + throttleDelta * CONFIG.throttleStep * dt));
      p.pitch += pitchInput * CONFIG.pitchRate * dt;
      p.roll += rollInput * CONFIG.rollRate * dt;

      // Natural roll damping
      p.roll *= Math.pow(0.1, dt);
      p.pitch = Math.max(-1.2, Math.min(1.2, p.pitch));

      // Heading update based on roll
      p.heading += p.roll * CONFIG.yawRate * dt;

      // Speed update based on throttle and pitch (diving adds speed, climbing slows down)
      const targetSpeed = p.throttle * (CONFIG.maxSpeed - CONFIG.minSpeed) + CONFIG.minSpeed;
      const pitchEffect = -Math.sin(p.pitch) * 40;
      const idealSpeed = Math.max(CONFIG.stallSpeed * 0.8, targetSpeed + pitchEffect);
      p.speed += (idealSpeed - p.speed) * 2 * dt;

      // Fuel consumption
      this.state.fuel = Math.max(0, this.state.fuel - CONFIG.fuelBurnRate * p.throttle * dt);
      p.fuel = this.state.fuel;

      // Position update along heading and pitch
      const forwardX = Math.sin(p.heading) * Math.cos(p.pitch);
      const forwardZ = Math.cos(p.heading) * Math.cos(p.pitch);
      const forwardY = Math.sin(p.pitch);

      p.x += forwardX * p.speed * dt;
      p.z += forwardZ * p.speed * dt;
      p.y += forwardY * p.speed * dt;

      // World boundaries wrapping / clamping
      if (p.x < -CONFIG.worldSize) p.x = CONFIG.worldSize;
      if (p.x > CONFIG.worldSize) p.x = -CONFIG.worldSize;

      // Terrain collision & sea level check
      const terrainH = this.getElevation(p.x, p.z);
      if (p.y <= terrainH || p.y <= CONFIG.seaLevel || p.fuel <= 0 || this.state.timer <= 0) {
        this.state.screen = 'lose';
        return EVENT_CRASH;
      }

      // Check ring collection
      let events = EVENT_NONE;
      for (const ring of this.rings) {
        if (!ring.collected) {
          const dx = ring.x - p.x;
          const dy = ring.y - p.y;
          const dz = ring.z - p.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist < ring.radius + 25) {
            ring.collected = true;
            this.state.ringsCollected++;
            this.state.score += CONFIG.pointsPerRing;
            this.state.timer += CONFIG.bonusTimePerRing;
            events |= EVENT_RING;
          }
        }
      }

      // Check Runway landing / Win condition
      const rw = this.runway;
      const rdx = rw.x - p.x;
      const rdz = rw.z - p.z;
      const rDist = Math.sqrt(rdx * rdx + rdz * rdz);
      if (rDist < rw.length * 0.5 && p.y <= rw.y + 25 && p.y >= rw.y - 5 && this.state.ringsCollected >= CONFIG.ringCount * 0.6) {
        this.state.score += CONFIG.landingBonus;
        this.state.screen = 'win';
        return EVENT_WIN;
      }

      return events;
    }

    return EVENT_NONE;
  }
}

export function createWorld(rng) {
  return new World(rng);
}
