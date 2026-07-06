// Best-effort phone normalization for tel:/wa.me links. Assumes India (+91)
// when a bare 10-digit number is given, since that's this CRM's primary market.
export function digitsOnly(phone) {
  return (phone || "").replace(/\D/g, "");
}

export function toE164ish(phone) {
  let d = digitsOnly(phone);
  if (!d) return null;
  if (d.length === 10) d = "91" + d;
  else if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return d;
}

export function telHref(phone) {
  const d = toE164ish(phone);
  return d ? `tel:+${d}` : null;
}

export function waHref(phone, message) {
  const d = toE164ish(phone);
  if (!d) return null;
  const base = `https://wa.me/${d}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function mailHref(email, subject) {
  if (!email) return null;
  return subject
    ? `mailto:${email}?subject=${encodeURIComponent(subject)}`
    : `mailto:${email}`;
}
