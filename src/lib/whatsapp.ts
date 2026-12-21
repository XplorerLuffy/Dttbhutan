/**
 * A link that opens WhatsApp to the agency with the message already typed. Returns null when no
 * number is set, so the button is left out instead of opening a chat with nobody.
 */
export function whatsappLink(number: string | null | undefined, message: string): string | null {
  const digits = (number ?? "").replace(/\D/g, "").replace(/^00/, "");
  if (digits.length < 7) return null;
  // A bare eight-digit number is a Bhutan number typed without its country code.
  const full = digits.length === 8 ? `975${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}
