import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceStep, DEVICE_STAGES, getApplicableControlTasks, getSetupSteps, previousStep } from '../src/workflow.ts';
import { buildHelpPrompt, buildSetupHelpPrompt, connectionResults, DIAGNOSTIC_SCENARIOS } from '../src/diagnostics.ts';
import { resolveTheme } from '../src/theme.ts';
import { isLocalDevelopment } from '../src/development.ts';
import { readPersonalization, DEFAULT_PERSONALIZATION } from '../src/personalization.ts';
import { advanceDemo, cancelDemo, enqueueDemo, unfinishedFor } from '../src/sync.ts';
import { buildSyncPlan, isSupportedWallpaperData, MAX_ACTIVE_WALLPAPERS, MAX_WALLPAPER_BYTES, toggleWallpaperSelection, validateWallpaperFile } from '../src/wallpapers.ts';
import { clearSetupDraft, readSetupDraft, saveSetupDraft } from '../src/setupDraft.ts';

test('demo and skip controls require a development build on a known local host', () => {
  for (const host of ['localhost', '127.0.0.1', 'cleanyourtv-manager.test']) {
    assert.equal(isLocalDevelopment(true, host), true);
    assert.equal(isLocalDevelopment(false, host), false);
  }
  assert.equal(isLocalDevelopment(true, 'example.com'), false);
  assert.equal(isLocalDevelopment(true, 'cleanyourtv-manager.test.attacker.test'), false);
});

test('existing-TV adoption reaches import and finish without installation, debloat or Home changes', () => {
  assert.deepEqual(DEVICE_STAGES, ['Check computer', 'Connect and verify', 'Your current TV setup', 'Manage TV']);
  const steps = getSetupSteps('existing');
  const visited = [steps[0].id];
  while (visited.at(-1) !== 'finish-securely') {
    const next = advanceStep('existing', visited.at(-1));
    assert.ok(!visited.includes(next), 'adoption must not loop');
    visited.push(next);
  }
  assert.deepEqual(visited, ['computer-readiness', 'prepare-tv', 'connect-identify', 'compatibility', 'review-import', 'finish-securely']);
  assert.equal(getSetupSteps('new').length, 11);
  assert.deepEqual(getSetupSteps('new').slice(-3).map((step) => [step.id, step.number]), [['personalize', 9], ['appearance', 10], ['finish-securely', 11]]);
  assert.equal(steps.at(-1).number, 6, 'the existing-TV helper must keep its own sequence');
  assert.equal(advanceStep('existing', 'finish-securely'), 'finish-securely');
  assert.equal(previousStep('existing', 'computer-readiness'), 'computer-readiness');
});

test('wallpaper selection preserves the local library and reviews exact TV additions and removals', () => {
  const library = Array.from({ length: 101 }, (_, index) => `wallpaper-${index}`);
  const current = library.slice(0, 4);
  let selected = toggleWallpaperSelection(current, library[1]);
  selected = toggleWallpaperSelection(selected, library[4]);
  assert.deepEqual(buildSyncPlan(current, selected), {
    additions: [library[4]], removals: [library[1]], unchanged: [library[0], library[2], library[3]],
  });
  const full = library.slice(0, MAX_ACTIVE_WALLPAPERS);
  assert.throws(() => toggleWallpaperSelection(full, library[100]), /100 active wallpapers in total/);
  assert.equal(toggleWallpaperSelection(full, library[0]).length, 99);
  assert.equal(library.length, 101, 'the TV limit must not delete local images');
  assert.deepEqual(current, library.slice(0, 4), 'previewing must not mutate the sample TV inventory');
});

test('browser import rejects empty, oversized, unsupported and disguised image files', () => {
  const file = { name: 'photo.jpg', size: MAX_WALLPAPER_BYTES, type: 'image/jpeg' };
  assert.equal(validateWallpaperFile(file), null);
  assert.match(validateWallpaperFile({ ...file, size: 0 }), /empty/);
  assert.match(validateWallpaperFile({ ...file, size: file.size + 1 }), /10\.49 MB/);
  assert.match(validateWallpaperFile({ ...file, name: 'photo.svg' }), /JPEG/);
  assert.match(validateWallpaperFile({ ...file, type: 'text/html' }), /JPEG/);
  assert.equal(isSupportedWallpaperData(new TextEncoder().encode('<script>')), false);
  assert.equal(isSupportedWallpaperData(Uint8Array.from([0xff, 0xd8, 0xff])), true);
  assert.equal(isSupportedWallpaperData(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])), true);
});

test('connection diagnostics stop at the failed check and keep later evidence unverified', () => {
  assert.ok(connectionResults(null).every((check) => check.status === 'not-run'));
  for (const [scenario, { failed }] of Object.entries(DIAGNOSTIC_SCENARIOS)) {
    assert.deepEqual(connectionResults(scenario).map((check) => check.status), Array.from({ length: 5 }, (_, index) => failed < 0 || index < failed ? 'passed' : index === failed ? 'failed' : 'not-run'));
  }
  const prompt = buildHelpPrompt('Connect the selected TV', 'identity-changed');
  assert.match(prompt, /4\. Device identity and firmware: failed/);
  assert.match(prompt, /5\. Read-only inventory: not-run/);
  assert.match(prompt, /UI preview results/);
});

test('theme choice respects explicit preferences and safely defaults to dark', () => {
  assert.equal(resolveTheme(null, false), 'dark');
  assert.equal(resolveTheme('invalid', false), 'dark');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('system', true), 'dark');
});

test('control checks exclude confirmed feature disables while preserving essential controls and accessories', () => {
  const all = getApplicableControlTasks([]).map((task) => task.id);
  assert.ok(all.includes('voice') && all.includes('casting'), 'proposed or unverified disables must leave their checks visible');
  const withoutCasting = getApplicableControlTasks(['casting']).map((task) => task.id);
  assert.ok(!withoutCasting.includes('casting'));
  assert.ok(withoutCasting.includes('voice') && withoutCasting.includes('accessories'));
  const disabled = getApplicableControlTasks(['voice', 'casting', 'unknown', 'settings', 'inputs']);
  assert.deepEqual(disabled.map((task) => task.id), ['navigation', 'home-settings', 'inputs', 'apps', 'accessories', 'restart']);
  assert.ok(disabled.every((task) => task.optional || ['navigation', 'home-settings', 'restart'].includes(task.id)));
  assert.deepEqual(getApplicableControlTasks([]).map((task) => task.id), all, 're-enabled features return to the checklist');
});

test('help prompts reflect current failures, exclusions and sync outcomes without inventing success', () => {
  const failed = buildHelpPrompt('Connection', 'authorization-required');
  assert.match(failed, /3\. Debugging authorized \/ paired: failed/);
  assert.match(failed, /Latest outcome: Authorization required/);
  const retry = buildHelpPrompt('Connection', 'authorized');
  assert.doesNotMatch(retry, /: failed/);
  assert.match(retry, /Latest outcome: All connection checks pass/);
  const checks = buildSetupHelpPrompt('functionality', { 'Control results': 'Navigation: works', 'Excluded checks': 'Voice: intentionally disabled, not Passed', 'Current issue': 'Casting failed', Mode: 'demo' });
  assert.match(checks, /Excluded checks: Voice: intentionally disabled, not Passed/);
  assert.match(checks, /Current issue: Casting failed/);
  const sync = buildSetupHelpPrompt('appearance', { 'Sync status': 'wallpapers: failed, transferring, 2\/5', 'Current issue': 'Retry or cancel the failed job.' });
  assert.match(sync, /Sync status: wallpapers: failed/);
  assert.match(sync, /Retry or cancel the failed job/);
  assert.match(sync, /never real device evidence/);
});


test('personalization keeps Home and screensaver values independent and validates saved drafts', () => {
  const draft = readPersonalization({ wallpaper: false, wallpaper_dim: 40, clock_wallpaper_dim: 0, dock_opacity: 60, home_idle_clock_minutes: 5, clock_wallpaper: true, clock_format: '24', wallpaper_order: 'sequential', unexpected: 'ignored' });
  assert.equal(draft.wallpaper, false);
  assert.equal(draft.wallpaper_dim, 40);
  assert.equal(draft.clock_wallpaper_dim, 0);
  assert.equal(draft.dock_opacity, 60);
  assert.equal(draft.clock_wallpaper, true);
  assert.equal(draft.clock_format, '24');
  assert.equal('unexpected' in draft, false);
  const invalid = readPersonalization({ wallpaper_dim: 91, dock_opacity: 20, home_idle_clock_minutes: 1.5, clock_wallpaper: 'yes', clock_format: 'wrong', columns: 9 });
  assert.deepEqual(invalid, DEFAULT_PERSONALIZATION);
});

test('setup drafts save choices locally, restore safely and handle unavailable storage', () => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const entries = new Map();
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const key = 'cytv-setup-draft-v1';
    const draft = {
      stepId: 'personalize', nickname: 'Lounge', deviceId: 'sample-living-room',
      controlMethod: 'phone', connectionMethod: 'network', preparation: ['power', 'control'],
      keptFeatures: ['promotions', 'voice'], wallpaperIds: ['local-photo-1'], updatedAt: '2026-01-01T12:00:00Z',
    };
    assert.equal(readSetupDraft(), null);
    assert.equal(saveSetupDraft(draft), true);
    const serialized = JSON.parse(storage.getItem(key));
    assert.deepEqual(serialized, draft);
    assert.deepEqual(Object.keys(serialized).sort(), ['connectionMethod', 'controlMethod', 'deviceId', 'keptFeatures', 'nickname', 'preparation', 'stepId', 'updatedAt', 'wallpaperIds'].sort());
    const restored = readSetupDraft();
    assert.equal(restored.stepId, draft.stepId);
    assert.equal(restored.nickname, draft.nickname);
    assert.equal(restored.deviceId, draft.deviceId);
    assert.equal(restored.controlMethod, draft.controlMethod);
    assert.equal(restored.connectionMethod, draft.connectionMethod);
    assert.deepEqual(restored.preparation, draft.preparation);
    assert.deepEqual(restored.wallpaperIds, draft.wallpaperIds);
    assert.ok(restored.keptFeatures.includes('voice'));

    storage.setItem(key, '{broken json');
    assert.equal(readSetupDraft(), null);
    storage.setItem(key, JSON.stringify({ ...draft, stepId: 'not-a-step' }));
    assert.equal(readSetupDraft(), null);
    storage.setItem(key, JSON.stringify({ ...draft, nickname: 'x'.repeat(90), deviceId: 'unknown-device', preparation: ['power', 'invalid'], wallpaperIds: ['one', 'one', 3] }));
    const sanitized = readSetupDraft();
    assert.equal(sanitized.nickname.length, 80);
    assert.equal(sanitized.deviceId, '');
    assert.deepEqual(sanitized.preparation, ['power']);
    assert.deepEqual(sanitized.wallpaperIds, ['one']);
    clearSetupDraft();
    assert.equal(readSetupDraft(), null);

    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('storage blocked'); } });
    assert.equal(readSetupDraft(), null);
    assert.equal(saveSetupDraft(draft), false);
    assert.doesNotThrow(() => clearSetupDraft());
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
  }
});

function demoJob(id, targetId = 'tv-one', kind = 'wallpapers') {
  return { id, targetId, targetName: targetId, kind, status: 'queued', stage: 'preparing', completed: 0, total: kind === 'wallpapers' ? 2 : 1, ...(kind === 'wallpapers' ? { wallpaperIds: ['one', 'two'] } : { settings: { ...DEFAULT_PERSONALIZATION } }) };
}

test('background jobs preserve reviewed snapshots and serialize changes per TV', () => {
  const proposed = demoJob('photos');
  let jobs = enqueueDemo([], proposed);
  proposed.wallpaperIds.push('later-edit');
  assert.deepEqual(jobs[0].wallpaperIds, ['one', 'two']);
  jobs = enqueueDemo(jobs, demoJob('settings', 'tv-one', 'settings'));
  jobs = enqueueDemo(jobs, demoJob('other-tv', 'tv-two'));
  assert.throws(() => enqueueDemo(jobs, demoJob('duplicate')), /pending job/);
  jobs = advanceDemo(jobs);
  assert.deepEqual(jobs.map((job) => job.status), ['running', 'queued', 'running']);
  assert.equal(unfinishedFor(jobs, 'tv-one'), true);
  jobs = jobs.map((job) => job.id === 'photos' ? { ...job, status: 'failed' } : job);
  jobs = advanceDemo(jobs);
  assert.equal(jobs[1].status, 'queued', 'a failed wallpaper job must hold settings for that TV');
  jobs = jobs.map((job) => job.id === 'photos' ? { ...job, status: 'queued' } : job);
  for (let tick = 0; tick < 15; tick++) jobs = advanceDemo(jobs);
  assert.ok(jobs.every((job) => job.status === 'completed'));
  assert.equal(unfinishedFor(jobs, 'tv-one'), false);
});

test('cancelling wallpaper sync cancels dependent settings but preserves other TVs and completed jobs', () => {
  let jobs = [demoJob('photos'), demoJob('settings', 'tv-one', 'settings'), demoJob('other', 'tv-two')];
  jobs = cancelDemo(jobs, 'photos');
  assert.deepEqual(jobs.map((job) => job.status), ['cancelled', 'cancelled', 'queued']);
  const finished = [{ ...demoJob('done'), status: 'completed' }];
  assert.deepEqual(cancelDemo(finished, 'done'), finished);
  assert.throws(() => enqueueDemo([], { ...demoJob('large'), wallpaperIds: Array(101).fill('image') }), /incomplete/);
});
