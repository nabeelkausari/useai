import React from 'react';
import { describe, it, expect } from 'vitest';
import { ShareCard } from './share-card';

// Helper to recursively resolve function components and extract text content
function extractTextContent(element: React.ReactElement | string | number | null | undefined): string[] {
  if (element == null) return [];
  if (typeof element === 'string') return [element];
  if (typeof element === 'number') return [String(element)];
  if (typeof element === 'boolean') return [];

  // If the element type is a function component, call it to get the rendered output
  if (typeof element.type === 'function') {
    try {
      const rendered = (element.type as Function)(element.props);
      if (rendered) {
        return extractTextContent(rendered);
      }
      return [];
    } catch {
      return [];
    }
  }

  const texts: string[] = [];

  if (element.props?.children != null) {
    const children = Array.isArray(element.props.children)
      ? element.props.children
      : [element.props.children];

    for (const child of children) {
      texts.push(...extractTextContent(child));
    }
  }

  return texts;
}

// Helper to join all text content into a single string for substring searches
function getFullText(element: React.ReactElement): string {
  return extractTextContent(element).join('');
}

// Helper to find React elements matching a predicate in the tree,
// resolving function components along the way
function findElements(
  element: React.ReactElement,
  predicate: (el: React.ReactElement) => boolean,
): React.ReactElement[] {
  const results: React.ReactElement[] = [];

  let resolved = element;
  if (typeof element.type === 'function') {
    try {
      const rendered = (element.type as Function)(element.props);
      if (rendered && typeof rendered === 'object' && 'props' in rendered) {
        resolved = rendered;
      } else {
        return results;
      }
    } catch {
      return results;
    }
  }

  if (predicate(resolved)) results.push(resolved);

  if (resolved.props?.children != null) {
    const children = Array.isArray(resolved.props.children)
      ? resolved.props.children
      : [resolved.props.children];

    for (const child of children) {
      if (child && typeof child === 'object' && 'props' in child) {
        results.push(...findElements(child, predicate));
      }
    }
  }

  return results;
}

describe('ShareCard', () => {
  const defaultData = {
    username: 'johndoe',
    totalSessions: 42,
    totalTokens: 150000,
    streak: 7,
  };

  it('renders the username with @ prefix', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    const fullText = getFullText(tree);
    expect(fullText).toContain('@johndoe');
  });

  it('renders the branding text "useai.dev"', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    const allText = extractTextContent(tree);
    expect(allText).toContain('useai.dev');
  });

  it('renders the tagline "This is how I UseAI"', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    const allText = extractTextContent(tree);
    expect(allText).toContain('This is how I UseAI');
  });

  it('renders totalSessions as a plain number string', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    const allText = extractTextContent(tree);
    expect(allText).toContain('Sessions');
    expect(allText).toContain('42');
  });

  it('renders totalTokens formatted with K suffix for thousands', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    const allText = extractTextContent(tree);
    expect(allText).toContain('Tokens');
    expect(allText).toContain('150.0K');
  });

  it('renders streak with "days" suffix', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    const allText = extractTextContent(tree);
    expect(allText).toContain('Streak');
    expect(allText).toContain('7 days');
  });

  it('renders a dark background root container', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    expect(tree.props.style.backgroundColor).toEqual('#0f172a');
    expect(tree.props.style.color).toEqual('#f8fafc');
  });

  it('uses flex column layout for root container', () => {
    const tree = ShareCard(defaultData) as React.ReactElement;
    expect(tree.props.style.display).toEqual('flex');
    expect(tree.props.style.flexDirection).toEqual('column');
  });

  describe('with different usernames', () => {
    it('renders a username with special characters', () => {
      const data = { ...defaultData, username: 'jane_doe-123' };
      const tree = ShareCard(data) as React.ReactElement;
      const fullText = getFullText(tree);
      expect(fullText).toContain('@jane_doe-123');
    });

    it('renders an empty username', () => {
      const data = { ...defaultData, username: '' };
      const tree = ShareCard(data) as React.ReactElement;
      const fullText = getFullText(tree);
      expect(fullText).toContain('@');
    });
  });

  describe('formatNumber behavior (tested through component rendering)', () => {
    it('renders tokens below 1000 as plain numbers', () => {
      const data = { ...defaultData, totalTokens: 500 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('500');
    });

    it('renders zero tokens as "0"', () => {
      const data = { ...defaultData, totalTokens: 0 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('0');
    });

    it('renders exactly 1000 tokens with K suffix', () => {
      const data = { ...defaultData, totalTokens: 1000 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('1.0K');
    });

    it('renders 999 tokens as plain number (below threshold)', () => {
      const data = { ...defaultData, totalTokens: 999 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('999');
    });

    it('renders thousands with one decimal place', () => {
      const data = { ...defaultData, totalTokens: 1500 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('1.5K');
    });

    it('renders 999999 tokens as K (just below million threshold)', () => {
      const data = { ...defaultData, totalTokens: 999999 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('1000.0K');
    });

    it('renders exactly 1 million tokens with M suffix', () => {
      const data = { ...defaultData, totalTokens: 1_000_000 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('1.0M');
    });

    it('renders millions with one decimal place', () => {
      const data = { ...defaultData, totalTokens: 2_500_000 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('2.5M');
    });

    it('renders large millions correctly', () => {
      const data = { ...defaultData, totalTokens: 150_000_000 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('150.0M');
    });

    it('renders fractional thousands with rounding', () => {
      const data = { ...defaultData, totalTokens: 10_750 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('10.8K');
    });
  });

  describe('StatBox rendering', () => {
    it('renders three stat boxes for Sessions, Tokens, and Streak', () => {
      const tree = ShareCard(defaultData) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('Sessions');
      expect(allText).toContain('Tokens');
      expect(allText).toContain('Streak');
    });

    it('renders stat boxes with dark card background', () => {
      const tree = ShareCard(defaultData) as React.ReactElement;
      const statBoxes = findElements(tree, (el) => el.props?.style?.backgroundColor === '#1e293b');
      expect(statBoxes.length).toEqual(3);
    });

    it('renders stat box labels with muted color', () => {
      const tree = ShareCard(defaultData) as React.ReactElement;
      const labelElements = findElements(
        tree,
        (el) => el.props?.style?.fontSize === '14px' && el.props?.style?.color === '#94a3b8',
      );
      expect(labelElements.length).toEqual(3);
    });

    it('renders stat box values with large bold font', () => {
      const tree = ShareCard(defaultData) as React.ReactElement;
      const valueElements = findElements(
        tree,
        (el) => el.props?.style?.fontSize === '36px' && el.props?.style?.fontWeight === 700,
      );
      expect(valueElements.length).toEqual(3);
    });
  });

  describe('edge cases', () => {
    it('renders zero sessions', () => {
      const data = { ...defaultData, totalSessions: 0 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('0');
    });

    it('renders zero streak', () => {
      const data = { ...defaultData, streak: 0 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('0 days');
    });

    it('renders large session count as plain number', () => {
      const data = { ...defaultData, totalSessions: 99999 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('99999');
    });

    it('renders single-day streak', () => {
      const data = { ...defaultData, streak: 1 };
      const tree = ShareCard(data) as React.ReactElement;
      const allText = extractTextContent(tree);
      expect(allText).toContain('1 days');
    });
  });
});