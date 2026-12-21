// Game configuration and constants for Senja Courier

export const CONFIG = {
  worldSize: 10000,          // Total world length in units
  seaLevel: 0,
  maxAltitude: 2500,
  
  // Aircraft physics
  stallSpeed: 35,
  cruiseSpeed: 100,
  maxSpeed: 200,
  minSpeed: 25,
  
  pitchRate: 1.5,
  rollRate: 2.5,
  yawRate: 1.0,
  
  throttleStep: 0.8,
  defaultFuel: 100,
  fuelBurnRate: 1.0,          // Fuel per second at full throttle
  
  ringCount: 15,
  missionTime: 120,           // Seconds to complete
  bonusTimePerRing: 15,
  pointsPerRing: 100,
  landingBonus: 1000,
  step: 1 / 60,
};
