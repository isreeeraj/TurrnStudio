import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STUDIO_CONCEPTS,
  clampScrollTarget,
  computeFrameLerp,
  getNextStudioConcept,
  normalizeWheelDelta,
  validateInquiry,
} from './turrnStudio';

test('STUDIO_CONCEPTS defines 4 dedicated work pages without fabricated clients', () => {
  assert.equal(STUDIO_CONCEPTS.length, 4);
  assert.deepEqual(
    STUDIO_CONCEPTS.map((c) => c.href),
    ['/work/aura', '/work/form', '/work/afterimage', '/work/forma'],
  );
  for (const concept of STUDIO_CONCEPTS) {
    assert.ok(
      concept.label === 'STUDIO CONCEPT' || concept.label === 'INDEPENDENT EXPERIMENT',
      `Unexpected label for ${concept.id}: ${concept.label}`,
    );
  }
});

test('getNextStudioConcept cycles cleanly across all 4 dedicated work pages', () => {
  assert.equal(getNextStudioConcept('aura').id, 'form');
  assert.equal(getNextStudioConcept('form').id, 'afterimage');
  assert.equal(getNextStudioConcept('afterimage').id, 'forma');
  assert.equal(getNextStudioConcept('forma').id, 'aura');
});

test('validateInquiry enforces required name, valid email, and minimum brief length', () => {
  assert.equal(
    validateInquiry({name: '', email: 'a@b.com', capability: 'Cinematic AI Visuals', brief: 'A cinematic launch film.'}).valid,
    false,
  );
  assert.equal(
    validateInquiry({name: 'Alex', email: 'invalid-email', capability: 'Branding', brief: 'A cinematic launch film.'}).valid,
    false,
  );
  assert.equal(
    validateInquiry({name: 'Alex', email: 'alex@studio.co', capability: 'Branding', brief: 'Too short'}).valid,
    false,
  );
  assert.deepEqual(
    validateInquiry({
      name: 'Alex Mercer',
      email: 'alex@studio.co',
      capability: 'Branding & Visual Identity',
      brief: 'Crafting a cinematic identity and campaign world for our flagship launch.',
    }),
    {valid: true},
  );
});

test('smooth-scroll math helpers clamp bounds, normalize wheel modes, and scale across refresh rates', () => {
  assert.equal(clampScrollTarget(-50, 4000, 900), 0);
  assert.equal(clampScrollTarget(3500, 4000, 900), 3100);
  assert.equal(clampScrollTarget(500, 800, 900), 0);

  assert.equal(normalizeWheelDelta(3, 1, 900), 96);
  assert.equal(normalizeWheelDelta(1000, 0, 900), 320);
  assert.equal(normalizeWheelDelta(-1000, 0, 900), -320);

  const lerp60 = computeFrameLerp(1 / 60);
  const lerp120 = computeFrameLerp(1 / 120);
  assert.ok(lerp60 > lerp120 && lerp120 > 0 && lerp60 < 0.5);
  // Two 120Hz steps should match one 60Hz step closely (frame-rate invariance)
  const twoHalfSteps = 1 - (1 - lerp120) * (1 - lerp120);
  assert.ok(Math.abs(twoHalfSteps - lerp60) < 0.001);
});

