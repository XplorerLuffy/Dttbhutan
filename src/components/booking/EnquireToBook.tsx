import Link from "next/link";
import { getCompany } from "@/lib/content";
import { whatsappLink } from "@/lib/whatsapp";

/** "Book by email" or "Book on WhatsApp", for a guide, room or vehicle: no account and no form to fill twice. */
export default async function EnquireToBook({ title, what }: { title: string; what: string }) {
  const company = await getCompany();
  const message = `I'd like to book ${what}. My dates are: `;
  const whatsapp = whatsappLink(company.whatsapp || company.phone, `Hello, ${message}`);
  return (
    <div className="card space-y-3">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-stone-600">Send us your dates and we&apos;ll confirm availability and price.</p>
      <Link href={`/contact?subject=${encodeURIComponent(`Booking request: ${what}`)}&message=${encodeURIComponent(message)}`} className="btn-primary block w-full text-center">
        Book by email
      </Link>
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-secondary block w-full text-center">
          Book on WhatsApp
        </a>
      )}
    </div>
  );
}
