/**
 * useTerminAbstimmenPage — the workings of the public page „termin-abstimmen“, generated from the plan.
 * (designed page hook — a view `src/pages/public/TerminAbstimmenView.tsx` draws what it returns; without one the
 *  generated page `designed/TerminAbstimmen` draws it)
 *
 * Teilnehmende öffnen den Link einer Umfrage ohne Anmeldung und sehen nur diese eine Umfrage mit ihren Terminen. Die Tabelle zeigt oben die Termine und darunter die Namen aller bisherigen Teilnehmenden mit ihren Antworten. In der letzten Zeile tragen sie ihren Vor- und Nachnamen ein und wählen je Termin Ja, Vielleicht oder Nein. Ein Klick speichert die ganze Zeile, und sie erscheint sofort in der Tabelle. Unter jedem Termin steht die Anzahl Ja und Vielleicht, der Termin mit den meisten Ja ist hervorgehoben. Ist die Umfrage geschlossen, zeigt die Seite den finalen Termin und die Tabelle, abstimmen geht nicht mehr.
 *
 * A surface draws what this returns and nothing else: it loads no config, makes no port,
 * reads no link and sends nothing itself.
 *
 *   const page = useTerminAbstimmenPage();
 *   switch (page.state) { case 'open': …; case 'sent': …; case 'closed': …; … }
 *
 * States: loading · unavailable (not published, or it could not be read — `retry`) ·
 * missing-link (opened without its record) · empty (nothing to answer yet) · open (the
 * visitor answers) · sent (this device has answered) · closed (the result).
 */
import { useOptionVote, VOTES, type JourneyRecord, type OptionVoteView } from '@/lib/journey';
import type { PublicPageBase } from '@/lib/journey/usePublicPage';
import { frameHeading, frameState, usePageFacts, usePageFrame, usePageLists, type PageList, type PageListDef } from '@/lib/journey/pageFrame';

export const TerminAbstimmenSlug = 'termin-abstimmen';

export type TerminAbstimmenState = 'loading' | 'unavailable' | 'missing-link' | 'empty' | 'open' | 'sent' | 'closed';
export type TerminAbstimmenFactKey = 'beschreibung' | 'ort';

export interface TerminAbstimmenFact {
  key: TerminAbstimmenFactKey;
  /** the field's label in the structure */
  label: string;
  /** the value as text (dates and choices formatted); never empty — an empty field is no fact */
  text: string;
}

export interface TerminAbstimmenPage {
  state: TerminAbstimmenState;
  /** the link record's name (its „titel“), else the page's own title */
  heading: string;
  /** the page's sentence under the heading (the owner's words, Seitenverwaltung) */
  lead: string;
  /** what the page says about its link record, in the plan's order; only filled fields */
  facts: TerminAbstimmenFact[];
  fact(key: TerminAbstimmenFactKey): string;
  /** the link record, once read */
  record: JourneyRecord | null;
  /** the vote: options, everybody's answers, the visitor's input and send, what this device sent */
  vote: OptionVoteView;
  /** the lists the page shows beside its main part, by entity — narrowed to the link record and ordered (draw
   *  them where they help the visitor; `text(r, key)` reads a field, a reference by its record's name) */
  lists: Record<string, PageList>;
  retry(): void;
  base: PublicPageBase;
}

const FACTS: Array<{ key: TerminAbstimmenFactKey; label: string }> = [  { key: 'beschreibung', label: "Beschreibung" },  { key: 'ort', label: "Ort" },];

/** the lists the page shows beside its main part (the plan's display lists) */
const LISTS_READ: PageListDef[] = [];

export function useTerminAbstimmenPage(): TerminAbstimmenPage {
  // the frame (base, door); the vote reads its link record itself (its parent), the frame says its facts
  const frame = usePageFrame(TerminAbstimmenSlug, null);
  const { base } = frame;
  const vote = useOptionVote({ port: base.port, vote: VOTES[TerminAbstimmenSlug], parentId: base.linkedId, draftKey: TerminAbstimmenSlug });
  const record = vote.parent;
  const { facts, fact } = usePageFacts(record, FACTS);
  const lists = usePageLists(base.port, base.linkedId, LISTS_READ);
  const state: TerminAbstimmenState = frameState(base, frame.head)
    ?? (vote.status === 'loading' ? 'loading'
      : vote.status === 'error' ? 'unavailable'
        : vote.status === 'empty' ? 'empty'
          : vote.status === 'closed' ? 'closed'
            : vote.status === 'done' ? 'sent' : 'open');
  return {
    state,
    heading: frameHeading(base, record, 'titel'),
    lead: base.description,
    facts,
    fact,
    record,
    vote,
    lists,
    retry: vote.reload,
    base,
  };
}
