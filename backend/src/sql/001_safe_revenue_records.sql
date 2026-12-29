-- Run once in the Supabase SQL editor BEFORE deploying this code.
-- Try it on a copy of the data first.

begin;

-- Existing and newly added years start locked.
alter table public.revenue
  add column if not exists is_locked boolean not null default true;

-- Saves every given year in one transaction: all of them, or none.
create or replace function public.save_revenue_rows(p_rows jsonb)
returns integer
language plpgsql
as $$
declare
  item jsonb;
  n public.revenue;
  saved integer := 0;
begin
  for item in select * from jsonb_array_elements(p_rows) loop
    n := jsonb_populate_record(null::public.revenue, item);

    update public.revenue set
      recruitment_revenue = n.recruitment_revenue,
      franchisee_revenue = n.franchisee_revenue,
      job_portal_revenue = n.job_portal_revenue,
      recruitment_expenditure = n.recruitment_expenditure,
      franchisee_expenditure = n.franchisee_expenditure,
      job_portal_expenditure = n.job_portal_expenditure,
      other_expenses = n.other_expenses,
      depreciation = n.depreciation,
      income_tax_amount = n.income_tax_amount,
      recruitment_salary = n.recruitment_salary,
      franchisee_salary = n.franchisee_salary,
      director_salary = n.director_salary,
      key_executive_salary = n.key_executive_salary,
      interest_received = n.interest_received,
      tds = n.tds,
      director = n.director,
      key_expenses = n.key_expenses,
      lead_generation = n.lead_generation,
      net_amount = n.net_amount,
      updated_at = now(),
      is_locked = true
    where financial_year = n.financial_year and is_locked = false;

    if not found then
      raise exception 'Nothing was saved. % is locked or no longer exists.', n.financial_year;
    end if;
    saved := saved + 1;
  end loop;
  return saved;
end;
$$;

revoke execute on function public.save_revenue_rows(jsonb) from public, anon, authenticated;
grant execute on function public.save_revenue_rows(jsonb) to service_role;

commit;
