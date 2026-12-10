import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconPlus, IconCheck, IconQuestionMark, IconX, IconMapPin, IconTrophy, IconCalendarPlus, IconLock, IconListDetails } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, decided, countOf } from '@/config/plan';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { topOne } from '@/lib/journey';
import { useClock, gruss, namen } from '@/lib/polish';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { RecordDoorLink } from '@/components/widgets/RecordDoorLink';
import { Button } from '@/components/ui/button';
import type { EnrichedUmfragen, EnrichedTerminvorschlaege, EnrichedAntworten } from '@/types/enriched';

type Filter = 'all' | 'offen' | 'geschlossen' | 'leer';

const nameKey = (a: EnrichedAntworten) =>
  `${(a.fields.teilnehmer_vorname ?? '').trim().toLowerCase()} ${(a.fields.teilnehmer_nachname ?? '').trim().toLowerCase()}`.trim();
const fullName = (a: EnrichedAntworten) =>
  `${(a.fields.teilnehmer_vorname ?? '').trim()} ${(a.fields.teilnehmer_nachname ?? '').trim()}`.trim();

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const clock = useClock();
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'umfragen') return undefined;
      if (lookupKey(top.record.fields.status) === 'geschlossen') return undefined;
      const go = flowActionFor('umfragen', 'status', top.record.record_id, 'geschlossen');
      return go ? { label: tx('Umfrage abschließen'), onClick: go } : undefined;
    },
  });
  const umfragen: EnrichedUmfragen[] = crud.enriched.umfragen;
  const termine: EnrichedTerminvorschlaege[] = crud.enriched.terminvorschlaege;
  const antworten: EnrichedAntworten[] = crud.enriched.antworten;

  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // per umfrage: termine (sorted), participants (grouped by name → one row each)
  const stats = useMemo(() => {
    const map = new Map<string, { termine: EnrichedTerminvorschlaege[]; people: number; names: string[] }>();
    for (const u of umfragen) map.set(u.record_id, { termine: [], people: 0, names: [] });
    for (const t of termine) {
      const id = extractRecordId(t.fields.umfrage);
      if (id) map.get(id)?.termine.push(t);
    }
    const seen = new Map<string, Set<string>>();
    for (const a of antworten) {
      const id = extractRecordId(a.fields.umfrage);
      const k = nameKey(a);
      if (!id || !k) continue;
      if (!seen.has(id)) seen.set(id, new Set());
      if (!seen.get(id)!.has(k)) {
        seen.get(id)!.add(k);
        const s = map.get(id);
        if (s) { s.people += 1; s.names.push(fullName(a)); }
      }
    }
    for (const s of map.values()) s.termine.sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? ''));
    return map;
  }, [umfragen, termine, antworten]);

  const isOpen = (u: EnrichedUmfragen) => lookupKey(u.fields.status) !== 'geschlossen';
  const open = umfragen.filter(isOpen);
  const closed = umfragen.filter(u => !isOpen(u));
  const empty = open.filter(u => (stats.get(u.record_id)?.people ?? 0) === 0);

  const filtered = useMemo(() => {
    const list = umfragen.filter(u => {
      const isO = lookupKey(u.fields.status) !== 'geschlossen';
      if (filter === 'offen') return isO;
      if (filter === 'geschlossen') return !isO;
      if (filter === 'leer') return isO && (stats.get(u.record_id)?.people ?? 0) === 0;
      return true;
    });
    return [...list].sort((a, b) => {
      const ao = lookupKey(a.fields.status) !== 'geschlossen' ? 0 : 1;
      const bo = lookupKey(b.fields.status) !== 'geschlossen' ? 0 : 1;
      return ao - bo || (b.createdat ?? '').localeCompare(a.createdat ?? '');
    });
  }, [umfragen, filter, stats]);

  const selected = filtered.find(u => u.record_id === selectedId) ?? filtered[0] ?? null;

  const fmtDay = (s?: string) => { try { return s ? format(parseISO(s), 'EEE, d. MMM', { locale: dateFnsLocale() }) : '—'; } catch { return s ?? '—'; } };
  const fmtTime = (s?: string) => { try { return s ? format(parseISO(s), 'HH:mm') : ''; } catch { return ''; } };
  const slot = (t: EnrichedTerminvorschlaege) => `${fmtDay(t.fields.beginn)}, ${fmtTime(t.fields.beginn)}–${fmtTime(t.fields.ende)}`;

  // matrix of the selected umfrage
  const matrix = useMemo(() => {
    if (!selected) return null;
    const s = stats.get(selected.record_id);
    const cols = s?.termine ?? [];
    const mine = antworten.filter(a => extractRecordId(a.fields.umfrage) === selected.record_id);
    const rows = new Map<string, { name: string; votes: Map<string, EnrichedAntworten>; at: string }>();
    for (const a of [...mine].sort((x, y) => (x.createdat ?? '').localeCompare(y.createdat ?? ''))) {
      const k = nameKey(a);
      const tid = extractRecordId(a.fields.termin);
      if (!k || !tid) continue;
      if (!rows.has(k)) rows.set(k, { name: fullName(a), votes: new Map(), at: a.createdat ?? '' });
      rows.get(k)!.votes.set(tid, a);
    }
    const counts = new Map<string, { ja: number; vielleicht: number; jaNames: string[] }>();
    for (const c of cols) counts.set(c.record_id, { ja: 0, vielleicht: 0, jaNames: [] });
    for (const r of rows.values()) {
      for (const [tid, a] of r.votes) {
        const c = counts.get(tid);
        if (!c) continue;
        const k = lookupKey(a.fields.stimme);
        if (k === 'ja') { c.ja += 1; c.jaNames.push(r.name); }
        else if (k === 'vielleicht') c.vielleicht += 1;
      }
    }
    const top = topOne(cols, [c => counts.get(c.record_id)?.ja ?? 0, c => counts.get(c.record_id)?.vielleicht ?? 0], c => c.fields.beginn);
    return { cols, rows: [...rows.values()], counts, topId: top?.record_id ?? null };
  }, [selected, stats, antworten]);

  const finalId = selected && decided('umfragen', 'finaler_termin', selected.fields) ? extractRecordId(selected.fields.finaler_termin) : null;
  const finalTermin = finalId ? termine.find(t => t.record_id === finalId) : undefined;
  const selectedOpen = selected ? isOpen(selected) : false;

  // hero: an open poll whose leading date already passed — decide now
  const nowKey = format(clock, "yyyy-MM-dd'T'HH:mm");
  const overdue = open.filter(u => {
    const ts = stats.get(u.record_id)?.termine ?? [];
    return ts.length > 0 && ts.every(t => (t.fields.beginn ?? '') < nowKey);
  });

  const closeAction = (u: EnrichedUmfragen) => {
    const go = flowActionFor('umfragen', 'status', u.record_id, 'geschlossen');
    return go ? { label: tx('Abschließen'), onClick: go } : undefined;
  };

  const ctx = (() => {
    if (umfragen.length === 0) return tx('Lege deine erste Umfrage an und teile den Link mit den Teilnehmenden.');
    if (open.length === 0) return tx('Alle Umfragen sind abgeschlossen.');
    const lead = open.filter(u => (stats.get(u.record_id)?.people ?? 0) > 0);
    const who = namen(lead.slice(0, 3).map(u => u.fields.titel ?? ''), 3);
    if (lead.length > 0) return tx`${who} — hier wird gerade abgestimmt, ${countOf('umfragen', open.length, appLabel('umfragen'))} sind offen.`;
    return tx`${namen(open.slice(0, 3).map(u => u.fields.titel ?? ''), 3)} wartet auf die ersten Antworten.`;
  })();

  const stimmeIcon = (k: string | undefined) =>
    k === 'ja' ? <IconCheck size={16} className="text-emerald-600" />
    : k === 'vielleicht' ? <IconQuestionMark size={16} className="text-amber-600" />
    : k === 'nein' ? <IconX size={16} className="text-muted-foreground" />
    : <span className="text-muted-foreground">–</span>;
  const stimmeBg = (k: string | undefined) =>
    k === 'ja' ? 'bg-emerald-100' : k === 'vielleicht' ? 'bg-amber-100' : '';

  const createLink = (
    <Button asChild size="sm">
      <a href="#/intents/umfrage-anlegen"><IconPlus size={16} className="shrink-0" /> {tx('Neue Umfrage')}</a>
    </Button>
  );

  const matrixCard = selected && matrix ? (
    <div className="rounded-[27px] bg-card shadow-lg overflow-hidden">
      <div className="p-4 sm:p-6 space-y-4 border-b border-border">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold truncate">{selected.fields.titel}</h2>
              <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${selectedOpen ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
                {selected.fields.status?.label}
              </span>
            </div>
            {selected.fields.ort && (
              <p className="text-sm text-muted-foreground flex items-center gap-1 min-w-0">
                <IconMapPin size={14} className="shrink-0" /><span className="truncate">{selected.fields.ort}</span>
              </p>
            )}
            {selected.fields.beschreibung && <p className="text-sm text-muted-foreground line-clamp-2">{selected.fields.beschreibung}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => crud.umfragen.openDetail(selected)}>
              <IconListDetails size={16} className="shrink-0" /> {tx('Details')}
            </Button>
            {crud.terminvorschlaege.canWrite && selectedOpen && (
              <Button size="sm" variant="outline" onClick={() => crud.terminvorschlaege.openCreate({ umfrage: selected.record_id })}>
                <IconCalendarPlus size={16} className="shrink-0" /> {tx('Termin hinzufügen')}
              </Button>
            )}
            {selectedOpen && closeAction(selected) && (
              <Button size="sm" onClick={closeAction(selected)!.onClick}>
                <IconLock size={16} className="shrink-0" /> {tx('Umfrage abschließen')}
              </Button>
            )}
          </div>
        </div>
        {!selectedOpen && (
          <div className="rounded-2xl bg-emerald-50 text-emerald-900 px-4 py-3 text-sm flex items-center gap-2">
            <IconTrophy size={18} className="shrink-0" />
            <span className="min-w-0">
              {finalTermin ? <>{tx('Finaler Termin')}: <b>{slot(finalTermin)}</b></> : tx('Geschlossen — ohne finalen Termin.')}
            </span>
          </div>
        )}
        <RecordDoorLink page="termin-abstimmen" recordId={selected.record_id} qr />
      </div>

      {matrix.cols.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">{tx('Diese Umfrage hat noch keine Terminvorschläge.')}</p>
      ) : (
        <>
          {/* desktop: the answers table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr>
                  <th className="text-left font-medium text-muted-foreground p-3 min-w-[9rem]">{tx('Teilnehmende')}</th>
                  {matrix.cols.map(c => {
                    const best = c.record_id === matrix.topId;
                    const isFinal = c.record_id === finalId;
                    return (
                      <th key={c.record_id} className={`p-3 text-center align-top font-medium min-w-[8rem] ${best ? 'bg-emerald-100' : ''}`}>
                        <button type="button" className="hover:underline" onClick={() => crud.terminvorschlaege.openDetail(c)}>
                          <div>{fmtDay(c.fields.beginn)}</div>
                          <div className="text-xs font-normal text-muted-foreground">{fmtTime(c.fields.beginn)}–{fmtTime(c.fields.ende)}</div>
                        </button>
                        {(best || isFinal) && (
                          <div className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700"><IconTrophy size={12} />{isFinal ? tx('Final') : tx('Meiste Ja')}</div>
                        )}
                        {selectedOpen && (() => {
                          const go = flowActionFor('umfragen', 'finaler_termin', selected.record_id, c.record_id);
                          return go ? <div className="mt-1"><Button size="sm" variant="outline" className="h-7 text-xs" onClick={go}>{tx('Als final festlegen')}</Button></div> : null;
                        })()}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {matrix.rows.length === 0 && (
                  <tr><td colSpan={matrix.cols.length + 1} className="p-6 text-center text-muted-foreground">{tx('Noch keine Antworten — teile den Link der Umfrage.')}</td></tr>
                )}
                {matrix.rows.map(r => (
                  <tr key={r.name} className="border-t border-border">
                    <td className="p-3 font-medium truncate max-w-[12rem]">{r.name}</td>
                    {matrix.cols.map(c => {
                      const a = r.votes.get(c.record_id);
                      const k = a ? lookupKey(a.fields.stimme) ?? undefined : undefined;
                      return (
                        <td key={c.record_id} className={`p-0 text-center ${c.record_id === matrix.topId ? 'bg-emerald-50' : ''}`}>
                          <button type="button" disabled={!a} onClick={() => a && crud.antworten.openDetail(a)}
                            className={`w-full h-11 flex items-center justify-center gap-1 ${stimmeBg(k)}`} aria-label={a?.fields.stimme?.label ?? '–'}>
                            {stimmeIcon(k)}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border">
                  <td className="p-3 text-muted-foreground font-medium">{tx('Ja / Vielleicht')}</td>
                  {matrix.cols.map(c => {
                    const n = matrix.counts.get(c.record_id);
                    return (
                      <td key={c.record_id} className={`p-3 text-center font-semibold ${c.record_id === matrix.topId ? 'bg-emerald-100' : ''}`}>
                        <span className="text-emerald-700">{n?.ja ?? 0}</span>
                        <span className="text-muted-foreground font-normal"> / </span>
                        <span className="text-amber-600">{n?.vielleicht ?? 0}</span>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>

          {/* mobile: one card per date */}
          <div className="md:hidden p-4 space-y-3">
            {matrix.cols.map(c => {
              const n = matrix.counts.get(c.record_id);
              const best = c.record_id === matrix.topId;
              const go = selectedOpen ? flowActionFor('umfragen', 'finaler_termin', selected.record_id, c.record_id) : null;
              return (
                <div key={c.record_id} className={`rounded-2xl border p-3 space-y-1 ${best ? 'border-emerald-400 bg-emerald-50' : 'border-border'}`}>
                  <button type="button" className="text-left w-full" onClick={() => crud.terminvorschlaege.openDetail(c)}>
                    <div className="font-medium">{slot(c)}</div>
                  </button>
                  <div className="text-sm">
                    <span className="text-emerald-700 font-semibold">{n?.ja ?? 0} {tx('Ja')}</span> · <span className="text-amber-600 font-semibold">{n?.vielleicht ?? 0} {tx('Vielleicht')}</span>
                    {best && <span className="ml-2 text-xs text-emerald-700 inline-flex items-center gap-1"><IconTrophy size={12} />{tx('Meiste Ja')}</span>}
                    {c.record_id === finalId && <span className="ml-2 text-xs text-emerald-700">{tx('Final')}</span>}
                  </div>
                  {n && n.jaNames.length > 0 && <p className="text-xs text-muted-foreground truncate">{namen(n.jaNames, 4)}</p>}
                  {go && <Button size="sm" variant="outline" className="h-8 text-xs" onClick={go}>{tx('Als final festlegen')}</Button>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  ) : (
    <div className="rounded-[27px] bg-card shadow-lg p-8 text-center space-y-3">
      <IconCalendarPlus size={48} className="mx-auto text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{tx('Hier erscheinen die Antworten deiner Umfrage.')}</p>
      {createLink}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{ctx}</p>
        </div>
        {createLink}
      </div>

      <DashboardGrid
        variant="split"
        hero={overdue.length > 0 ? (
          <HeroBanner
            icon={<IconLock size={18} />}
            action={(() => {
              const a = closeAction(overdue[0]);
              return a ?? { label: tx('Anzeigen'), onClick: () => { setFilter('offen'); setSelectedId(overdue[0].record_id); } };
            })()}
          >
            <b>{namen(overdue.map(u => u.fields.titel ?? ''), 3)}</b> {tx('— alle Terminvorschläge liegen in der Vergangenheit. Zeit, einen Termin festzulegen.')}
          </HeroBanner>
        ) : undefined}
        kpis={umfragen.length > 0 ? (
          <StatStrip>
            <StatStripItem title={tx('Offen')} value={open.length} onClick={() => setFilter(f => f === 'offen' ? 'all' : 'offen')} active={filter === 'offen'} />
            <StatStripItem title={tx('Ohne Antworten')} value={empty.length} onClick={() => setFilter(f => f === 'leer' ? 'all' : 'leer')} active={filter === 'leer'} tone={empty.length > 0 ? 'warning' : 'default'} />
            <StatStripItem title={tx('Geschlossen')} value={closed.length} onClick={() => setFilter(f => f === 'geschlossen' ? 'all' : 'geschlossen')} active={filter === 'geschlossen'} />
          </StatStrip>
        ) : undefined}
        aside={
          <WorkList
            title={appLabel('umfragen')}
            items={filtered.map(u => {
              const s = stats.get(u.record_id);
              const o = isOpen(u);
              const fin = decided('umfragen', 'finaler_termin', u.fields) ? termine.find(t => t.record_id === extractRecordId(u.fields.finaler_termin)) : undefined;
              return {
                id: u.record_id,
                title: u.fields.titel ?? '—',
                secondLine: (
                  <>
                    <span className={`font-medium ${o ? 'text-emerald-600' : 'text-muted-foreground'}`}>{u.fields.status?.label}</span>
                    <span className="text-muted-foreground"> · {fin ? `${tx('Final')}: ${fmtDay(fin.fields.beginn)}` : `${s?.people ?? 0} ${tx('Antworten')} · ${s?.termine.length ?? 0} ${tx('Termine')}`}</span>
                  </>
                ),
                action: o ? closeAction(u) : undefined,
              };
            })}
            max={8}
            onItemClick={id => setSelectedId(id)}
            empty={{ text: tx('Keine Umfrage in dieser Ansicht.'), action: { label: tx('Alle zeigen'), onClick: () => setFilter('all') } }}
          />
        }
        primary={matrixCard}
      />
      {crud.surfaces}
    </div>
  );
}
