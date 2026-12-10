/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "termin-abstimmen": {
    "slug": "termin-abstimmen",
    "shape": "vote",
    "frame": {
      "link": {
        "name": "umfrage",
        "entity": "umfragen",
        "labelField": "titel"
      }
    },
    "sources": [
      {
        "role": "options",
        "entity": "terminvorschlaege",
        "parentRef": "umfrage",
        "start": "beginn",
        "end": "ende"
      },
      {
        "role": "parent",
        "entity": "umfragen",
        "statusField": "status",
        "closedValues": [
          "geschlossen"
        ],
        "finalField": "finaler_termin"
      },
      {
        "role": "answers",
        "entity": "antworten",
        "listed": true
      }
    ],
    "creates": [
      {
        "role": "answer",
        "entity": "antworten",
        "fields": [
          "teilnehmer_vorname",
          "teilnehmer_nachname"
        ],
        "names": [
          "teilnehmer_vorname",
          "teilnehmer_nachname"
        ],
        "deviceField": null,
        "keyField": null,
        "edges": [
          {
            "field": "termin",
            "to": "option"
          },
          {
            "field": "umfrage",
            "to": "link"
          }
        ],
        "parentRef": "umfrage"
      }
    ],
    "selections": [
      {
        "kind": "per_option",
        "field": "termin",
        "choice": "stimme",
        "source": "terminvorschlaege"
      }
    ],
    "counters": [
      {
        "kind": "tally",
        "yes": "ja",
        "maybe": "vielleicht"
      }
    ],
    "previews": [],
    "extras": [],
    "reads": {}
  }
};
