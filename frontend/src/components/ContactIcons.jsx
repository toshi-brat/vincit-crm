import { mailHref, waHref } from "../utils/contact";

const base =
  "w-6 h-6 rounded-md flex items-center justify-center transition shrink-0";

function Icon({ href, title, className, children }) {
  if (!href) return null;
  return (
    <a
      href={href}
      title={title}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel={href.startsWith("http") ? "noreferrer" : undefined}
      onClick={(e) => e.stopPropagation()}
      className={`${base} ${className}`}
    >
      {children}
    </a>
  );
}

// Compact row of WhatsApp / email icons. Renders only for contact methods
// that exist on the lead. Stops click propagation so it can sit inside
// clickable cards/rows without opening them.
export default function ContactIcons({ phone, email, message, className = "" }) {
  if (!phone && !email) return null;
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <Icon href={waHref(phone, message)} title={`WhatsApp ${phone}`} className="bg-green-50 text-green-600 hover:bg-green-100">
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
          <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5.06-1.33A10 10 0 1012 2zm0 18.2a8.16 8.16 0 01-4.16-1.14l-.3-.18-3 .79.8-2.93-.2-.3A8.19 8.19 0 1120.2 12 8.2 8.2 0 0112 20.2zm4.5-6.13c-.24-.12-1.44-.71-1.66-.8s-.39-.12-.55.12-.63.8-.78.96-.28.19-.53.06a6.6 6.6 0 01-1.95-1.2 7.3 7.3 0 01-1.36-1.69c-.14-.24 0-.37.11-.5s.24-.28.36-.42a1.6 1.6 0 00.24-.4.44.44 0 000-.42c-.06-.12-.55-1.33-.76-1.82s-.4-.42-.55-.42h-.47a.9.9 0 00-.65.3 2.7 2.7 0 00-.85 2 4.7 4.7 0 00.98 2.49 10.7 10.7 0 004.1 3.63c.57.25 1.02.4 1.37.51a3.3 3.3 0 001.5.1 2.5 2.5 0 001.63-1.15 2 2 0 00.14-1.15c-.06-.1-.22-.16-.46-.28z" />
        </svg>
      </Icon>
      <Icon href={mailHref(email, message)} title={`Email ${email}`} className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100">
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
          <path d="M2.5 4A1.5 1.5 0 001 5.5v.4l9 5.4 9-5.4v-.4A1.5 1.5 0 0017.5 4h-15z" />
          <path d="M19 7.4l-9 5.4-9-5.4V14.5A1.5 1.5 0 002.5 16h15a1.5 1.5 0 001.5-1.5V7.4z" />
        </svg>
      </Icon>
    </div>
  );
}
