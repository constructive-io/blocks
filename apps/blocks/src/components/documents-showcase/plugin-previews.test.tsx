import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormFieldPluginsShowcase } from './form-field-plugins-showcase';
import { MimeRendererShowcase } from './mime-renderer-showcase';
import { ThreeDPackShowcase } from './three-d-pack-showcase';

describe('JSON documents plugin previews', () => {
  it('shows validation, both binding shapes, a compatible variant, and blocked submission without the plugin', async () => {
    render(<FormFieldPluginsShowcase />);
    const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Submit coordinates' }));
    const output = screen.getByRole('status', { name: 'Submission payload' });

    submit();
    expect((await screen.findByRole('alert')).textContent).toContain('between −90 and 90');
    expect(output.textContent).toContain('No submission yet');

    fireEvent.change(screen.getByRole('spinbutton', { name: 'Origin latitude' }), { target: { value: '45' } });
    submit();
    await waitFor(() => expect(JSON.parse(output.textContent ?? '')).toEqual({
      origin: { lat: 45, lng: -122.33 },
      target_lat: 37.77,
      target_lng: -122.42,
    }));

    fireEvent.change(screen.getByLabelText('Origin field variant'), { target: { value: 'JsonEditor' } });
    expect(screen.getByRole('textbox', { name: 'Origin' })).toBeDefined();
    fireEvent.click(screen.getByLabelText('Install coordinate plugin'));
    expect(screen.getByRole('alert').getAttribute('data-block-missing-plugin')).toBe('demo:CoordinatePicker');
    submit();
    expect(output.textContent).toContain('No submission yet');
  });

  it('switches a file between preview slots and exposes responsive images, a lazy viewer, and download fallback', async () => {
    render(<MimeRendererShowcase />);
    expect(screen.getByText('notes.txt')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'notes.txt' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Full' }));
    const editor = screen.getByRole('textbox', { name: 'notes.txt' }) as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: 'Edited notes' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Card' }));
    expect(screen.getByText('Edited notes')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'terrain.svg' }));
    expect(screen.getByRole('img', { name: 'terrain.svg' }).getAttribute('srcset')).toContain('960w');
    fireEvent.click(screen.getByRole('button', { name: 'profile.plot' }));
    expect((await screen.findByRole('img', { name: 'Elevation profile' })).tagName).toBe('svg');

    fireEvent.click(screen.getByRole('button', { name: 'report.dispatch' }));
    expect(screen.getByRole('link', { name: 'Download' }).getAttribute('download')).toBe('report.dispatch');
    expect(screen.getByText(/"verified": true/)).toBeDefined();
  });

  it('switches a sample scene between lightweight and detailed previews and saves a Storage asset', async () => {
    const { container } = render(<ThreeDPackShowcase />);
    expect(screen.getByText('pyramid.obj')).toBeDefined();
    expect(container.querySelector('canvas')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Full' }));
    expect(await screen.findByText('5 vertices · 6 triangles')).toBeDefined();

    const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Save scene' }));
    submit();
    expect(await screen.findByText('This field is required')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Use sample Storage file' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview asset' }));
    await waitFor(() => expect(screen.getAllByText('5 vertices · 6 triangles')).toHaveLength(2));
    submit();
    await waitFor(() => expect(JSON.parse(screen.getByRole('status', { name: 'Scene payload' }).textContent ?? '')).toEqual({
      scene: { storageUri: 'storage://demo/pyramid.obj', filename: 'pyramid.obj', mimeType: 'model/obj' },
    }));
  });
});
