// Generated from the plan — the page „termin-abstimmen“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedVote } from '@/components/public/DesignedVote';
import { PAGE_BLOCKS } from '@/config/designs';
import { useTerminAbstimmenPage } from '@/lib/journey/pages/TerminAbstimmen';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { vote: DesignedVote } as unknown as BlockDrawers;

export default function TerminAbstimmen() {
  return <DesignedPage slug="termin-abstimmen" blocks={PAGE_BLOCKS['termin-abstimmen']} page={useTerminAbstimmenPage()} draw={DRAW} />;
}
