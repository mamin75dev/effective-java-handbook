import { useMemo } from 'react';
import { marked, Renderer } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import java from 'highlight.js/lib/languages/java';

hljs.registerLanguage('java', java);

export function Markdown({ tokens, source, anchors }) {
  const html = useMemo(() => {
    if (!tokens?.length) return '';
    const renderer = new Renderer();
    renderer.heading = function (token) {
      const depth = Math.max(3, token.depth);
      const id = token.anchor && anchors ? ' id="' + encodeURIComponent(token.anchor) + '"' : '';
      return '<h' + depth + id + '>' + this.parser.parseInline(token.tokens) + '</h' + depth + '>';
    };
    renderer.code = function (token) {
      const language = token.lang?.trim().split(/\s+/, 1)[0]?.toLowerCase();
      if (language !== 'java') return Renderer.prototype.code.call(this, token);
      const source = token.text.replace(/\n$/, '') + '\n';
      const { value } = hljs.highlight(source, { language: 'java' });
      return '<pre><code class="hljs language-java">' + value + '</code></pre>\n';
    };

    const rendered = marked.parser(tokens, { renderer });
    const container = document.createElement('div');
    container.append(DOMPurify.sanitize(rendered, {
      RETURN_DOM_FRAGMENT: true,
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['form', 'input', 'button', 'iframe', 'style', 'video', 'audio'],
      FORBID_ATTR: ['style', 'name'],
    }));
    for (const element of container.querySelectorAll('a[href], img[src]')) {
      const attribute = element.tagName === 'IMG' ? 'src' : 'href';
      const value = element.getAttribute(attribute);
      if (attribute === 'href' && value.startsWith('#') && anchors?.has(value.slice(1))) continue;
      try {
        const destination = new URL(value, attribute === 'src' ? source.rawReadme : source.readme);
        const allowed = attribute === 'src' ? ['https:'] : ['https:', 'http:', 'mailto:'];
        if (allowed.includes(destination.protocol)) {
          element.setAttribute(attribute, destination.href);
          continue;
        }
      } catch {
        // Keep the label when the source URL cannot be resolved.
      }
      element.removeAttribute(attribute);
    }
    return container.innerHTML;
  }, [tokens, source, anchors]);

  return html ? <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} /> : null;
}
