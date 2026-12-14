# Path from prototype to a real product

**Status: a plan, not implemented. Nothing here is connected to a database.** The prototype keeps everything in browser storage, which must never be the source of truth once real customers use it.

## Recommended stack (one developer)
- Keep the React + TypeScript + Tailwind app; migrate screen by screen.
- Supabase: PostgreSQL, authentication, file storage, server functions (edge functions) for e-mail, reminders and claim numbers.
- Dispatcher dashboard and driver PWA stay one codebase, split by role.

## Non-negotiables
1. **Company isolation from day one.** Every table has `company_id`; row-level security (RLS) on every table; no table without a policy.
2. **Server-side permissions.** Hiding screens in the browser (what the prototype does in `src/lib/access.ts`) is not security.
3. **Evidence in storage, not in the browser.** Photos and signatures go to a private bucket per company; the phone queues them in IndexedDB while offline (localStorage is too small for photos).
4. **Audit trail is append-only.** Claim events and manual time edits are inserted, never updated or deleted.
5. **Server timestamps.** Keep the phone time and add a server-received time (the prototype already models both).

## Sketch of the schema and policies (untested)
```sql
create table companies (id uuid primary key default gen_random_uuid(), name text not null);
create type app_role as enum ('owner','dispatcher','accountant','driver');
create table members (user_id uuid references auth.users, company_id uuid references companies, role app_role not null, primary key (user_id, company_id));

create table clients (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies, name text not null, contract_ref text, rules jsonb not null);
create table sites   (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies, client_id uuid not null references clients, name text not null, lat float8, lng float8, radius_m int, rules_override jsonb);
create table stops   (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies, site_id uuid references sites, truck_id uuid, driver_id uuid references auth.users, slot timestamptz, arrived_at timestamptz, arrived_received timestamptz, left_at timestamptz, left_received timestamptz);
create table claims  (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies, stop_id uuid references stops, no text not null, status text not null, amount_cents int);
create table claim_events (id bigserial primary key, company_id uuid not null references companies, claim_id uuid references claims, at timestamptz default now(), by uuid, kind text not null, note text);

create function my_role(c uuid) returns app_role language sql stable security definer as
$$ select role from members where user_id = auth.uid() and company_id = c $$;

alter table stops enable row level security;
create policy stops_read on stops for select using (my_role(company_id) is not null and (my_role(company_id) <> 'driver' or driver_id = auth.uid()));
create policy stops_driver_write on stops for update using (my_role(company_id) = 'driver' and driver_id = auth.uid());
alter table claims enable row level security;
create policy claims_read on claims for select using (my_role(company_id) in ('owner','dispatcher','accountant'));  -- drivers see no money
alter table claim_events enable row level security;
create policy events_insert on claim_events for insert with check (my_role(company_id) in ('owner','dispatcher','accountant'));
create policy events_read on claim_events for select using (my_role(company_id) in ('owner','dispatcher','accountant'));
-- no update or delete policies on claim_events: it is append-only
```
Test plan before any customer: two companies, a user from each, and a script proving each user reads and writes zero rows of the other company, in every table and bucket.

## Roles in the prototype
| Role | Pages in the prototype |
| --- | --- |
| Owner | everything, including settings |
| Dispatcher | overview, board, trucks, stops, claims, clients, sites |
| Accountant | overview, stops, claims, reminders, analytics, clients |
| Driver | driver app only, no money shown |

## Later
E-mail integration (send and receive replies), customer portal, TMS import/export, multi-company management, and an AI assistant for dispute replies. The prototype's "reply to the dispute" button assembles a draft from the records with a fixed template; no AI model is connected.
