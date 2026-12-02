/**
 * Minimal ObjTree-style XML serializer, matching the convention the ViyarPro
 * converter uses (XML.ObjTree.writeXML):
 *   - a key prefixed with '-' becomes an attribute
 *   - '#text' becomes the element's text content
 *   - a nested object becomes a child element
 *   - an array becomes repeated child elements of the same name
 * Insertion order is preserved, so attributes are emitted before children as
 * long as callers put '-attr' keys first.
 */

export type XmlNode = { [key: string]: XmlValue };
type XmlValue = string | number | boolean | XmlNode | XmlNode[];

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isNode(v: XmlValue): v is XmlNode {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function serializeElement(name: string, node: XmlNode, indent: string): string {
  const attrs: string[] = [];
  const children: string[] = [];
  let text: string | null = null;

  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('-')) {
      attrs.push(`${key.slice(1)}="${esc(String(value))}"`);
    } else if (key === '#text') {
      text = esc(String(value));
    } else if (Array.isArray(value)) {
      for (const item of value) children.push(serializeElement(key, item, indent + '\t'));
    } else if (isNode(value)) {
      children.push(serializeElement(key, value, indent + '\t'));
    } else {
      children.push(`${indent}\t<${key}>${esc(String(value))}</${key}>`);
    }
  }

  const open = `<${name}${attrs.length ? ' ' + attrs.join(' ') : ''}`;
  if (text !== null) return `${indent}${open}>${text}</${name}>`;
  if (children.length === 0) return `${indent}${open} />`;
  return `${indent}${open}>\n${children.join('\n')}\n${indent}</${name}>`;
}

export function writeXml(root: XmlNode, decl: string): string {
  const [name, node] = Object.entries(root)[0];
  return `${decl}\n${serializeElement(name, node as XmlNode, '')}`;
}
