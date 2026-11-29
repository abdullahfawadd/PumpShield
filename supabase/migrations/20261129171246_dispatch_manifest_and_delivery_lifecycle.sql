alter table public.deliveries
  drop constraint deliveries_status_check,
  add constraint deliveries_status_check check(status in ('dispatched','submitted','approved','decanted','archived','voided')),
  add column delivery_challan_no varchar(64),
  add column gantry_density numeric(6,4) check(gantry_density between 0.720 and 0.860),
  add column gantry_slip_url text,
  add column dispatch_dip_type text check(dispatch_dip_type in ('PROOF_DIP_MM','DEPOT_SLIP_PHOTO')),
  add column gantry_proof_dip_mm numeric check(gantry_proof_dip_mm>=0),
  add column depot_dip_slip_url text,
  add column top_manhole_seals text,
  add column bottom_valve_seals text,
  add column dispatch_seal_photo_url text,
  add column seals_verified_intact boolean,
  add column arrival_seal_photo_id uuid references public.evidence(id),
  add column driver_name varchar(100),
  add column driver_phone text check(driver_phone ~ '^923[0-9]{9}$'),
  add column void_reason varchar(500),
  add column voided_at timestamptz,
  add column voided_by uuid references auth.users(id);

alter table public.tracking_sessions add column opened_at timestamptz;
alter table public.tracking_sessions
  alter column depot_lat drop not null,
  alter column depot_lon drop not null,
  alter column station_lat drop not null,
  alter column station_lon drop not null;
alter table public.location_reports add column recorded_at timestamptz;

create index deliveries_arrival_seal_photo_idx on public.deliveries(arrival_seal_photo_id) where arrival_seal_photo_id is not null;
create index deliveries_voided_by_idx on public.deliveries(voided_by) where voided_by is not null;

create or replace function private.check_evidence(eid uuid,sid uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.evidence where id=eid for update;
 if not exists(select 1 from public.evidence e where e.id=eid and e.station_id=sid and e.uploaded_by=auth.uid() and e.received_at>now()-interval '2 hours') then
   raise exception 'Fresh camera evidence is required';
 end if;
 if exists(select 1 from public.deliveries d where d.measurement->>'evidence_id'=eid::text or d.arrival_seal_photo_id=eid)
 or exists(select 1 from public.parchis p where p.evidence_id=eid)
 or exists(select 1 from public.shifts s
   where s.submission->>'pos_evidence_id'=eid::text
     or exists(select 1 from jsonb_array_elements(coalesce(s.submission->'nozzles','[]')) j where j->>'evidence_id'=eid::text)
     or exists(select 1 from jsonb_array_elements(coalesce(s.submission->'tanks','[]')) j where j->>'evidence_id'=eid::text)
 ) then raise exception 'This photo has already been used. Capture fresh evidence'; end if;
end
$$;

-- Recoverable UUIDs let the owner resend a link without disconnecting the driver.
-- This table stays in the unexposed schema. Public driver calls use only token hashes.
create table private.dispatch_tracking_tokens(
  delivery_id uuid primary key references public.deliveries(id) on delete cascade,
  session_id uuid not null references public.tracking_sessions(id) on delete cascade,
  token uuid not null unique
);
alter table private.dispatch_tracking_tokens enable row level security;
revoke all on private.dispatch_tracking_tokens from public,anon,authenticated;
create unique index dispatch_tracking_tokens_session_idx on private.dispatch_tracking_tokens(session_id);

create function private.check_active_delivery_link() returns trigger
language plpgsql security definer set search_path='' as $$
declare delivery_state text;
begin
 if new.delivery_id is null then return new; end if;
 if tg_op='UPDATE' and new.delivery_id is not distinct from old.delivery_id then return new; end if;
 begin
   select d.status into delivery_state from public.deliveries d
   where d.id=new.delivery_id for share nowait;
 exception when lock_not_available then
   raise exception 'This delivery is changing. Refresh before linking it.';
 end;
 if delivery_state in ('archived','voided') then raise exception 'Choose a delivery that has not been deleted or voided'; end if;
 return new;
end
$$;
revoke all on function private.check_active_delivery_link() from public,anon,authenticated;
create trigger station_work_active_delivery_link before insert or update of delivery_id on public.station_work_items
for each row execute function private.check_active_delivery_link();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('dispatch-proofs','dispatch-proofs',false,4194304,array['application/pdf','image/jpeg','image/png']);

create policy dispatch_proofs_insert on storage.objects for insert to authenticated with check (
 bucket_id='dispatch-proofs'
 and (storage.foldername(name))[1]=(select (private.member()).workspace_id)::text
 and (storage.foldername(name))[3]=(select auth.uid())::text
 and (select (private.member()).role)='owner'
 and exists (select 1 from public.stations s where s.id::text=(storage.foldername(storage.objects.name))[2] and s.workspace_id=(select (private.member()).workspace_id))
);

create function private.can_read_dispatch_proof(proof_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select (storage.foldername(proof_path))[1]=m.workspace_id::text
 and (m.role='owner' or exists (
   select 1 from public.deliveries d
   where d.workspace_id=m.workspace_id and d.station_id=m.station_id
     and d.status in ('dispatched','submitted','approved')
     and proof_path in (d.gantry_slip_url,d.depot_dip_slip_url,d.dispatch_seal_photo_url)
 ))
 from private.member() m
$$;
revoke all on function private.can_read_dispatch_proof(text) from public,anon;
grant execute on function private.can_read_dispatch_proof(text) to authenticated;
create policy dispatch_proofs_read on storage.objects for select to authenticated using (
 bucket_id='dispatch-proofs' and private.can_read_dispatch_proof(name)
);

create function private.can_discard_dispatch_proof(proof_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select (storage.foldername(proof_path))[1]=(select (private.member()).workspace_id)::text
   and (storage.foldername(proof_path))[3]=(select auth.uid())::text
   and (select (private.member()).role)='owner'
   and not exists (
     select 1 from public.deliveries d
     where d.workspace_id=(select (private.member()).workspace_id)
       and proof_path in (d.gantry_slip_url,d.depot_dip_slip_url,d.dispatch_seal_photo_url)
   )
$$;
revoke all on function private.can_discard_dispatch_proof(text) from public,anon;
grant execute on function private.can_discard_dispatch_proof(text) to authenticated;

create policy dispatch_proofs_discard on storage.objects for delete to authenticated using (
 bucket_id='dispatch-proofs' and private.can_discard_dispatch_proof(name)
);

create function private.dispatch_proof(delivery_id uuid, kind text) returns text
language sql stable security definer set search_path='' as $$
 select case kind when 'gantry' then d.gantry_slip_url when 'depot' then d.depot_dip_slip_url when 'seals' then d.dispatch_seal_photo_url end
 from public.deliveries d
 cross join private.member() m
 where d.id=delivery_id and d.workspace_id=m.workspace_id and d.status<>'archived'
 and (m.role='owner' or (d.station_id=m.station_id and d.status in ('dispatched','submitted','approved')))
$$;
revoke all on function private.dispatch_proof(uuid,text) from public,anon;
grant execute on function private.dispatch_proof(uuid,text) to authenticated;

create function public.dispatch_proof(delivery_id uuid, kind text) returns text
language sql stable security invoker set search_path='' as $$
 select private.dispatch_proof(delivery_id,kind)
$$;
revoke all on function public.dispatch_proof(uuid,text) from public,anon;
grant execute on function public.dispatch_proof(uuid,text) to authenticated;

CREATE OR REPLACE FUNCTION private.command(op text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare m public.memberships; sid uuid; rid uuid; tid uuid; d public.deliveries; s public.shifts; t public.tanks; n public.nozzles; a public.accounts; v public.vehicles; inv public.invitations; u auth.users; x jsonb; y jsonb; readings jsonb; snapshot jsonb; results jsonb='[]'; sold numeric=0; total_sales numeric=0; revenue numeric=0; expected numeric; actual numeric; delivered numeric; volume numeric=0; allowance numeric; shortage numeric; rate numeric; cash numeric; pos numeric; credit numeric; closing numeric; testing numeric; start_value numeric; cutoff timestamptz; wid uuid;
 tank_capacity numeric; document_path text; document_name text; tank_document jsonb;
begin
 if p is null or jsonb_typeof(p)<>'object' or p::text ~ '"(-?Infinity|NaN)"' then raise exception 'Invalid request';end if;
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into u from auth.users where id=auth.uid();
 if u.email_confirmed_at is null then raise exception 'Confirm your email before continuing'; end if;
 select * into m from public.memberships where user_id=auth.uid() and active;
 if op in ('join','accept_invite','decline_invite') then
  -- Serialize membership creation even when no membership row exists yet.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  select * into m from public.memberships where user_id=auth.uid() and active;
  if m.user_id is not null then
   if op='join' then return jsonb_build_object('id',m.workspace_id);end if;
   if op='accept_invite' and exists(select 1 from public.invitations where id=(p->>'invitation_id')::uuid and lower(email)=lower(u.email) and accepted_at is not null and workspace_id=m.workspace_id and station_id=m.station_id) then return jsonb_build_object('id',m.workspace_id);end if;
   raise exception 'This account already belongs to a workspace';
  end if;
  if exists(select 1 from public.memberships where user_id=auth.uid()) then raise exception 'Workspace access has been revoked. Contact the workspace owner for recovery';end if;
  if op='join' then
   if p->>'intent' is distinct from 'create_workspace' then raise exception 'Confirm workspace creation in PumpShield before continuing';end if;
   if length(btrim(coalesce(p->>'name','')))<2 then raise exception 'Business name is required';end if;
   insert into public.workspaces(name) values(left(btrim(p->>'name'),100)) returning id into wid;
   insert into public.memberships(user_id,workspace_id,role,name) values(auth.uid(),wid,'owner',left(coalesce(nullif(btrim(p->>'person'),''),'Owner'),100));
   insert into public.audit_events(workspace_id,actor_id,action,subject_id) values(wid,auth.uid(),'create_workspace',wid);
   return jsonb_build_object('id',wid);
  end if;
  select * into inv from public.invitations where id=(p->>'invitation_id')::uuid and lower(email)=lower(u.email) and accepted_at is null and declined_at is null and expires_at>now() for update;
  if inv.id is null then raise exception 'This invitation is unavailable, expired, or belongs to another account';end if;
  if op='decline_invite' then
   update public.invitations set declined_at=now() where id=inv.id;
   insert into public.audit_events(workspace_id,actor_id,action,subject_id) values(inv.workspace_id,auth.uid(),'decline_invite',inv.id);
   return jsonb_build_object('id',inv.id);
  end if;
  if not exists(select 1 from public.stations where id=inv.station_id and workspace_id=inv.workspace_id) then raise exception 'The invitation station is no longer available';end if;
  insert into public.memberships(user_id,workspace_id,role,name,station_id) values(auth.uid(),inv.workspace_id,'munshi',inv.name,inv.station_id);
  update public.invitations set accepted_at=now() where id=inv.id;
  insert into public.audit_events(workspace_id,actor_id,action,subject_id) values(inv.workspace_id,auth.uid(),'accept_invite',inv.id);
  return jsonb_build_object('id',inv.workspace_id);
 end if;
 if m.user_id is null then raise exception 'Workspace access required';end if;
 sid=nullif(p->>'station_id','')::uuid;
 if sid is not null and not exists(select 1 from public.stations where id=sid and workspace_id=m.workspace_id and (m.role='owner' or id=m.station_id)) then raise exception 'Station access denied';end if;
 if op not in ('evidence','submit_delivery','decant','open_shift','close_shift','parchi') and m.role<>'owner' then raise exception 'Owner access required';end if;
 if op='station' then
 insert into public.stations(workspace_id,name,omc,city) values(m.workspace_id,left(p->>'name',100),left(p->>'omc',80),left(p->>'city',80)) returning id into rid;
 elsif op='tank' then
 -- Share the station lock with shift opening so its equipment snapshot is consistent.
 perform 1 from public.stations where id=sid for update;
 if not found then raise exception 'Station access denied'; end if;
 if exists(select 1 from public.shifts where station_id=sid and status='open') then
  raise exception 'Close the current shift before changing equipment';
 end if;

 tank_capacity := private.finite_numeric(p->>'capacity');
 if tank_capacity is null or tank_capacity <= 0 then raise exception 'Tank capacity must be positive'; end if;
 if jsonb_typeof(p->'chart') is distinct from 'array' then
  raise exception 'A calibration chart with at least two points is required';
 end if;
 -- Validate all chart points using the first depth, independently of inventory.
 perform private.calibrate(private.finite_numeric(p->'chart'->0->>'mm'),p->'chart');
 if private.finite_numeric(p->'chart'->-1->>'liters') > tank_capacity then
  raise exception 'Calibration exceeds capacity';
 end if;

 if p->'calibration_document' is not null and p->'calibration_document' <> 'null'::jsonb then
  document_path := p->'calibration_document'->>'path';
  document_name := btrim(p->'calibration_document'->>'name');
  if jsonb_typeof(p->'calibration_document') is distinct from 'object'
     or jsonb_typeof(p->'calibration_document'->'path') is distinct from 'string'
     or jsonb_typeof(p->'calibration_document'->'name') is distinct from 'string'
     or length(document_name) not between 1 and 200
     or document_name ~ '[[:cntrl:]]'
     or document_path !~ ('^' || m.workspace_id || '/' || m.user_id || '/' || sid ||
        '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.](pdf|csv|tsv|txt|jpg|png)$') then
   raise exception 'Invalid calibration document';
  end if;
  if not exists(
   select 1 from storage.objects
   where bucket_id='tank-calibrations' and name=document_path and owner_id=m.user_id::text
  ) then
   raise exception 'Upload the calibration document before saving the tank';
  end if;
  tank_document := jsonb_build_object('path',document_path,'name',document_name);
 end if;

 -- Legacy clients may still send a dip. Only operational events post inventory.
 insert into public.tanks(workspace_id,station_id,name,grade,capacity,stock,chart,calibration_document)
 values(m.workspace_id,sid,p->>'name',p->>'grade',tank_capacity,0,p->'chart',tank_document)
 returning id into rid;
 elsif op='nozzle' then
 if exists(select 1 from public.shifts where station_id=sid and status='open')then raise exception 'Close the current shift before changing equipment';end if;
 select * into t from public.tanks where id=(p->>'tank_id')::uuid and station_id=sid;
 if t.id is null then raise exception 'Tank not found';end if;
 insert into public.nozzles(workspace_id,station_id,tank_id,name,totalizer) values(m.workspace_id,sid,t.id,p->>'name',private.finite_numeric(p->>'totalizer')) returning id into rid;
 elsif op='price' then
 cutoff=(p->>'effective_at')::timestamptz;
 if cutoff<now()-interval '5 minutes' then raise exception 'Prices cannot be backdated';end if;
 if exists(select 1 from public.shifts where station_id=sid and status='open' and cutoff<=due_at) then raise exception 'Close the open shift before changing its price';end if;
 insert into public.prices(workspace_id,station_id,grade,price,beta,margin,effective_at,source) values(m.workspace_id,sid,p->>'grade',private.finite_numeric(p->>'price'),private.finite_numeric(p->>'beta'),private.finite_numeric(p->>'margin'),cutoff,p->>'source') returning id into rid;
 elsif op='invite' then
 if length(p->>'email')>254 or position('@' in p->>'email')<2 then raise exception 'Valid email required';end if;
 if exists(select 1 from public.memberships mm join auth.users uu on uu.id=mm.user_id where lower(uu.email)=lower(p->>'email')) then raise exception 'This user already belongs to a workspace';end if;
 insert into public.invitations(workspace_id,email,name,station_id) values(m.workspace_id,lower(p->>'email'),p->>'name',sid)
 on conflict(workspace_id,email) do update set name=excluded.name,station_id=excluded.station_id,declined_at=null,expires_at=now()+interval '14 days' where public.invitations.accepted_at is null returning id into rid;
 if rid is null then raise exception 'This invitation was already accepted';end if;
 elsif op='revoke' then
 update public.memberships set active=false where user_id=(p->>'id')::uuid and workspace_id=m.workspace_id and role='munshi' returning user_id into rid;
 if rid is null then raise exception 'Munshi not found';end if;
 elsif op='cancel_invite' then
 delete from public.invitations where id=(p->>'id')::uuid and workspace_id=m.workspace_id and accepted_at is null returning id into rid;
 elsif op='evidence' then
 if (p->>'path') not like m.workspace_id::text||'/'||auth.uid()::text||'/%' then raise exception 'Invalid evidence path';end if;
 if not exists(select 1 from storage.objects where bucket_id='evidence' and name=p->>'path' and owner_id=auth.uid()::text) then raise exception 'Upload evidence first';end if;
 if (p->>'captured_at')::timestamptz not between now()-interval '10 minutes' and now()+interval '1 minute' then raise exception 'Capture a new photo';end if;
 insert into public.evidence(workspace_id,station_id,uploaded_by,path,captured_at,latitude,longitude,accuracy,sha256) values(m.workspace_id,sid,auth.uid(),p->>'path',(p->>'captured_at')::timestamptz,private.finite_numeric(p->>'latitude'),private.finite_numeric(p->>'longitude'),private.finite_numeric(p->>'accuracy'),p->>'sha256') returning id into rid;
 elsif op='delivery' then
 select * into t from public.tanks where id=(p->>'tank_id')::uuid and station_id=sid;
 if t.id is null then raise exception 'Tank not found';end if;
 if jsonb_typeof(p->'chambers')<>'array' or jsonb_array_length(p->'chambers') not between 1 and 8 then raise exception 'Provide 1 to 8 calibrated chambers';end if;
 for x in select value from jsonb_array_elements(p->'chambers') loop perform private.calibrate(private.finite_numeric(x->0->>'mm'),x);end loop;
 select price,beta into rate,allowance from public.prices where station_id=sid and grade=t.grade and effective_at<=now() order by effective_at desc limit 1;
 if rate is null then raise exception 'Set the station fuel price first';end if;
 if coalesce(length(btrim(p->>'delivery_challan_no')),0) not between 1 and 64
   or coalesce(length(btrim(p->>'top_manhole_seals')),0) not between 1 and 500
   or coalesce(length(btrim(p->>'bottom_valve_seals')),0) not between 1 and 500
   then raise exception 'Enter a challan number and both seal serial lists'; end if;
 if not coalesce(
   (p->>'dispatch_dip_type'='PROOF_DIP_MM' and private.finite_numeric(p->>'gantry_proof_dip_mm')>=0 and p->>'depot_dip_slip_url' is null)
   or (p->>'dispatch_dip_type'='DEPOT_SLIP_PHOTO' and p->>'depot_dip_slip_url' is not null and p->>'gantry_proof_dip_mm' is null),
   false
 ) then raise exception 'Enter a proof dip or upload a depot dip slip'; end if;
 for x in select value from jsonb_array_elements(jsonb_build_array(p->>'gantry_slip_url',p->>'depot_dip_slip_url',p->>'dispatch_seal_photo_url')) loop
   if x <> 'null'::jsonb and not exists (
     select 1 from storage.objects o
     where o.bucket_id='dispatch-proofs' and o.name=x#>>'{}' and o.owner_id=m.user_id::text
       and o.name like m.workspace_id::text||'/'||sid::text||'/'||m.user_id::text||'/%'
   ) then raise exception 'Upload dispatch proof for this station first'; end if;
 end loop;
 insert into public.deliveries(
   workspace_id,station_id,tank_id,reference,vehicle,depot,invoice,loading_temp,price,beta,chambers,
   delivery_challan_no,gantry_density,gantry_slip_url,dispatch_dip_type,gantry_proof_dip_mm,
   depot_dip_slip_url,top_manhole_seals,bottom_valve_seals,dispatch_seal_photo_url,driver_name,driver_phone
 ) values (
   m.workspace_id,sid,t.id,p->>'reference',upper(p->>'vehicle'),p->>'depot',private.finite_numeric(p->>'invoice'),private.finite_numeric(p->>'loading_temp'),rate,allowance,p->'chambers',
   btrim(p->>'delivery_challan_no'),private.finite_numeric(p->>'gantry_density'),p->>'gantry_slip_url',p->>'dispatch_dip_type',private.finite_numeric(p->>'gantry_proof_dip_mm'),
   p->>'depot_dip_slip_url',btrim(p->>'top_manhole_seals'),btrim(p->>'bottom_valve_seals'),p->>'dispatch_seal_photo_url',btrim(p->>'driver_name'),p->>'driver_phone'
 ) returning id into rid;
 with credential as (select gen_random_uuid() token),
 issued as (
   insert into public.tracking_sessions(workspace_id,delivery_id,token_hash,station_lat,station_lon,radius_m)
   select m.workspace_id,rid,encode(extensions.digest(credential.token::text,'sha256'),'hex'),station.latitude,station.longitude,500
   from credential cross join public.stations station where station.id=sid returning id
 )
 insert into private.dispatch_tracking_tokens(delivery_id,session_id,token)
 select rid,issued.id,credential.token from issued cross join credential;
 elsif op in ('archive_delivery','void_delivery') then
   select * into d from public.deliveries where id=(p->>'id')::uuid and station_id=sid for update;
   if d.id is null then raise exception 'Delivery not found'; end if;
   if op='archive_delivery' then
     if d.status<>'dispatched' then raise exception 'Only an in-transit order can be deleted'; end if;
     update public.deliveries set status='archived' where id=d.id;
     delete from private.dispatch_tracking_tokens where delivery_id=d.id;
   else
     if d.status not in ('submitted','approved') then raise exception 'Only an audited order awaiting stock receipt can be voided'; end if;
     if coalesce(length(btrim(p->>'void_reason')),0) not between 3 and 500 then raise exception 'Enter a reason for voiding this order'; end if;
     update public.deliveries set status='voided',void_reason=btrim(p->>'void_reason'),voided_by=m.user_id,voided_at=clock_timestamp() where id=d.id;
   end if;
   with reopened as (
     update public.station_work_items work
     set status='approved',delivery_id=null,completed_at=null,updated_at=clock_timestamp()
     where work.workspace_id=m.workspace_id and work.station_id=sid
       and work.delivery_id=d.id and work.kind='indent' and work.status='dispatched'
     returning work.id
   )
   insert into public.audit_events(workspace_id,actor_id,action,subject_id)
   select m.workspace_id,m.user_id,'reopen_indent_after_'||op,reopened.id from reopened;
   rid=d.id;
 elsif op in ('submit_delivery','approve_delivery','decant') then
 select * into d from public.deliveries where id=(p->>'id')::uuid and station_id=sid for update;
 if d.id is null then raise exception 'Delivery not found';end if;
 rid=d.id;
 if op='submit_delivery' then
 if d.status<>'dispatched' then raise exception 'This audit is already locked';end if;
 if (p->>'arrival_temp') is null or private.finite_numeric(p->>'arrival_temp') not between -20 and 80 then raise exception 'Temperature outside allowed range';end if;
 if d.delivery_challan_no is not null then
   if p->'seals_verified_intact' is distinct from 'true'::jsonb
     or p->>'arrival_seal_photo_id' is null
     or p->>'arrival_seal_photo_id'=p->>'evidence_id'
     then raise exception 'Confirm the seal serials and capture a separate arrival seal photo'; end if;
   perform 1 from public.evidence
   where id in ((p->>'evidence_id')::uuid,(p->>'arrival_seal_photo_id')::uuid) order by id for update;
   perform private.check_evidence((p->>'arrival_seal_photo_id')::uuid,sid);
   if not exists (
     select 1 from public.evidence where id=(p->>'arrival_seal_photo_id')::uuid
       and captured_at>=d.created_at
   ) then raise exception 'Capture a fresh photo of the arrival seals'; end if;
 end if;
 perform private.check_evidence((p->>'evidence_id')::uuid,sid);
 if jsonb_array_length(p->'dips')<>jsonb_array_length(d.chambers) then raise exception 'All chambers must be measured';end if;
 for i in 0..jsonb_array_length(d.chambers)-1 loop volume=volume+private.calibrate(private.finite_numeric(p->'dips'->>i),d.chambers->i);end loop;
 allowance=d.invoice*d.beta*greatest(0,d.loading_temp-private.finite_numeric(p->>'arrival_temp'));
 shortage=greatest(0,d.invoice-volume-allowance);
 update public.deliveries set status='submitted',
 seals_verified_intact=case when d.delivery_challan_no is not null then true end,
 arrival_seal_photo_id=case when d.delivery_challan_no is not null then (p->>'arrival_seal_photo_id')::uuid end,
 measurement=p-'station_id'-'id',measured=volume,allowance=allowance,shortage=shortage,claim=round(shortage*d.price,2),submitted_at=now() where id=d.id;
 delete from private.dispatch_tracking_tokens where delivery_id=d.id;
 elsif op='approve_delivery' then
 if d.status<>'submitted' then raise exception 'A submitted audit is required';end if;
 update public.deliveries set status='approved',approved_at=now(),approved_by=auth.uid() where id=d.id;
 else
 if d.status<>'approved' then raise exception 'Owner approval is required before decanting';end if;
 perform 1 from public.stations where id=sid for update;
 update public.tanks set stock=stock+d.measured,updated_at=now() where id=d.tank_id;
 update public.deliveries set status='decanted',decanted_at=now() where id=d.id;
 end if;
 elsif op='open_shift' then
 perform 1 from public.stations where id=sid for update;
 if not exists(select 1 from public.nozzles where station_id=sid) then raise exception 'Configure a tank and nozzle first';end if;
 snapshot=jsonb_build_object('tanks',(select jsonb_agg(to_jsonb(tt)-'chart'-'calibration_document') from public.tanks tt where station_id=sid),'nozzles',(select jsonb_agg(to_jsonb(nn)) from public.nozzles nn where station_id=sid),'prices',(select jsonb_agg(pp) from(select distinct on(grade) grade,price from public.prices where station_id=sid and effective_at<=now() order by grade,effective_at desc)pp));
 if exists(select 1 from public.tanks tt where station_id=sid and not exists(select 1 from jsonb_array_elements(snapshot->'prices') pp where pp->>'grade'=tt.grade)) then raise exception 'Set current prices for every fuel grade';end if;
 cutoff=least(now()+interval '12 hours',((now() at time zone 'Asia/Karachi')::date+1)::timestamp at time zone 'Asia/Karachi',coalesce((select min(effective_at) from public.prices where station_id=sid and effective_at>now()),now()+interval '12 hours'));
 insert into public.shifts(workspace_id,station_id,name,opened_by,opening,due_at) values(m.workspace_id,sid,p->>'name',auth.uid(),snapshot,cutoff) returning id into rid;
 elsif op='close_shift' then
 perform 1 from public.stations where id=sid for update;
 select * into s from public.shifts where id=(p->>'id')::uuid and station_id=sid for update;
 if s.id is null or s.status<>'open' then raise exception 'Shift is already closed or unavailable';end if;
 readings=p->'nozzles';
 if jsonb_array_length(readings)<>jsonb_array_length(s.opening->'nozzles') or (select count(distinct value->>'id') from jsonb_array_elements(readings))<>jsonb_array_length(readings) then raise exception 'Each nozzle needs one closing reading';end if;
 if jsonb_array_length(p->'tanks')<>jsonb_array_length(s.opening->'tanks') or (select count(distinct value->>'id') from jsonb_array_elements(p->'tanks'))<>jsonb_array_length(p->'tanks') then raise exception 'Each tank needs one closing dip';end if;
 for x in select value from jsonb_array_elements(s.opening->'tanks') loop
 tid=(x->>'id')::uuid;sold=0;
 for y in select value from jsonb_array_elements(s.opening->'nozzles') where value->>'tank_id'=tid::text loop
 select value into snapshot from jsonb_array_elements(readings) where value->>'id'=y->>'id';
 if snapshot is null then raise exception 'Nozzle reading missing';end if;
 perform private.check_evidence((snapshot->>'evidence_id')::uuid,sid);
 closing=private.finite_numeric(snapshot->>'closing');testing=private.finite_numeric(snapshot->>'testing');start_value=private.finite_numeric(y->>'totalizer');
 if closing is null or testing is null or closing<start_value or testing<0 or testing>closing-start_value then raise exception 'Invalid closing or testing reading';end if;
 sold=sold+closing-start_value-testing;
 update public.nozzles set totalizer=closing where id=(y->>'id')::uuid;
 end loop;
 select value into snapshot from jsonb_array_elements(p->'tanks') where value->>'id'=tid::text;
 perform private.check_evidence((snapshot->>'evidence_id')::uuid,sid);
 select * into t from public.tanks where id=tid;
 actual=private.calibrate(private.finite_numeric(snapshot->>'dip'),t.chart);
 select coalesce(sum(measured),0) into delivered from public.deliveries where tank_id=tid and status='decanted' and decanted_at>=s.opened_at;
 expected=private.finite_numeric(x->>'stock')+delivered-sold;
 if expected<0 then raise exception 'Sales exceed recorded available stock; review deliveries';end if;
 select private.finite_numeric(value->>'price') into rate from jsonb_array_elements(s.opening->'prices') where value->>'grade'=t.grade;
 revenue=revenue+sold*rate;total_sales=total_sales+sold;
 results=results||jsonb_build_object('tank_id',tid,'name',t.name,'grade',t.grade,'sold',sold,'delivered',delivered,'expected',expected,'actual',actual,'variance',actual-expected,'price',rate);
 update public.tanks set stock=actual,updated_at=now() where id=tid;
 end loop;
 pos=private.finite_numeric(p->>'pos');cash=private.finite_numeric(p->>'cash');
 if pos is null or cash is null or pos<0 or cash<0 then raise exception 'Valid cash and POS totals required';end if;
 if pos>0 then perform private.check_evidence((p->>'pos_evidence_id')::uuid,sid);end if;
 select coalesce(sum(amount),0) into credit from public.parchis where shift_id=s.id;
 if pos+credit>revenue then raise exception 'POS and credit exceed nozzle revenue';end if;
 update public.shifts set status='review',closed_at=now(),submission=p-'station_id'-'id',result=jsonb_build_object('tanks',results,'liters',total_sales,'revenue',revenue,'pos',pos,'credit',credit,'cash',cash,'expected_cash',revenue-pos-credit,'cash_variance',cash-(revenue-pos-credit),'late',now()>s.due_at) where id=s.id;
 rid=s.id;
 elsif op='review_shift' then
 if length(trim(coalesce(p->>'note','')))<3 then raise exception 'Review note required';end if;
 update public.shifts set status='verified',reviewed_by=auth.uid(),reviewed_at=now(),review_note=p->>'note' where id=(p->>'id')::uuid and station_id=sid and status='review' returning id into rid;
 if rid is null then raise exception 'Submitted shift not found';end if;
 elsif op='account' then
 insert into public.accounts(workspace_id,station_id,name,credit_limit) values(m.workspace_id,sid,p->>'name',private.finite_numeric(p->>'credit_limit')) returning id into rid;
 elsif op='vehicle' then
 select * into a from public.accounts where id=(p->>'account_id')::uuid and station_id=sid;
 if a.id is null then raise exception 'Account not found';end if;
 insert into public.vehicles(workspace_id,account_id,registration,grade,max_liters) values(m.workspace_id,a.id,upper(p->>'registration'),p->>'grade',private.finite_numeric(p->>'max_liters')) returning id into rid;
 elsif op='disable_vehicle' then
 update public.vehicles set active=false where id=(p->>'id')::uuid and workspace_id=m.workspace_id returning id into rid;
 elsif op='payment' then
 select * into a from public.accounts where id=(p->>'account_id')::uuid and station_id=sid for update;
 volume=private.finite_numeric(p->>'amount');
 if a.id is null or volume is null or volume<=0 or volume>a.balance then raise exception 'Payment must be within the outstanding balance';end if;
 insert into public.payments(workspace_id,account_id,amount,reference) values(m.workspace_id,a.id,volume,p->>'reference') returning id into rid;
 update public.accounts set balance=balance-volume where id=a.id;
 elsif op='parchi' then
 perform pg_advisory_xact_lock(hashtextextended(p->>'request_id',0));
 if exists(select 1 from public.parchis where request_id=(p->>'request_id')::uuid) then
  select pp.id into rid from public.parchis pp join public.vehicles vv on vv.id=pp.vehicle_id where pp.request_id=(p->>'request_id')::uuid and pp.workspace_id=m.workspace_id and pp.station_id=sid and pp.created_by=m.user_id and pp.nozzle_id=(p->>'nozzle_id')::uuid and pp.liters=private.finite_numeric(p->>'liters') and pp.evidence_id=(p->>'evidence_id')::uuid and vv.token=(p->>'token')::uuid;
  if rid is null then raise exception 'Request reference does not match the recorded fill';end if;
  return jsonb_build_object('id',rid,'replayed',true);
 end if;
 select * into s from public.shifts where station_id=sid and status='open' for update;
 if s.id is null or now()>s.due_at then raise exception 'Open an on-time shift before recording credit';end if;
 select * into v from public.vehicles where token=(p->>'token')::uuid and workspace_id=m.workspace_id and active;
 select * into a from public.accounts where id=v.account_id and station_id=sid for update;
 select * into n from public.nozzles where id=(p->>'nozzle_id')::uuid and station_id=sid;
 select * into t from public.tanks where id=n.tank_id;
 if v.id is null or a.id is null or t.grade<>v.grade or n.id is null then raise exception 'Vehicle or nozzle is not authorized';end if;
 volume=private.finite_numeric(p->>'liters');
 if volume is null or volume<=0 or volume>v.max_liters then raise exception 'Fuel exceeds the vehicle allowance';end if;
 select private.finite_numeric(value->>'price') into rate from jsonb_array_elements(s.opening->'prices') where value->>'grade'=v.grade;
 cash=round(volume*rate,2);
 if a.balance+cash>a.credit_limit then raise exception 'Corporate credit limit exceeded';end if;
 perform private.check_evidence((p->>'evidence_id')::uuid,sid);
 insert into public.parchis(workspace_id,station_id,account_id,vehicle_id,shift_id,nozzle_id,liters,price,amount,evidence_id,created_by,request_id) values(m.workspace_id,sid,a.id,v.id,s.id,n.id,volume,rate,cash,(p->>'evidence_id')::uuid,auth.uid(),(p->>'request_id')::uuid) returning id into rid;
 update public.accounts set balance=balance+cash where id=a.id;
 else raise exception 'Unknown operation';
 end if;
 insert into public.audit_events(workspace_id,actor_id,action,subject_id) values(m.workspace_id,auth.uid(),op,rid);
 return jsonb_build_object('id',rid);
end $function$;

create or replace function private.field(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare m public.memberships;sid uuid;v public.vehicles;a public.accounts;s public.shifts;d public.deliveries;e public.evidence;receipt public.field_submissions;rid uuid;captured timestamptz;payload jsonb;hash text;answer jsonb;k text;reference_id uuid;
begin
 m=private.member();if m.user_id is null then raise exception 'Active workspace access required';end if;
 if p is null or jsonb_typeof(p)<>'object' or p::text ~ '"(-?Infinity|NaN)"' then raise exception 'Invalid field request';end if;
 sid=nullif(p->>'station_id','')::uuid;
 if not exists(select 1 from public.stations where id=sid and workspace_id=m.workspace_id and(m.role='owner' or id=m.station_id)) then raise exception 'Station access denied';end if;
 if op='station_position' then
  if m.role<>'owner' then raise exception 'Owner access required';end if;
  if nullif(p->>'latitude','') is null or nullif(p->>'longitude','') is null then raise exception 'Select a location on the map';end if;
  update public.stations set latitude=private.finite_numeric(p->>'latitude'),longitude=private.finite_numeric(p->>'longitude'),geofence_m=coalesce(private.finite_numeric(p->>'radius_m'),500) where id=sid;
  insert into public.audit_events(workspace_id,actor_id,action,subject_id) values(m.workspace_id,m.user_id,'station_position',sid);
  return jsonb_build_object('id',sid);
 elsif op='vehicle_lookup' then
  select * into v from public.vehicles where token=(p->>'token')::uuid and workspace_id=m.workspace_id and active;
  select * into a from public.accounts where id=v.account_id and station_id=sid;
  if a.id is null or v.id is null then raise exception 'This vehicle pass is not authorised at this station';end if;
  return jsonb_build_object('registration',v.registration,'account',a.name,'grade',v.grade,'max_liters',v.max_liters);
 elsif op='context' then
  select * into s from public.shifts where station_id=sid and status='open';
  return jsonb_build_object('user_id',m.user_id,'workspace_id',m.workspace_id,'person',m.name,'prepared_at',now(),'expires_at',now()+interval '24 hours',
   'station',(select jsonb_build_object('id',id,'name',name,'latitude',latitude,'longitude',longitude,'geofence_m',geofence_m) from public.stations where id=sid),
   'shift',case when s.id is null then null else jsonb_build_object('id',s.id,'name',s.name,'opened_at',s.opened_at,'due_at',s.due_at) end,
   'nozzles',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'name',n.name,'tank_id',n.tank_id,'totalizer',n.totalizer,'grade',t.grade)) from public.nozzles n join public.tanks t on t.id=n.tank_id where n.station_id=sid),'[]'::jsonb),
   'tanks',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'grade',grade)) from public.tanks where station_id=sid),'[]'::jsonb),
   'deliveries',coalesce((select jsonb_agg(jsonb_build_object('id',id,'reference',reference,'vehicle',vehicle,'chamber_count',jsonb_array_length(chambers),
     'delivery_challan_no',delivery_challan_no,'top_manhole_seals',top_manhole_seals,
     'bottom_valve_seals',bottom_valve_seals,'gantry_proof_dip_mm',gantry_proof_dip_mm))
   from public.deliveries where station_id=sid and status='dispatched'),'[]'::jsonb));
 elsif op='offline_evidence' then
  if nullif(p->>'capture_id','') is null or coalesce(p->>'sha256','') !~ '^[0-9a-f]{64}$' then raise exception 'Valid capture identity and file hash are required';end if;
  perform pg_advisory_xact_lock(hashtextextended(p->>'capture_id',0));
  select * into e from public.evidence where capture_id=(p->>'capture_id')::uuid;
  if e.id is not null then
   if e.uploaded_by is distinct from m.user_id or e.station_id<>sid or e.sha256 is distinct from p->>'sha256' or e.path is distinct from p->>'path' then raise exception 'Evidence reference does not match';end if;
   return jsonb_build_object('id',e.id);
  end if;
  if coalesce(p->>'path','') not like m.workspace_id::text||'/'||m.user_id::text||'/%' then raise exception 'Invalid evidence path';end if;
  if not exists(select 1 from storage.objects where bucket_id='evidence' and name=p->>'path' and owner_id=m.user_id::text) then raise exception 'Upload evidence first';end if;
  captured=(p->>'captured_at')::timestamptz;
  if captured is null or captured not between now()-interval '24 hours' and now()+interval '1 minute' then raise exception 'Offline evidence must be captured within the last 24 hours';end if;
  insert into public.evidence(workspace_id,station_id,uploaded_by,path,captured_at,latitude,longitude,accuracy,sha256,offline,capture_id) values(m.workspace_id,sid,m.user_id,p->>'path',captured,private.finite_numeric(p->>'latitude'),private.finite_numeric(p->>'longitude'),private.finite_numeric(p->>'accuracy'),p->>'sha256',true,(p->>'capture_id')::uuid) returning id into rid;
  return jsonb_build_object('id',rid);
 elsif op='sync' then
  reference_id=(p->>'request_id')::uuid;k=p->>'kind';payload=p->'payload';
  if reference_id is null or k is null or k not in('parchi','submit_delivery','close_shift') or jsonb_typeof(payload)<>'object' then raise exception 'Invalid queued operation';end if;
  perform pg_advisory_xact_lock(hashtextextended(reference_id::text,0));
  hash=encode(extensions.digest(p::text,'sha256'),'hex');
  select * into receipt from public.field_submissions where request_id=reference_id;
  if receipt.request_id is not null then
   if receipt.actor_id<>m.user_id or receipt.workspace_id<>m.workspace_id or receipt.station_id<>sid or receipt.payload_hash<>hash then raise exception 'Queued reference does not match the original submission';end if;
   return receipt.result||jsonb_build_object('replayed',true);
  end if;
  if (p->>'user_id')::uuid is distinct from m.user_id or (p->>'workspace_id')::uuid is distinct from m.workspace_id then raise exception 'Sign in with the same account that prepared this offline workspace';end if;
  captured=(p->>'captured_at')::timestamptz;
  if captured is null or captured not between now()-interval '24 hours' and now()+interval '1 minute' then raise exception 'This draft is too old for automatic posting. Ask the owner to review it';end if;
  if k in('parchi','close_shift') then
   select * into s from public.shifts where id=(p->>'shift_id')::uuid and station_id=sid for update;
   if s.id is null or s.status<>'open' or captured<s.opened_at then raise exception 'The original shift is no longer open. Owner review is required';end if;
   if k='close_shift' and payload->>'id' is distinct from s.id::text then raise exception 'Closing shift does not match the saved workspace';end if;
  else
   select * into d from public.deliveries where id=(payload->>'id')::uuid and station_id=sid for update;
   if d.id is null or d.status<>'dispatched' then raise exception 'This delivery no longer accepts an arrival audit';end if;
  end if;
  for rid in select (value)::uuid from jsonb_array_elements_text(case when k='close_shift' then (select coalesce(jsonb_agg(x->>'evidence_id'),'[]'::jsonb) from jsonb_array_elements(coalesce(payload->'nozzles','[]'::jsonb)||coalesce(payload->'tanks','[]'::jsonb)) x)||case when payload->>'pos_evidence_id' is null then '[]'::jsonb else jsonb_build_array(payload->>'pos_evidence_id') end else jsonb_build_array(payload->>'evidence_id')
     || case when k='submit_delivery' and payload->>'arrival_seal_photo_id' is not null
         then jsonb_build_array(payload->>'arrival_seal_photo_id') else '[]'::jsonb end end) loop
   if not exists(select 1 from public.evidence where id=rid and station_id=sid and uploaded_by=m.user_id and offline and captured_at between coalesce(s.opened_at,d.created_at) and captured+interval '1 minute') then raise exception 'Offline photos must belong to the original shift or delivery and precede the saved draft';end if;
  end loop;
  -- Existing transactional commands recheck stock, credit, approvals and every evidence reference.
  payload=payload||jsonb_build_object('station_id',sid,'offline_request_id',reference_id,'offline_captured_at',captured);
  if k='parchi' then payload=payload||jsonb_build_object('request_id',reference_id);end if;
  answer=private.command(k,payload);
  if k='parchi' then update public.parchis set offline_captured_at=captured,offline_request_id=reference_id where id=(answer->>'id')::uuid;end if;
  insert into public.field_submissions(request_id,workspace_id,station_id,actor_id,kind,captured_at,payload_hash,result) values(reference_id,m.workspace_id,sid,m.user_id,k,captured,hash,answer);
  insert into public.audit_events(workspace_id,actor_id,action,subject_id) values(m.workspace_id,m.user_id,'offline_'||k,(answer->>'id')::uuid);
  return answer;
 end if;
 raise exception 'Unknown field operation';
end $$;

CREATE OR REPLACE FUNCTION private.tracking(op text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.memberships; d public.deliveries; session public.tracking_sessions; previous public.location_reports; secret text; since timestamptz; lat numeric; lon numeric; acc numeric; speed numeric; recorded timestamptz; stopped boolean=false; moment timestamptz=clock_timestamp();
begin
 if p is null or jsonb_typeof(p)<>'object' or p::text ~ '"(-?Infinity|NaN)"' then raise exception 'Invalid request';end if;
 if op in('create','read','revoke','share','configure') then
 m=private.member();if m.user_id is null or m.role<>'owner' then raise exception 'Owner access required';end if;
 select * into d from public.deliveries where id=(p->>'delivery_id')::uuid and workspace_id=m.workspace_id;
 if d.id is null then raise exception 'Delivery not found';end if;
 if op<>'read' then select * into d from public.deliveries where id=d.id for update;end if;
 if op='read' then
 select * into session from public.tracking_sessions where delivery_id=d.id order by created_at desc limit 1;
 return jsonb_build_object('session',case when session.id is null then null else to_jsonb(session)-'token_hash' end,'reports',coalesce((select jsonb_agg(r order by received_at) from (select latitude,longitude,accuracy,received_at,stationary_since,review_stop,heading,speed_ms from public.location_reports where session_id=session.id order by received_at desc limit 120)r),'[]'));
 elsif op='revoke' then
   update public.tracking_sessions set revoked=true where delivery_id=d.id;
   delete from private.dispatch_tracking_tokens where delivery_id=d.id;
   return '{"ok":true}';
 end if;
 if d.status<>'dispatched' then raise exception 'Tracking links are only available for dispatched deliveries';end if;
 if op='share' then
   select t.token::text into secret from private.dispatch_tracking_tokens t
   join public.tracking_sessions s on s.id=t.session_id
   where t.delivery_id=d.id and not s.revoked and s.expires_at>moment;
   if secret is null then raise exception 'Set up or replace the driver link first';end if;
   return jsonb_build_object('token',secret,'driver_name',d.driver_name,'driver_phone',d.driver_phone,'vehicle',d.vehicle);
 end if;
 if op='configure' then
   select * into session from public.tracking_sessions where delivery_id=d.id and not revoked and expires_at>moment order by created_at desc limit 1;
   if session.id is null then raise exception 'Replace the expired driver link first';end if;
   update public.tracking_sessions
   set depot_lat=private.finite_numeric(p->>'depot_lat'),depot_lon=private.finite_numeric(p->>'depot_lon'),
       station_lat=private.finite_numeric(p->>'station_lat'),station_lon=private.finite_numeric(p->>'station_lon'),radius_m=500
   where id=session.id;
   if coalesce((p->>'save_station')::boolean,false) then
     update public.stations set latitude=private.finite_numeric(p->>'station_lat'),longitude=private.finite_numeric(p->>'station_lon'),geofence_m=500 where id=d.station_id;
   end if;
   return '{"ok":true}';
 end if;
 secret=gen_random_uuid()::text;
 update public.tracking_sessions set revoked=true where delivery_id=d.id;
 delete from private.dispatch_tracking_tokens where delivery_id=d.id;
 insert into public.tracking_sessions(workspace_id,delivery_id,token_hash,depot_lat,depot_lon,station_lat,station_lon,radius_m) values(m.workspace_id,d.id,encode(extensions.digest(secret,'sha256'),'hex'),private.finite_numeric(p->>'depot_lat'),private.finite_numeric(p->>'depot_lon'),private.finite_numeric(p->>'station_lat'),private.finite_numeric(p->>'station_lon'),500)
 returning * into session;
 insert into private.dispatch_tracking_tokens(delivery_id,session_id,token) values(d.id,session.id,secret::uuid);
 if coalesce((p->>'save_station')::boolean,false) then update public.stations set latitude=private.finite_numeric(p->>'station_lat'),longitude=private.finite_numeric(p->>'station_lon'),geofence_m=coalesce(private.finite_numeric(p->>'radius_m'),500) where id=d.station_id;end if;
 insert into public.audit_events(workspace_id,actor_id,action,subject_id)values(m.workspace_id,auth.uid(),'create_gatepass',d.id);
 return jsonb_build_object('token',secret);
 end if;
 if coalesce(p->>'token','') !~ '^([a-f0-9]{64}|[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12})$' then raise exception 'Invalid or expired driver link';end if;
 select * into session from public.tracking_sessions where token_hash=encode(extensions.digest(p->>'token','sha256'),'hex') and not revoked and expires_at>moment;
 if session.id is null then raise exception 'Invalid or expired driver link';end if;
 select * into d from public.deliveries where id=session.delivery_id for update;
 if d.status<>'dispatched' then raise exception 'This delivery no longer accepts location reports';end if;
 select * into session from public.tracking_sessions where id=session.id and not revoked and expires_at>clock_timestamp() for update;
 if session.id is null then raise exception 'Invalid or expired driver link';end if;
 if op='status' then
 update public.tracking_sessions set opened_at=coalesce(opened_at,moment) where id=session.id and opened_at is null;
 return jsonb_build_object('vehicle',d.vehicle,'depot',d.depot,'station',(select name from public.stations where id=d.station_id),'expires_at',session.expires_at,'station_lat',session.station_lat,'station_lon',session.station_lon,'depot_lat',session.depot_lat,'depot_lon',session.depot_lon);end if;
 if op<>'ping' then raise exception 'Unknown operation';end if;
 lat=private.finite_numeric(coalesce(p->>'lat',p->>'latitude'));lon=private.finite_numeric(coalesce(p->>'lng',p->>'longitude'));acc=private.finite_numeric(p->>'accuracy');
 if lat is null or lon is null or acc is null or lat not between -90 and 90 or lon not between -180 and 180 or acc not between 0 and 500 then raise exception 'A valid location with accuracy within 500 m is required';end if;
 select * into previous from public.location_reports where session_id=session.id order by received_at desc limit 1;
 if previous.received_at>moment-interval '20 seconds' then return '{"ok":true,"throttled":true}';end if;
 speed=case when p->>'speed_kmh' is not null then private.finite_numeric(p->>'speed_kmh')/3.6 else private.finite_numeric(p->>'speed_ms') end;
 if speed not between 0 and 100 then raise exception 'Invalid GPS speed'; end if;
 recorded=coalesce((p->>'recorded_at')::timestamptz,moment);
 if recorded not between moment-interval '90 seconds' and moment+interval '15 seconds' then raise exception 'Wait for a fresh GPS fix'; end if;
 if speed<3::numeric/3.6 and acc<=50
   and private.distance_m(lat,lon,session.depot_lat,session.depot_lon)>500+acc
   and private.distance_m(lat,lon,session.station_lat,session.station_lon)>500+acc then
   since=case when previous.received_at>moment-interval '90 seconds' then coalesce(previous.stationary_since,moment) else moment end;
   stopped=moment-since>interval '10 minutes';
 end if;
 insert into public.location_reports(session_id,workspace_id,latitude,longitude,accuracy,stationary_since,review_stop,heading,speed_ms,recorded_at)
 values(session.id,session.workspace_id,lat,lon,acc,since,stopped,private.finite_numeric(p->>'heading'),speed,recorded);
 return jsonb_build_object('ok',true,'received_at',moment);
end $function$;

create or replace function private.dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m public.memberships; result jsonb; sid uuid;
begin
 m=private.member();if m.user_id is null then return jsonb_build_object('member',null);end if;
 sid=m.station_id;
 result=jsonb_build_object('member',to_jsonb(m),'workspace',(select name from public.workspaces where id=m.workspace_id));
 if m.role='owner' then
 return result||jsonb_build_object(
 'stations',coalesce((select jsonb_agg(s order by s.created_at) from public.stations s where workspace_id=m.workspace_id),'[]'),
 'tanks',coalesce((select jsonb_agg(t) from public.tanks t where workspace_id=m.workspace_id),'[]'),
 'nozzles',coalesce((select jsonb_agg(n) from public.nozzles n where workspace_id=m.workspace_id),'[]'),
 'prices',coalesce((select jsonb_agg(p order by effective_at desc) from public.prices p where workspace_id=m.workspace_id),'[]'),
 'deliveries',coalesce((select jsonb_agg(d order by created_at desc) from (
   select deliveries.*, signal.state as tracking_state, signal.latitude as tracking_latitude, signal.longitude as tracking_longitude,
     coalesce(signal.shareable,false) as tracking_shareable
   from public.deliveries
   left join lateral (
     select case
       when session.revoked or session.expires_at<=now() then 'expired'
       when report.received_at is null then case when session.opened_at is null then 'waiting' else 'stale' end
       when report.received_at < now()-interval '90 seconds' then 'stale'
       when report.review_stop then 'stop' else 'live' end as state,
       report.latitude,report.longitude,
       (credential.session_id is not null and not session.revoked and session.expires_at>now()) as shareable
     from public.tracking_sessions session
     left join private.dispatch_tracking_tokens credential on credential.session_id=session.id and credential.delivery_id=deliveries.id
     left join lateral (
       select latitude,longitude,received_at,review_stop from public.location_reports
       where session_id=session.id order by received_at desc limit 1
     ) report on true
     where session.delivery_id=deliveries.id and deliveries.status='dispatched'
     order by session.created_at desc limit 1
   ) signal on true
   where deliveries.workspace_id=m.workspace_id and deliveries.status<>'archived'
   order by deliveries.created_at desc limit 200
 )d),'[]'),
 'shifts',coalesce((select jsonb_agg(s order by opened_at desc) from (select * from public.shifts where workspace_id=m.workspace_id order by opened_at desc limit 200)s),'[]'),
 'accounts',coalesce((select jsonb_agg(a) from public.accounts a where workspace_id=m.workspace_id),'[]'),
 'vehicles',coalesce((select jsonb_agg(v) from public.vehicles v where workspace_id=m.workspace_id),'[]'),
 'parchis',coalesce((select jsonb_agg(p order by created_at desc) from (select * from public.parchis where workspace_id=m.workspace_id order by created_at desc limit 200)p),'[]'),
 'members',coalesce((select jsonb_agg(mb) from public.memberships mb where workspace_id=m.workspace_id),'[]'),
 'invitations',coalesce((select jsonb_agg(i) from public.invitations i where workspace_id=m.workspace_id and accepted_at is null and declined_at is null and expires_at>now()),'[]'),
 'events',coalesce((select jsonb_agg(e order by created_at desc) from(select * from public.audit_events where workspace_id=m.workspace_id order by created_at desc limit 50)e),'[]'));
 end if;
 -- Only operational fields are returned to the kiosk. No financial or calibration data.
 return result||jsonb_build_object(
 'stations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'omc',omc,'city',city)) from public.stations where id=sid),'[]'),
 'tanks',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'grade',grade,'station_id',station_id)) from public.tanks where station_id=sid),'[]'),
 'nozzles',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'tank_id',tank_id,'station_id',station_id,'totalizer',totalizer)) from public.nozzles where station_id=sid),'[]'),
 'deliveries',coalesce((select jsonb_agg(jsonb_build_object('id',id,'station_id',station_id,'tank_id',tank_id,'reference',reference,'vehicle',vehicle,'depot',depot,'status',status,'chamber_count',jsonb_array_length(chambers),'created_at',created_at,
 'delivery_challan_no',delivery_challan_no,'gantry_density',gantry_density,
 'gantry_slip_url',gantry_slip_url is not null,'dispatch_dip_type',dispatch_dip_type,
 'gantry_proof_dip_mm',gantry_proof_dip_mm,'depot_dip_slip_url',depot_dip_slip_url is not null,
 'top_manhole_seals',top_manhole_seals,'bottom_valve_seals',bottom_valve_seals,
 'dispatch_seal_photo_url',dispatch_seal_photo_url is not null,'seals_verified_intact',seals_verified_intact))
 from public.deliveries where station_id=sid and status in ('dispatched','submitted','approved')),'[]'),
 'shifts',coalesce((select jsonb_agg(jsonb_build_object('id',id,'station_id',station_id,'name',name,'status',status,'opened_at',opened_at,'due_at',due_at,'opening',jsonb_build_object('nozzles',opening->'nozzles'))) from public.shifts where station_id=sid and status='open'),'[]'));
end $$;
