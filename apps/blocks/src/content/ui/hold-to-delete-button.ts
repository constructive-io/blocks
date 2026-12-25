import { definePrimitiveDocs } from '@/lib/primitive-docs';

export const holdToDeleteButtonDocs = definePrimitiveDocs({
  name: 'hold-to-delete-button',
  stateModel: 'host-owned',
  whenToUse: [
    'Use Hold To Delete Button as the final commit of an irreversible action, after the person has already reviewed what will be removed.',
    'Use Alert Dialog when the action needs an explanation and a choice rather than a deliberate gesture.',
  ],
  usage: {
    demo: 'BasicHoldToDeleteButtonDemo',
    description: 'Start the deletion in onComplete, which runs once the button has been held for the full duration.',
  },
  state: {
    title: 'Host-owned deletion state',
    description:
      'Set deleting while the request is in flight to keep the button filled and disabled. Return it to false to reset the button if the request fails.',
    demo: 'BasicHoldToDeleteButtonDemo',
  },
  examples: [
    {
      title: 'Custom labels and duration',
      description: 'Name the thing being deleted, and lengthen the hold for higher-stakes actions.',
      demo: 'HoldToDeleteButtonLabelsDemo',
    },
    {
      title: 'Disabled',
      description: 'Keep the button disabled until any required confirmation or verification is complete.',
      demo: 'DisabledHoldToDeleteButtonDemo',
    },
  ],
  accessibility: [
    'Hold Space or Enter to complete the action from the keyboard. Releasing early or moving focus cancels it.',
    'Assistive technology that sends a single click arms a confirmation, and a second click within six seconds completes it.',
    'The progress fill steps instead of animating when reduced motion is preferred.',
  ],
  api: [
    {
      name: 'HoldToDeleteButton',
      description: 'A destructive button that only completes after a sustained press.',
      props: [
        { name: 'onComplete', type: '() => void', required: true, description: 'Runs when the hold or two-step confirmation completes.' },
        { name: 'deleting', type: 'boolean', default: 'false', description: 'Shows the busy state and blocks interaction.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Prevents starting a hold.' },
        { name: 'holdDuration', type: 'number', default: '1600', description: 'Milliseconds the button must be held.' },
        { name: 'label', type: 'string', default: "'Hold to delete'", description: 'Idle label and accessible name.' },
        { name: 'deletingLabel', type: 'string', default: "'Deleting…'", description: 'Label while deleting.' },
        { name: 'confirmLabel', type: 'string', default: "'Confirm permanent deletion'", description: 'Label after a first assistive click.' },
        { name: 'confirmAnnouncement', type: 'string', description: 'Screen reader announcement after a first assistive click.' },
      ],
    },
  ],
});
