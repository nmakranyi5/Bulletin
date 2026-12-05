-- Job postings now name their trade (HVAC, plumber or electrician), so job seekers can filter
-- by it and the EPA 608 requirement only applies to HVAC work.

alter table public.positions
  add column if not exists trade text;

alter table public.positions
  drop constraint if exists positions_trade_valid,
  add constraint positions_trade_valid
    check (trade is null or trade in ('hvac', 'plumber', 'electrician'));

-- Everything posted before this was HVAC.
update public.positions set trade = 'hvac' where trade is null;
