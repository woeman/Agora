// Isolated aerial-combat rules experiment. No production imports or champion asset edits.
// A deterministic, renderer-agnostic movement/targeting kernel for the test harness.
export const AirState = Object.freeze({
  GROUNDED: 'grounded', TAKEOFF: 'takeoff', AIRBORNE: 'airborne',
  DIVING: 'diving', LANDING: 'landing', GRAPPLED: 'grappled',
  STAGGERED: 'staggered', RECOVERING: 'recovering'
});
export const Roles = Object.freeze({
  PURE: 'pure', HYBRID: 'hybrid', GROUND: 'ground', ORBIT: 'orbit'
});
export const TEST_ROSTER = Object.freeze({
  Huma: Roles.PURE, Roc: Roles.PURE, Simurgh: Roles.PURE,
  Pazuzu: Roles.HYBRID, Anzu: Roles.HYBRID, Garuda: Roles.HYBRID,
  Peri: Roles.ORBIT, Algol: Roles.GROUND, Ifrit: Roles.GROUND, Fafnir: Roles.GROUND
});
const airborne = new Set([AirState.TAKEOFF, AirState.AIRBORNE, AirState.DIVING, AirState.LANDING]);
export function makeCombatant(name, x=0, z=0) {
  const role = TEST_ROSTER[name];
  if (!role) throw new Error('Unknown test combatant: ' + name);
  return {name, role, x, z, height: 0, state: AirState.GROUNDED, stateUntil: 0, grappledBy: null};
}
export function isAirborne(unit) {
  return unit.role === Roles.PURE && airborne.has(unit.state) && unit.height > 0;
}
export function canHit(attacker, target, {range=1.5, verticalReach=1.5, antiAir=false}={}) {
  if (attacker === target || target.state === AirState.GRAPPLED) return false;
  const distance = Math.hypot(attacker.x-target.x, attacker.z-target.z);
  if (distance > range) return false;
  return antiAir || Math.abs(attacker.height-target.height) <= verticalReach;
}
export function setFlight(unit, state, height=0) {
  if (unit.role !== Roles.PURE) throw new Error('Only pure-winged units use sustained flight');
  if (!Object.values(AirState).includes(state)) throw new Error('Invalid state');
  unit.state = state;
  unit.height = airborne.has(state) ? Math.max(0, height) : 0;
}
export function intercept(interceptor, target, now, {reach=2.5, duration=1000}={}) {
  if (interceptor.role !== Roles.HYBRID || !isAirborne(target)) return false;
  if (Math.hypot(interceptor.x-target.x, interceptor.z-target.z) > reach) return false;
  // The caller must play the catch animation; this records the authoritative contact.
  target.state = AirState.GRAPPLED;
  target.grappledBy = interceptor.name;
  target.stateUntil = now + duration;
  return true;
}
export function tickGrounding(unit, now, {staggerDuration=700}={}) {
  if (unit.state === AirState.GRAPPLED && now >= unit.stateUntil) {
    unit.state = AirState.STAGGERED;
    unit.height = 0;
    unit.stateUntil = now + staggerDuration;
    return 'slam';
  }
  if (unit.state === AirState.STAGGERED && now >= unit.stateUntil) {
    unit.state = AirState.RECOVERING;
    unit.grappledBy = null;
    return 'recover';
  }
  return null;
}
export function orbitGround(unit, center, angle, radius=1.4) {
  if (unit.role !== Roles.ORBIT) throw new Error('Ground orbit requires orbit role');
  unit.x = center.x + Math.cos(angle)*radius;
  unit.z = center.z + Math.sin(angle)*radius;
  unit.height = 0;
  unit.state = AirState.GROUNDED;
  return unit;
}
