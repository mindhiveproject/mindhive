// Consent.settings.review and Consent.settings.copy are written only by the
// review and copy mutations (consentReview.ts, consentCopy.ts) and by the
// sync of unedited copies (Consent.ts). Those writes go through a context
// marked here, so the Consent hooks let them through; every other write
// keeps the stored values.

const trusted = new WeakSet<object>();

export function trustedConsentContext(context: any) {
  const sudo = context.sudo();
  trusted.add(sudo);
  return sudo;
}

export function isTrustedConsentWrite(context: any) {
  return !!context && trusted.has(context);
}
