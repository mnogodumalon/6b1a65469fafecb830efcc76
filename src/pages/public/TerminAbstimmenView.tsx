import type { ReactNode } from 'react';
import { IconLoader2, IconTrophy } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import { formatDateTime } from '@/lib/formatters';
import type { JourneyRecord } from '@/lib/journey';
import { useTerminAbstimmenPage } from '@/lib/journey/pages/TerminAbstimmen';
import { Bound } from '@/components/blocks/Bound';
import { SuccessCard } from '@/components/blocks/SuccessStep';
import { PublicShell } from '@/components/PublicShell';

export default function TerminAbstimmenView() {
  const page = useTerminAbstimmenPage();
  const v = page.vote;

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'unavailable') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Umfrage konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">{tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}</p>
      </PublicShell>
    );
  }

  const full = (o: JourneyRecord): string => {
    const t = v.titleOf(o);
    return [t.title, t.subtitle].filter(Boolean).join(', ');
  };
  const closed = page.state === 'closed';

  const pick = (optionId: string) => {
    const missing = v.tried && !v.choices[optionId];
    return (
      <div
        role="radiogroup"
        aria-label={`${v.titleOf(v.options.find(o => o.id === optionId)!).title}: ${tx('deine Antwort')}`}
        aria-invalid={missing || undefined}
        data-vote-option={optionId}
        className={`grid grid-cols-1 gap-1 ${missing ? 'rounded-xl ring-2 ring-destructive/40 ring-offset-2 ring-offset-background' : ''}`}
      >
        {v.choiceOptions.map(c => {
          const on = v.choices[optionId] === c.key;
          return (
            <button
              key={c.key}
              type="button"
              role="radio"
              data-key={c.key}
              aria-checked={on}
              onClick={() => v.choose(optionId, c.key)}
              className={`min-h-11 min-w-11 rounded-xl border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-foreground hover:border-foreground/40'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>
    );
  };

  const table = (input: boolean, ownName?: string): ReactNode => (
    <div className="overflow-x-auto rounded-xl border border-border" data-vote-matrix="">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40">
            <th scope="col" className="sticky left-0 z-10 min-w-36 bg-muted px-3 py-2 text-left text-xs font-semibold text-muted-foreground">{tx('Teilnehmende')}</th>
            {v.options.map(o => {
              const t = v.titleOf(o);
              const isFinal = v.finalId === o.id;
              const best = !closed && v.top?.id === o.id;
              return (
                <th key={o.id} scope="col" className={`min-w-32 px-3 py-2 text-left align-top text-xs font-semibold ${isFinal || best ? 'bg-primary/10 text-primary' : 'text-foreground'}`} data-vote-top={best || undefined}>
                  <div className="text-sm">{t.title}</div>
                  {t.subtitle ? <div className="font-normal text-muted-foreground">{t.subtitle}</div> : null}
                  {isFinal ? (
                    <div className="mt-1 inline-flex items-center gap-1"><IconTrophy size={14} stroke={1.5} aria-hidden="true" />{tx('Finaler Termin')}</div>
                  ) : best ? (
                    <div className="mt-1 inline-flex items-center gap-1"><IconTrophy size={14} stroke={1.5} aria-hidden="true" />{tx('Beliebteste')}</div>
                  ) : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {v.submissions.map(s => {
            const own = Boolean(ownName) && s.name.toLowerCase() === ownName!.toLowerCase();
            return (
              <tr key={s.key} className={`border-b border-border ${own ? 'bg-accent/60' : ''}`} data-vote-own={own || undefined}>
                <th scope="row" className={`sticky left-0 z-10 max-w-[40vw] truncate px-3 py-2 text-left font-medium ${own ? 'bg-accent' : 'bg-card'}`}>{s.label || '—'}</th>
                {v.options.map(o => {
                  const key = v.answerOf(s, o.id);
                  return (
                    <td key={o.id} className={`px-3 py-2 ${key === v.yesKey ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                      {key ? v.labelOfChoice(key) : '—'}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {v.submissions.length === 0 && !input ? (
            <tr><td colSpan={v.options.length + 1} className="px-3 py-4 text-muted-foreground">{tx('Noch hat niemand abgestimmt.')}</td></tr>
          ) : null}
          {input ? (
            <tr className="bg-muted/20" data-vote-input-row="">
              <th scope="row" className="sticky left-0 z-10 min-w-44 bg-muted px-3 py-3 text-left align-top font-semibold">
                <div className="flex flex-col gap-3" data-vote-names="">
                  {v.fields.map(k => <Bound key={k} form={v.form} name={k} />)}
                </div>
              </th>
              {v.options.map(o => <td key={o.id} className="px-2 py-3 align-top">{pick(o.id)}</td>)}
            </tr>
          ) : null}
        </tbody>
        <tfoot>
          <tr className="border-t border-border bg-muted/40 text-xs text-muted-foreground">
            <th scope="row" className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-semibold">{tx('Ja · Vielleicht')}</th>
            {v.options.map(o => (
              <td key={o.id} className={`px-3 py-2 ${v.top?.id === o.id || v.finalId === o.id ? 'bg-primary/10 font-semibold text-primary' : ''}`} data-vote-tally="">{v.tally(o.id)}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );

  let body: ReactNode;
  if (page.state === 'empty') {
    body = <p className="text-sm text-muted-foreground" data-vote-empty="">{tx('Für diese Umfrage gibt es noch keine Termine.')}</p>;
  } else if (closed) {
    const final = v.final;
    body = (
      <div className="flex flex-col gap-4" data-vote-state="closed">
        {final ? (
          <div className="rounded-2xl bg-accent p-5 text-center sm:p-7">
            <p className="text-sm font-semibold text-accent-foreground">{tx('Der Termin steht')}</p>
            <p className="mt-1 text-2xl font-semibold leading-tight">{v.titleOf(final).title}</p>
            {v.titleOf(final).subtitle ? <p className="text-base text-muted-foreground">{v.titleOf(final).subtitle}</p> : null}
          </div>
        ) : (
          <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">{tx('Diese Umfrage ist geschlossen.')}</p>
        )}
        <p className="text-sm text-muted-foreground">{tx('Die Umfrage ist beendet. Du musst nichts mehr tun.')}</p>
        {table(false)}
      </div>
    );
  } else if (page.state === 'sent') {
    const last = v.mine[v.mine.length - 1];
    body = (
      <div className="flex flex-col gap-4" data-vote-state="done">
        <SuccessCard
          success={v.justSent}
          role="status"
          heading={v.justSent ? tx('Danke — deine Antworten sind gespeichert.') : tx('Du hast schon abgestimmt.')}
          actions={(
            <Button type="button" variant="outline" className="min-h-11" onClick={v.another} data-journey-again="">
              {tx('Weitere Person eintragen')}
            </Button>
          )}
        >
          {v.mine.slice(v.justSent ? -1 : 0).map((m, i) => (
            <div key={`${m.at}-${i}`} data-vote-mine="">
              <p className="text-sm text-muted-foreground">{v.justSent ? m.name : `${formatDateTime(m.at) || ''} · ${m.name}`}</p>
              <ul className="mt-1 flex flex-col gap-1 text-sm">
                {v.options.filter(o => m.choices[o.id]).map(o => (
                  <li key={o.id} className="flex justify-between gap-3"><span>{full(o)}</span><span className="font-medium">{v.labelOfChoice(m.choices[o.id])}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </SuccessCard>
        {table(false, last?.name)}
      </div>
    );
  } else {
    const counter = v.chosen < v.options.length
      ? tx('{n} von {m} gewählt').replace('{n}', String(v.chosen)).replace('{m}', String(v.options.length))
      : tx('Alles gewählt');
    body = (
      <form onSubmit={e => { void v.send(e); }} noValidate className="flex flex-col gap-4" data-vote-state="form">
        {table(true)}
        {v.tried && v.missing.length > 0 ? (
          <p role="alert" className="text-sm text-destructive" data-vote-missing="">{tx('Bitte noch wählen')}: {v.missing.map(full).join(' · ')}</p>
        ) : null}
        {v.askDouble ? (
          <div role="alertdialog" aria-label={tx('Schon abgestimmt')} className="rounded-xl border border-border bg-muted p-3 text-sm" data-vote-double="">
            <p>{tx('{name} hat schon abgestimmt. Trotzdem eine weitere Zeile anlegen?').replace('{name}', v.nameNow())}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={v.confirmDouble}>{tx('Ja, weitere Zeile')}</Button>
              <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={v.cancelDouble}>{tx('Abbrechen')}</Button>
            </div>
          </div>
        ) : null}
        {v.submit.offline ? (
          <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm" data-vote-offline="">
            {tx('Keine Verbindung — deine Eingaben sind gesichert. Sobald das Netz wieder da ist, senden wir sie automatisch.')}
          </p>
        ) : v.submit.limited ? (
          <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm">{tx('Gerade viele Teilnehmende — wir senden gleich noch einmal.')}</p>
        ) : v.submit.error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{v.submit.error.message}</p>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3" data-vote-bar="">
          <Button type="submit" disabled={v.submit.submitting} className="min-h-11 w-full sm:w-auto" data-journey-confirm="">
            {v.submit.submitting ? <IconLoader2 size={16} stroke={1.5} className="mr-2 animate-spin" aria-hidden="true" /> : null}
            {v.submit.submitting ? tx('Wird gesendet …') : tx('Abstimmen')}
          </Button>
          <span className="text-center text-sm text-muted-foreground sm:text-left" aria-live="polite">{counter}</span>
        </div>
      </form>
    );
  }

  return (
    <PublicShell title={page.heading} description={page.lead || undefined} wide>
      {page.facts.length > 0 ? (
        <dl className="mb-5 flex flex-wrap gap-x-6 gap-y-1 text-sm" data-page-facts="">
          {page.facts.map(f => (
            <div key={f.key} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="font-medium">{f.text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {body}
    </PublicShell>
  );
}
