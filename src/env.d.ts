/// <reference path="../.astro/types.d.ts" />

// eslint-disable-next-line @typescript-eslint/consistent-type-imports -- keeps this file global
type SessionActor = import('./lib/services/actor').Actor;

declare namespace App {
  interface Locals {
    actor: SessionActor | null;
    csrf: string;
    ip: string;
  }
}
