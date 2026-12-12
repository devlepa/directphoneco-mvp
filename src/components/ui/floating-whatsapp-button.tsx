import { getConfiguredWhatsAppContact } from "@/lib/whatsapp";

type FloatingWhatsAppButtonProps = {
  className?: string;
  message?: string;
  positionClassName?: string;
};

export function FloatingWhatsAppButton({
  className = "",
  message,
  positionClassName = "bottom-4 right-4 sm:bottom-6 sm:right-6",
}: FloatingWhatsAppButtonProps) {
  const contact = getConfiguredWhatsAppContact(message);
  if (!contact) return null;

  return (
    <a
      href={contact.href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Contactar a DirectPhone CO por WhatsApp al ${contact.displayNumber}`}
      title="Hablar con DirectPhone CO por WhatsApp"
      className={`fixed z-40 inline-flex size-14 items-center justify-center rounded-full border border-black/10 bg-[#25D366] text-black shadow-[0_16px_45px_rgba(0,0,0,0.25)] transition hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(0,0,0,0.3)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black sm:size-16 ${positionClassName} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="size-7 fill-current sm:size-8"
      >
        <path d="M16.04 3A12.77 12.77 0 0 0 5.1 22.35L3 30l7.84-2.05A12.76 12.76 0 1 0 16.04 3Zm0 23.36c-1.87 0-3.7-.5-5.3-1.45l-.38-.22-4.65 1.22 1.24-4.52-.25-.4a10.57 10.57 0 1 1 9.34 5.37Zm5.8-7.92c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.31-.82 1.03-1 1.24-.19.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.57a9.54 9.54 0 0 1-1.76-2.19c-.18-.32-.02-.49.14-.65.14-.14.32-.37.47-.55.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.71-1.72-.98-2.35-.25-.62-.52-.54-.71-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.08-1.11 2.64s1.14 3.07 1.29 3.28c.16.21 2.24 3.41 5.42 4.78.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.88-.77 2.14-1.51.27-.74.27-1.37.19-1.51-.08-.13-.29-.21-.61-.37Z" />
      </svg>
    </a>
  );
}
