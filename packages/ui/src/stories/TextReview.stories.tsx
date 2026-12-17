import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../components/button';
import { ContextChip, ProposalBar, SelectionToolbar, TextDiff, VersionList } from '../components/text-review';

const meta: Meta<typeof TextDiff> = {
  title: 'Blocks/Text review/TextDiff', component: TextDiff,
  args: { before: 'Good writing starts with a very complicated idea.\nMake room for it.', after: 'Good writing starts with a simple idea.\nMake room for what matters.' },
  decorators: [(Story) => <div className="mx-auto max-w-3xl p-8"><Story /></div>],
};
export default meta;
type Story = StoryObj<typeof meta>;
export const InText: Story = {};
export const UnicodeWords: Story = { args: { before: 'Это красивый текст.', after: 'Это красочный текст.' } };
export const UnspacedProse: Story = { args: { before: '私は猫と犬が好きです。', after: '私は鳥と魚が好きです。' } };
export const WhitespaceReview: Story = { args: { before: 'Hello  \n  world', after: 'Hello \n    world' } };
export const FinalNewline: Story = { args: { before: 'A final thought.', after: 'A final thought.\n' } };
export const Unified: Story = { args: { view: 'unified' } };
export const SideBySide: Story = { args: { view: 'split' } };
export const Review: Story = { render: (args) => {
  const [after, setAfter] = useState(args.after);
  return <TextDiff {...args} after={after} onDiscard={(change) => setAfter(after.slice(0, change.afterStart) + change.before + after.slice(change.afterStart + change.after.length))} />;
} };
export const Selection: Story = { render: () => <div className="space-y-5"><SelectionToolbar><Button variant="ghost" size="sm">Ask</Button><Button variant="ghost" size="sm">Shorten</Button><Button variant="ghost" size="sm">Clip</Button></SelectionToolbar><ContextChip text="Make room for what matters" words={6} onRemove={() => {}} /><ProposalBar onAccept={() => {}} onReject={() => {}} onRetry={() => {}} /></div> };
export const Versions: Story = { render: () => {
  const [selected, setSelected] = useState<string[]>(['2']);
  return <VersionList selected={selected} onSelect={(id, extend) => setSelected(extend ? [...selected.slice(-1), id] : [id])} onRestore={() => {}} onStar={() => {}} versions={[{ id: '2', title: 'Tighten the introduction', author: 'Agent · Claude', time: 'Just now', added: 9, removed: 14 }, { id: '1', title: 'A first thought', author: 'You', time: '5 minutes ago', starred: true }]} />;
} };
