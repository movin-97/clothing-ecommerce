// ==============================================================================
// ELAVIN FASHION HUB — Strict Allowlist XML SVG Validator & Sanitizer
// Parses the actual XML token stream & AST (no regex-replacement sanitization).
// Preserves legitimate vector logos: paths, shapes, fills, strokes, gradients,
// clipPaths, masks, opacity, viewBox, and transparent backgrounds.
// Rejects scripts, event handlers, foreignObject, external URLs, unsafe CSS,
// dangerous data URIs, DOCTYPE/ENTITY (XXE), and malformed XML.
// ==============================================================================

export interface SvgSanitizationResult {
  valid: boolean;
  sanitizedSvg?: string;
  error?: string;
}

const MAX_SVG_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_XML_NODES = 10_000;

const ALLOWED_ELEMENTS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'title',
  'desc',
]);

// Canonical casing for re-serialization
const CANONICAL_TAG_NAMES: Record<string, string> = {
  lineargradient: 'linearGradient',
  radialgradient: 'radialGradient',
  clippath: 'clipPath',
};

const ALLOWED_ATTRIBUTES = new Set([
  'xmlns',
  'xmlns:xlink',
  'viewbox',
  'width',
  'height',
  'preserveaspectratio',
  'id',
  'class',
  'style',
  'transform',
  'opacity',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-miterlimit',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'clip-path',
  'clip-rule',
  'mask',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'spreadmethod',
  'clippathunits',
  'maskunits',
  'maskcontentunits',
  'fx',
  'fy',
  'fr',
  'vector-effect',
]);

const CANONICAL_ATTR_NAMES: Record<string, string> = {
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  spreadmethod: 'spreadMethod',
  clippathunits: 'clipPathUnits',
  maskunits: 'maskUnits',
  maskcontentunits: 'maskContentUnits',
};

const SAFE_FRAGMENT_ID_RE = /^#[a-zA-Z_][a-zA-Z0-9_.:-]*$/;
const SAFE_URL_REF_RE = /^url\(\s*#[a-zA-Z_][a-zA-Z0-9_.:-]*\s*\)$/i;
const FORBIDDEN_VALUE_RE = /(javascript:|vbscript:|data:|expression\s*\(|@import|-moz-binding|behavior\s*:)/i;
const EXTERNAL_URL_RE = /(https?:)?\/\//i;

function escapeXmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function decodeBasicEntities(val: string): string {
  return val
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

function validateAttributeValue(attrLower: string, rawVal: string): string | null {
  const decoded = decodeBasicEntities(rawVal).trim();

  // Block dangerous schemes and CSS execution vectors everywhere
  if (FORBIDDEN_VALUE_RE.test(decoded)) {
    return `Unsafe value detected in attribute '${attrLower}'.`;
  }

  // Allow XML namespace URI declarations strictly on xmlns / xmlns:xlink
  if (attrLower === 'xmlns') {
    if (decoded !== 'http://www.w3.org/2000/svg') {
      return `Invalid xmlns URI '${decoded}'.`;
    }
    return null;
  }
  if (attrLower === 'xmlns:xlink') {
    if (decoded !== 'http://www.w3.org/1999/xlink') {
      return `Invalid xmlns:xlink URI '${decoded}'.`;
    }
    return null;
  }

  // Block any other external URL reference
  if (EXTERNAL_URL_RE.test(decoded)) {
    return `External URL references are not allowed in attribute '${attrLower}'.`;
  }

  if (attrLower === 'style') {
    // Allow internal url(#id) only; reject any other url(...)
    const urlMatches = decoded.matchAll(/url\(([^)]*)\)/gi);
    for (const m of urlMatches) {
      const inner = (m[1] || '').trim().replace(/^['"]|['"]$/g, '');
      if (!SAFE_FRAGMENT_ID_RE.test(inner)) {
        return `Unsafe CSS url() reference detected in style attribute.`;
      }
    }
  }

  if (attrLower === 'clip-path' || attrLower === 'mask' || attrLower === 'fill' || attrLower === 'stroke') {
    if (/url\(/i.test(decoded) && !SAFE_URL_REF_RE.test(decoded)) {
      return `Unsafe url() reference in attribute '${attrLower}'.`;
    }
  }

  return null;
}

interface AstNode {
  tag: string;
  attrs: Array<{ name: string; value: string }>;
  children: Array<AstNode | string>;
}

/**
 * Validates and re-serializes an SVG string using a strict XML parser and allowlist.
 */
export function validateAndSanitizeSvg(input: string): SvgSanitizationResult {
  if (typeof input !== 'string' || input.trim().length === 0) {
    return { valid: false, error: 'SVG file is empty.' };
  }

  const byteLength = new TextEncoder().encode(input).byteLength;
  if (byteLength > MAX_SVG_BYTES) {
    return { valid: false, error: 'SVG file exceeds the 2 MB maximum size limit.' };
  }

  // Strip UTF-8 BOM if present
  let src = input.replace(/^\uFEFF/, '').trim();

  // Reject DOCTYPE, ENTITY (XXE / billion laughs), and xml-stylesheet processing instructions
  if (/<!DOCTYPE/i.test(src) || /<!ENTITY/i.test(src)) {
    return { valid: false, error: 'SVG files containing DOCTYPE or ENTITY declarations are not allowed.' };
  }
  if (/<\?(?!xml\s)/i.test(src)) {
    return { valid: false, error: 'SVG processing instructions are not allowed.' };
  }

  // Strip optional standard <?xml ...?> header before parsing
  src = src.replace(/^<\?xml\s[^?]*\?>\s*/i, '');
  // Strip safe XML comments (and reject comments hiding CDATA/script markers)
  if (/<!\[CDATA\[/i.test(src)) {
    return { valid: false, error: 'CDATA sections are not permitted in SVG logos.' };
  }
  src = src.replace(/<!--[\s\S]*?-->/g, '');

  const stack: AstNode[] = [];
  let root: AstNode | null = null;
  let pos = 0;
  let nodeCount = 0;

  while (pos < src.length) {
    if (nodeCount > MAX_XML_NODES) {
      return { valid: false, error: 'SVG exceeds maximum allowed complexity.' };
    }

    const lt = src.indexOf('<', pos);
    if (lt === -1) {
      const trailing = src.slice(pos).trim();
      if (trailing.length > 0 && stack.length === 0) {
        return { valid: false, error: 'Malformed SVG: unexpected trailing text.' };
      }
      break;
    }

    if (lt > pos) {
      const textChunk = src.slice(pos, lt);
      if (stack.length === 0) {
        if (textChunk.trim().length > 0) {
          return { valid: false, error: 'Malformed SVG: unexpected content before root element.' };
        }
      } else if (textChunk.length > 0) {
        const parent = stack[stack.length - 1];
        if (parent.tag === 'title' || parent.tag === 'desc') {
          parent.children.push(decodeBasicEntities(textChunk));
        } else if (textChunk.trim().length > 0) {
          return { valid: false, error: `Unexpected text content inside <${parent.tag}>.` };
        }
      }
    }

    // Closing tag
    if (src[lt + 1] === '/') {
      const gt = src.indexOf('>', lt + 2);
      if (gt === -1) {
        return { valid: false, error: 'Malformed SVG: unclosed closing tag.' };
      }
      const closeName = src.slice(lt + 2, gt).trim().toLowerCase();
      if (stack.length === 0 || stack[stack.length - 1].tag !== closeName) {
        return { valid: false, error: `Malformed SVG: mismatched closing tag </${closeName}>.` };
      }
      stack.pop();
      pos = gt + 1;
      continue;
    }

    // Opening or self-closing tag
    let gt = lt + 1;
    let inQuote: '"' | "'" | null = null;
    while (gt < src.length) {
      const ch = src[gt];
      if (inQuote) {
        if (ch === inQuote) inQuote = null;
      } else if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === '>') {
        break;
      }
      gt += 1;
    }

    if (gt >= src.length) {
      return { valid: false, error: 'Malformed SVG: unclosed tag.' };
    }

    let tagContent = src.slice(lt + 1, gt).trim();
    const selfClosing = tagContent.endsWith('/');
    if (selfClosing) {
      tagContent = tagContent.slice(0, -1).trim();
    }

    const nameMatch = tagContent.match(/^([a-zA-Z_:][a-zA-Z0-9_.:-]*)/);
    if (!nameMatch) {
      return { valid: false, error: 'Malformed SVG: invalid tag name.' };
    }

    const rawTag = nameMatch[1];
    const tagLower = rawTag.toLowerCase();

    if (!ALLOWED_ELEMENTS.has(tagLower)) {
      return { valid: false, error: `Disallowed SVG element <${rawTag}>.` };
    }

    const attrStr = tagContent.slice(rawTag.length);
    const attrs: Array<{ name: string; value: string }> = [];
    const seenAttrs = new Set<string>();
    const attrRe = /\s+([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let matchedEnd = 0;
    let match: RegExpExecArray | null;

    while ((match = attrRe.exec(attrStr)) !== null) {
      const between = attrStr.slice(matchedEnd, match.index);
      if (between.trim().length > 0) {
        return { valid: false, error: `Malformed SVG attribute syntax on <${rawTag}>.` };
      }
      matchedEnd = attrRe.lastIndex;

      const attrRaw = match[1];
      const attrLower = attrRaw.toLowerCase();
      const attrVal = match[2] ?? match[3] ?? '';

      if (attrLower.startsWith('on')) {
        return { valid: false, error: `Event-handler attribute '${attrRaw}' is not allowed in SVG logos.` };
      }

      if (attrLower === 'href' || attrLower === 'xlink:href') {
        return { valid: false, error: `Attribute '${attrRaw}' is not allowed in SVG logos.` };
      }

      if (!ALLOWED_ATTRIBUTES.has(attrLower)) {
        return { valid: false, error: `Disallowed attribute '${attrRaw}' on <${rawTag}>.` };
      }

      if (seenAttrs.has(attrLower)) {
        return { valid: false, error: `Duplicate attribute '${attrRaw}' on <${rawTag}>.` };
      }
      seenAttrs.add(attrLower);

      const valError = validateAttributeValue(attrLower, attrVal);
      if (valError) {
        return { valid: false, error: valError };
      }

      attrs.push({
        name: CANONICAL_ATTR_NAMES[attrLower] ?? attrLower,
        value: decodeBasicEntities(attrVal),
      });
    }

    if (attrStr.slice(matchedEnd).trim().length > 0) {
      return { valid: false, error: `Malformed SVG attribute syntax on <${rawTag}>.` };
    }

    // Ensure root element is strictly <svg> with valid xmlns
    if (!root) {
      if (tagLower !== 'svg') {
        return { valid: false, error: 'Root element must be <svg>.' };
      }
      if (!seenAttrs.has('xmlns')) {
        attrs.unshift({ name: 'xmlns', value: 'http://www.w3.org/2000/svg' });
      }
    } else if (tagLower === 'svg') {
      return { valid: false, error: 'Nested <svg> elements are not allowed.' };
    }

    const node: AstNode = { tag: tagLower, attrs, children: [] };
    nodeCount += 1;

    if (!root) {
      root = node;
    } else if (stack.length > 0) {
      stack[stack.length - 1].children.push(node);
    } else {
      return { valid: false, error: 'Malformed SVG: multiple root elements.' };
    }

    if (!selfClosing) {
      stack.push(node);
    }

    pos = gt + 1;
  }

  if (stack.length > 0) {
    return { valid: false, error: `Malformed SVG: unclosed tag <${stack[stack.length - 1].tag}>.` };
  }

  if (!root) {
    return { valid: false, error: 'No <svg> root element found.' };
  }

  function serialize(node: AstNode): string {
    const tagName = CANONICAL_TAG_NAMES[node.tag] ?? node.tag;
    const attrPart = node.attrs
      .map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`)
      .join('');
    if (node.children.length === 0) {
      return `<${tagName}${attrPart}/>`;
    }
    const inner = node.children
      .map((child) => (typeof child === 'string' ? escapeXmlText(child) : serialize(child)))
      .join('');
    return `<${tagName}${attrPart}>${inner}</${tagName}>`;
  }

  return { valid: true, sanitizedSvg: serialize(root) };
}
