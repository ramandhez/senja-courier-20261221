// Screenshot staging for ?shot=start|play|end

import { CONFIG } from './config.js';

export function stageShot(name, world) {
  world.reset();
  const dummyInput = {
    getPitch: () => 0,
    getRoll: () => 0,
    getThrottleDelta: () => 0,
  };

  if (name === 'start') {
    world.state.screen = 'start';
    for (let i = 0; i < 30; i++) {
      world.step(CONFIG.step, dummyInput);
    }
    world.state.screen = 'start';
    return { screen: 'start', best: 0 };
  }

  if (name === 'play') {
    world.reset();
    world.state.screen = 'playing';
    return { screen: 'playing', best: world.state.score };
  }

  if (name === 'end') {
    world.reset();
    world.state.screen = 'playing';
    for (let i = 0; i < 1200; i++) {
      let targetRing = null;
      for (const ring of world.rings) {
        if (!ring.collected) {
          targetRing = ring;
          break;
        }
      }
      let pInput = 0;
      let rInput = 0;
      if (targetRing) {
        const dx = targetRing.x - world.state.plane.x;
        const dy = targetRing.y - world.state.plane.y;
        const dz = targetRing.z - world.state.plane.z;
        const targetHeading = Math.atan2(dx, dz);
        let hDiff = targetHeading - world.state.plane.heading;
        while (hDiff > Math.PI) hDiff -= Math.PI * 2;
        while (hDiff < -Math.PI) hDiff += Math.PI * 2;
        rInput = Math.max(-1, Math.min(1, hDiff * 2));
        pInput = Math.max(-1, Math.min(1, -dy * 0.005));
      }
      const autoInput = {
        getPitch: () => pInput,
        getRoll: () => rInput,
        getThrottleDelta: () => 0.2,
      };
      world.step(CONFIG.step, autoInput);
      if (world.state.screen === 'win' || world.state.screen === 'lose') break;
    }
    if (world.state.screen === 'playing') {
      world.state.screen = 'win';
      world.state.score = 2500;
    }
    return { screen: world.state.screen, best: world.state.score };
  }

  world.state.screen = 'start';
  return { screen: 'start', best: 0 };
}
