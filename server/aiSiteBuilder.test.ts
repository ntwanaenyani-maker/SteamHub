import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAiBuilderProviderStatuses,
  parseAndSanitizeAiEditPlan,
} from './aiSiteBuilder.ts';

test('parseAndSanitizeAiEditPlan strips unsafe links and preserves structured site edits', () => {
  const sample = JSON.stringify({
    summary: 'Created Parent Guide and updated login notice.',
    homePagePatch: {
      theme: 'midnight',
      headline: 'Welcome to 2027 STEAM Labs',
    },
    loginPagePatch: {
      showDemoPreview: false,
      noticeBanner: 'Term 1 classes open Monday.',
    },
    newCustomPage: {
      title: 'Parent Handbook',
      subtitle: 'Quick reference',
      navLabel: 'Handbook',
      slug: 'parent handbook!',
      blocks: [
        {
          kind: 'links',
          title: 'Shortcuts',
          body: 'Tap below',
          items: [
            { label: 'Unsafe JS', value: 'javascript:alert(1)' },
            { label: 'Library', value: '#section:content' },
          ],
        },
      ],
    },
    newCustomForm: {
      title: 'Orientation RSVP',
      description: 'Confirm attendance',
      submitLabel: 'Confirm',
      successMessage: 'Confirmed',
      fields: [{ label: 'Learner Name', type: 'text', required: true }],
    },
    newAddon: {
      name: 'Quiz Timer Pro',
      category: 'Learning',
      description: 'Adds countdown clocks to quizzes',
    },
  });

  const plan = parseAndSanitizeAiEditPlan(sample, 'gemini', 'gemini-helium');
  assert.ok(plan);
  assert.equal(plan.homePagePatch?.theme, 'midnight');
  assert.equal(plan.loginPagePatch?.showDemoPreview, false);
  assert.equal(plan.newCustomPage?.slug, 'parent-handbook');
  const links = plan.newCustomPage?.blocks[0]?.items || [];
  assert.equal(links[0].value, '#section:overview');
  assert.equal(links[1].value, '#section:content');
  assert.equal(plan.newCustomForm?.fields[0].label, 'Learner Name');
  assert.equal(plan.newAddon?.name, 'Quiz Timer Pro');
});

test('getAiBuilderProviderStatuses exposes Gemini, OpenCode, and Kilo status safely', () => {
  const statuses = getAiBuilderProviderStatuses();
  assert.equal(statuses.length, 3);
  assert.deepEqual(
    statuses.map((s) => s.id),
    ['gemini', 'opencode', 'kilo']
  );
  assert.equal(statuses[0].model, 'gemini-helium');
});
