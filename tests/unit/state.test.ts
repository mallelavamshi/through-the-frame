import { describe, it, expect } from 'vitest';
import { nextState } from '../../src/core/state';

describe('nextState', () => {
  it('walks the happy path gallery → entering → world → exiting → gallery', () => {
    expect(nextState('gallery', { type: 'click-painting', world: 'vangogh' })).toBe('entering');
    expect(nextState('entering', { type: 'transition-done' })).toBe('world');
    expect(nextState('world', { type: 'exit' })).toBe('exiting');
    expect(nextState('exiting', { type: 'transition-done' })).toBe('gallery');
  });
  it('goes to error when a world fails to load, and back to gallery on dismiss', () => {
    expect(nextState('entering', { type: 'load-failed' })).toBe('error');
    expect(nextState('error', { type: 'dismiss-error' })).toBe('gallery');
  });
  it('ignores events during transitions', () => {
    expect(nextState('entering', { type: 'click-painting', world: 'seurat' })).toBe('entering');
    expect(nextState('entering', { type: 'exit' })).toBe('entering');
    expect(nextState('exiting', { type: 'click-painting', world: 'hokusai' })).toBe('exiting');
    expect(nextState('exiting', { type: 'exit' })).toBe('exiting');
  });
  it('ignores painting clicks while inside a world and exit while in the gallery', () => {
    expect(nextState('world', { type: 'click-painting', world: 'seurat' })).toBe('world');
    expect(nextState('gallery', { type: 'exit' })).toBe('gallery');
  });
});

describe('intro', () => {
  it('the museum arrival hands over to the gallery on intro-done, and ignores everything else', () => {
    expect(nextState('intro', { type: 'intro-done' })).toBe('gallery');
    expect(nextState('intro', { type: 'click-painting', world: 'vangogh' })).toBe('intro');
    expect(nextState('intro', { type: 'exit' })).toBe('intro');
    expect(nextState('gallery', { type: 'intro-done' })).toBe('gallery');
  });
});
