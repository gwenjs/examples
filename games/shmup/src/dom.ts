/** A positioned DOM element: the "sprites" of the game are CSS shapes, no image. */
export function shape(css: string, attrs: Record<string, string> = {}, children: HTMLElement[] = []): HTMLElement {
  const element = document.createElement("div");
  element.style.cssText = css;
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  for (const child of children) element.append(child);
  return element;
}

/** Centres a shape on the position of its entity. */
export const CENTERED = "position:absolute;transform:translate(-50%,-50%);";
