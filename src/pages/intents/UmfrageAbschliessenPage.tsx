/**
 * Umfrage abschließen — 3-Schritt-Wizard.
 * Steps: 1) Offene Umfrage wählen → 2) Finalen Termin wählen → 3) Prüfen & schließen.
 * Reads: umfragen, terminvorschlaege. Writes: umfragen (finaler_termin, status=geschlossen).
 * Composes: IntentWizardShell, WizardStep, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, refersTo } from '@/lib/journey';
import { useUmfrageAbschliessenFlow } from '@/lib/journey/flows/UmfrageAbschliessen';
import { tx } from '@/i18n';

function slot(iso: string | null): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'dd.MM.yyyy HH:mm');
  } catch {
    return iso;
  }
}

export default function UmfrageAbschliessenPage() {
  const [step, setStep] = useState(1);
  const [umfrageId, setUmfrageId] = useState<string | null>(null);

  const flow = useUmfrageAbschliessenFlow({
    steps: { umfragen: 1, finaler_termin: 2 },
    items: {
      umfragen: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: fieldText(r, 'ort') || undefined,
      }),
      finaler_termin: r => {
        const von = slot(fieldDate(r, 'beginn'));
        const bis = slot(fieldDate(r, 'ende'));
        return { id: r.id, title: von, subtitle: bis ? tx`bis ${bis}` : undefined };
      },
    },
    where: {
      finaler_termin: r => (umfrageId ? refersTo(r, 'umfrage', umfrageId) : true),
    },
  });

  const umfragePick = flow.pick('umfragen');
  const terminPick = flow.pick('finaler_termin');
  const umfrageTitel = umfrageId ? flow.picks.umfragen.labelOf(umfrageId) : undefined;
  const terminId = terminPick.selectedId as string | null | undefined;
  const terminLabel = terminId ? flow.picks.finaler_termin.labelOf(terminId) : undefined;

  return (
    <IntentWizardShell
      title={tx('Umfrage abschließen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Wähle den finalen Termin und schließe die Umfrage für weitere Stimmen.'),
        needs: [tx('Eine offene Umfrage'), tx('Den Termin, der gelten soll')],
      }}
    >
      <WizardStep label={tx('Umfrage')} description={tx('Welche offene Umfrage möchtest du abschließen?')}>
        <EntitySelectStep
          {...flow.picks.umfragen.select}
          {...umfragePick}
          onSelect={id => {
            setUmfrageId(id);
            umfragePick.onSelect(id);
          }}
          searchPlaceholder={tx('Titel oder Ort …')}
          emptyText={tx('Es gibt keine offene Umfrage.')}
        />
      </WizardStep>
      <WizardStep label={tx('Finaler Termin')} description={tx('Welcher Terminvorschlag soll gelten?')}>
        {umfrageId ? (
          <div className="space-y-4">
            {umfrageTitel && (
              <p className="text-sm text-muted-foreground">{tx`Umfrage: ${umfrageTitel}`}</p>
            )}
            <EntitySelectStep
              {...flow.picks.finaler_termin.select}
              {...terminPick}
              emptyText={tx('Diese Umfrage hat noch keine Terminvorschläge.')}
            />
            <StepNav
              onBack={() => setStep(1)}
              onNext={() => flow.validateStep(2)}
              nextStepLabel={tx('Prüfen')}
            />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status'), value: tx('Geschlossen') }]}
            whatHappensNext={tx('Die Umfrage wird geschlossen — danach kann niemand mehr abstimmen.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          facts={[
            ...(umfrageTitel ? [{ label: tx('Umfrage'), value: umfrageTitel }] : []),
            ...(terminLabel ? [{ label: tx('Finaler Termin'), value: terminLabel }] : []),
            { label: tx('Status'), value: tx('Geschlossen') },
          ]}
          whatHappensNext={tx('Abstimmen ist nicht mehr möglich; die Seite zeigt den finalen Termin.')}
          next={[
            { label: tx('Weitere Umfrage abschließen'), onClick: () => { setUmfrageId(null); flow.reset(); setStep(1); } },
            { label: tx('Neue Umfrage anlegen'), href: '#/intents/umfrage-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
