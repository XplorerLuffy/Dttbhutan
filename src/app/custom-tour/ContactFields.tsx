"use client";

export type ContactValue = { name: string; email: string; phone: string };
export const blankContact: ContactValue = { name: "", email: "", phone: "" };

/** Who to reply to. Customers have no accounts, so each request carries these. */
export default function ContactFields({ value, onChange }: { value: ContactValue; onChange: (v: ContactValue) => void }) {
  const field = (key: keyof ContactValue, label: string, type: string, autoComplete: string, required: boolean) => (
    <div>
      <label htmlFor={`contact-${key}`} className="mb-1 block text-sm font-medium">
        {label} {!required && <span className="font-normal text-stone-500">(optional)</span>}
      </label>
      <input
        id={`contact-${key}`}
        type={type}
        autoComplete={autoComplete}
        required={required}
        value={value[key]}
        onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        className="input"
      />
    </div>
  );
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 text-sm font-semibold">Your details</legend>
      {field("name", "Name", "text", "name", true)}
      {field("email", "Email", "email", "email", true)}
      {field("phone", "Phone / WhatsApp", "tel", "tel", false)}
    </fieldset>
  );
}
