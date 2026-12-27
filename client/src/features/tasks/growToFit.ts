const GROWS_BY_ITSELF =
  typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content') === true;

/** Older Safari cannot size a text field by its text: done by hand on every render. */
export function growToFit(field: HTMLTextAreaElement | null) {
  if (!field || GROWS_BY_ITSELF) return;
  field.style.height = 'auto';
  field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
}
