import { describe, expect, it } from 'vitest';
import { easeTurn, flingGoal, follow, nextView, turnDuration, VIEW_CAMERAS } from '../../src/lib/pose';

describe('turning the figure', () => {
  it('double taps walk once around: front, 3/4, side, back, front', () => {
    expect(nextView(VIEW_CAMERAS.front)).toBe('three-quarter');
    expect(nextView(VIEW_CAMERAS['three-quarter'])).toBe('side');
    expect(nextView(VIEW_CAMERAS.side)).toBe('back');
    expect(nextView(VIEW_CAMERAS.back)).toBe('front');
  });
  it('goes on to the next view round from a free angle', () => {
    expect(nextView({ yaw: 60, pitch: 5 })).toBe('side');
    expect(nextView({ yaw: -90, pitch: 0 })).toBe('front');
    expect(nextView(VIEW_CAMERAS.top)).toBe('three-quarter');
  });
  it('eases from rest to rest', () => {
    expect(easeTurn(0)).toBe(0);
    expect(easeTurn(0.5)).toBeCloseTo(0.5);
    expect(easeTurn(1)).toBe(1);
    expect(easeTurn(0.01)).toBeLessThan(0.0001);
  });
  it('takes longer for longer turns, the short way round', () => {
    const quarter = turnDuration(VIEW_CAMERAS.front, VIEW_CAMERAS.side);
    expect(turnDuration(VIEW_CAMERAS.front, VIEW_CAMERAS.back)).toBeGreaterThan(quarter);
    expect(turnDuration({ yaw: 170, pitch: 0 }, { yaw: -170, pitch: 0 })).toBeLessThan(quarter);
  });
  it('follows at the same pace at any frame rate', () => {
    const goal = { yaw: 90, pitch: 0 };
    let slow = { yaw: 0, pitch: 0 };
    let fast = { yaw: 0, pitch: 0 };
    for (let i = 0; i < 3; i++) slow = follow(slow, goal, 32, 45);
    for (let i = 0; i < 12; i++) fast = follow(fast, goal, 8, 45);
    expect(slow.yaw).toBeCloseTo(fast.yaw, 6);
  });
  it('limits a hard swipe and never tips past the pitch limits', () => {
    const g = flingGoal({ yaw: 0, pitch: 80 }, 99, 99);
    expect(g.yaw).toBeLessThanOrEqual(150);
    expect(g.pitch).toBeLessThanOrEqual(90);
  });
});
