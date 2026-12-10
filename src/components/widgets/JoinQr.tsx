/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <TerminAbstimmenQr recordId={<id of the umfragen record>} size="34vh" />   → #/public/termin-abstimmen?…=<that record>
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „termin-abstimmen“ for ONE umfragen record — Teilnehmende öffnen den Link einer Umfrage ohne Anmeldung und sehen nur diese eine Umfrage mit ihren Terminen. Die Tabelle zeigt oben die Termine und darunter d */
export function TerminAbstimmenQr({ recordId, ...qr }: ForRecord) {
  return <PublicPageQr entity="umfragen" recordId={recordId} page="termin-abstimmen" {...qr} />;
}
export function useTerminAbstimmenLink(recordId: string | null | undefined) {
  return usePublicPageLink('umfragen', recordId, 'termin-abstimmen');
}
