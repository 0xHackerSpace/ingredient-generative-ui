import { buildSystemPrompt } from './prompt';

describe('buildSystemPrompt', () => {
  it('lists every catalog component and the action steps', () => {
    const prompt = buildSystemPrompt();

    for (const name of [
      'Stack',
      'Card',
      'TextContent',
      'Button',
      'Table',
      'BarChart',
      'Form',
      'Input',
    ]) {
      expect(prompt).toContain(`${name}(`);
    }
    expect(prompt).toContain('@OpenUrl');
  });
});
