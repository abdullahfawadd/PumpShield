begin;
do $$
declare
  owner_id uuid=gen_random_uuid(); staff_id uuid=gen_random_uuid(); outsider_id uuid=gen_random_uuid();
  wid uuid; sid uuid; tank uuid; archived uuid; audited uuid; legacy uuid; indent_id uuid;
  measure_id uuid=gen_random_uuid(); seal_id uuid=gen_random_uuid(); legacy_measure_id uuid=gen_random_uuid();
  payload jsonb; audit jsonb; queued jsonb; failed boolean;
  token text; archived_token text; tracking_session_id uuid; proof text;
begin
  insert into auth.users(id,email,email_confirmed_at,aud,role)
  select id,id||'@example.invalid',now(),'authenticated','authenticated' from unnest(array[owner_id,staff_id,outsider_id]) id;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  execute 'set local role authenticated';
  wid=(public.command('join','{"intent":"create_workspace","name":"QA Dispatch","person":"QA Owner"}')->>'id')::uuid;
  sid=(public.command('station','{"name":"QA Station","omc":"QA","city":"Karachi"}')->>'id')::uuid;
  tank=(public.command('tank',jsonb_build_object('station_id',sid,'name','QA Tank','grade','MS','capacity',10000,
    'chart','[{"mm":0,"liters":0},{"mm":1000,"liters":10000}]'::jsonb))->>'id')::uuid;
  perform public.command('price',jsonb_build_object('station_id',sid,'grade','MS','price',300,'beta',0.00115,'margin',10,'effective_at',now(),'source','QA'));
  perform public.command('invite',jsonb_build_object('station_id',sid,'email',staff_id||'@example.invalid','name','QA staff'));
  payload=jsonb_build_object('station_id',sid,'tank_id',tank,'reference','QA-DISPATCH','vehicle','QA TRUCK','depot','QA Depot',
    'invoice',1000,'loading_temp',30,'chambers','[[{"mm":0,"liters":0},{"mm":1000,"liters":10000}]]'::jsonb,
    'delivery_challan_no','DC-QA','gantry_density',0.752,'dispatch_dip_type','PROOF_DIP_MM','gantry_proof_dip_mm',100,
    'top_manhole_seals','TOP-1','bottom_valve_seals','BTM-1','driver_name','QA Driver','driver_phone','923001234567');
  failed=false;
  begin perform public.command('delivery',payload-'delivery_challan_no'); exception when raise_exception then failed=true; end;
  assert failed,'New delivery accepted without a challan';
  failed=false;
  begin perform public.command('delivery',payload||'{"dispatch_dip_type":"DEPOT_SLIP_PHOTO","gantry_proof_dip_mm":null}'); exception when raise_exception then failed=true; end;
  assert failed,'Depot upload path accepted without a file';

  proof=wid||'/'||sid||'/'||owner_id||'/'||gen_random_uuid()||'.pdf';
  insert into storage.objects(bucket_id,name,owner_id) values('dispatch-proofs',proof,owner_id::text);
  audited=(public.command('delivery',(payload-'gantry_proof_dip_mm')||
    jsonb_build_object('dispatch_dip_type','DEPOT_SLIP_PHOTO','depot_dip_slip_url',proof))->>'id')::uuid;
  archived=(public.command('delivery',payload||'{"reference":"QA-ARCHIVE"}')->>'id')::uuid;
  assert public.dispatch_proof(audited,'depot')=proof,'Owner could not read dispatch proof';
  assert (select count(*) from jsonb_array_elements(public.dashboard()->'deliveries') row where (row->>'tracking_shareable')::boolean)=2,
    'New dispatch did not create a shareable link';
  token=public.tracking('share',jsonb_build_object('delivery_id',audited))->>'token';
  assert token::uuid is not null,'Dispatch tracking token is not a UUID';
  assert public.tracking('share',jsonb_build_object('delivery_id',audited))->>'token'=token,'Resending unexpectedly rotated the link';
  archived_token=public.tracking('share',jsonb_build_object('delivery_id',archived))->>'token';
  indent_id=(public.ops_command('create',jsonb_build_object('station_id',sid,'kind','indent','title','QA request','supplier','QA','grade','MS','liters',1000))->>'id')::uuid;
  perform public.ops_command('transition',jsonb_build_object('id',indent_id,'expected_status','requested','status','approved'));
  perform public.ops_command('transition',jsonb_build_object('id',indent_id,'expected_status','approved','status','dispatched','delivery_id',archived));
  perform public.command('archive_delivery',jsonb_build_object('station_id',sid,'id',archived));
  assert (select status from public.deliveries where id=archived)='archived','In-transit archive failed';
  assert not exists(select 1 from jsonb_array_elements(public.dashboard()->'deliveries') row where row->>'id'=archived::text),'Archive remained in active delivery data';
  assert (select stock from public.tanks where id=tank)=0,'Archiving changed inventory';
  assert (select status='approved' and delivery_id is null from public.station_work_items where id=indent_id),'Archive stranded the linked indent';
  perform public.tracking('configure',jsonb_build_object('delivery_id',audited,'depot_lat',24,'depot_lon',67,'station_lat',25,'station_lon',68));
  perform set_config('request.jwt.claim.sub','',true);
  execute 'set local role anon';
  failed=false;
  begin perform public.tracking('status',jsonb_build_object('token',archived_token)); exception when raise_exception then failed=true; end;
  assert failed,'Archived delivery still has an active driver link';
  assert public.tracking('status',jsonb_build_object('token',token))->>'vehicle'='QA TRUCK','Driver could not open link';
  perform public.tracking('ping',jsonb_build_object('token',token,'lat',24.5,'lng',67.5,'speed_kmh',2,'accuracy',15,'recorded_at',clock_timestamp()));
  execute 'reset role';
  select id into tracking_session_id from public.tracking_sessions where delivery_id=audited;
  update public.location_reports set received_at=clock_timestamp()-interval '45 seconds',
    stationary_since=clock_timestamp()-interval '11 minutes' where session_id=tracking_session_id;
  execute 'set local role anon';
  perform public.tracking('ping',jsonb_build_object('token',token,'lat',24.5,'lng',67.5,'speed_kmh',2,'accuracy',15,'recorded_at',clock_timestamp()));
  execute 'reset role';
  assert exists(select 1 from public.location_reports where session_id=tracking_session_id and review_stop),'10-minute stop did not raise an alert';

  insert into public.evidence(id,workspace_id,station_id,uploaded_by,path,captured_at,sha256,offline) values
    (measure_id,wid,sid,staff_id,'qa/'||measure_id,now(),repeat('a',64),true),
    (seal_id,wid,sid,staff_id,'qa/'||seal_id,now(),repeat('b',64),true),
    (legacy_measure_id,wid,sid,staff_id,'qa/'||legacy_measure_id,now(),repeat('c',64),false);
  -- A pre-migration dispatch carries no challan and retains its original audit path.
  insert into public.deliveries(workspace_id,station_id,tank_id,reference,vehicle,depot,invoice,loading_temp,price,beta,chambers)
  values(wid,sid,tank,'LEGACY-1','LEGACY','QA Depot',1000,30,300,0.00115,payload->'chambers') returning id into legacy;
  perform set_config('request.jwt.claim.sub',staff_id::text,true);
  execute 'set local role authenticated';
  perform public.command('accept_invite',jsonb_build_object('invitation_id',public.onboarding()->'invitations'->0->>'id'));
  assert public.dispatch_proof(audited,'depot')=proof,'Assigned staff could not read proof';
  assert not(jsonb_path_exists(public.dashboard(),'$.deliveries[*].driver_phone')),'Driver phone leaked to staff';
  failed=false;
  begin perform public.command('archive_delivery',jsonb_build_object('station_id',sid,'id',legacy)); exception when raise_exception then failed=true; end;
  assert failed,'Staff archived a delivery';
  audit=jsonb_build_object('station_id',sid,'id',audited,'arrival_temp',30,'dips','[100]'::jsonb,'evidence_id',measure_id);
  failed=false;
  begin perform public.command('submit_delivery',audit); exception when raise_exception then failed=true; end;
  assert failed,'Delivery accepted without a seal match and photo';
  failed=false;
  begin perform public.command('submit_delivery',audit||jsonb_build_object('seals_verified_intact',true,'arrival_seal_photo_id',measure_id)); exception when raise_exception then failed=true; end;
  assert failed,'Delivery accepted the dip photo as seal evidence';
  queued=jsonb_build_object('station_id',sid,'user_id',staff_id,'workspace_id',wid,'request_id',gen_random_uuid(),
    'kind','submit_delivery','captured_at',now(),'payload',
    audit||jsonb_build_object('seals_verified_intact',true,'arrival_seal_photo_id',seal_id));
  assert public.field('sync',queued)->>'id'=audited::text,'Offline audit with both camera photos failed to post';
  assert public.field('sync',queued)->>'replayed'='true','Offline audit retry failed idempotency check';
  failed=false;
  begin perform public.command('submit_delivery',audit||jsonb_build_object('id',legacy,'evidence_id',seal_id)); exception when raise_exception then failed=true; end;
  assert failed,'Existing seal evidence was accepted as fresh measurement evidence';
  perform public.command('submit_delivery',audit||jsonb_build_object('id',legacy,'evidence_id',legacy_measure_id));
  perform set_config('request.jwt.claim.sub','',true);
  execute 'set local role anon';
  failed=false;
  begin perform public.tracking('status',jsonb_build_object('token',token)); exception when raise_exception then failed=true; end;
  assert failed,'Arrival submission did not close GPS tracking';

  perform set_config('request.jwt.claim.sub',outsider_id::text,true);
  execute 'set local role authenticated';
  perform public.command('join','{"intent":"create_workspace","name":"QA Other","person":"QA Other"}');
  assert public.dispatch_proof(audited,'depot') is null,'Other workspace read manifest file';
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform public.command('approve_delivery',jsonb_build_object('station_id',sid,'id',audited));
  failed=false;
  begin perform public.command('void_delivery',jsonb_build_object('station_id',sid,'id',audited)); exception when raise_exception then failed=true; end;
  assert failed,'Missing void reason accepted';
  perform public.command('void_delivery',jsonb_build_object('station_id',sid,'id',audited,'void_reason','QA duplicate'));
  assert (select status='voided' and voided_by=owner_id and voided_at is not null and arrival_seal_photo_id=seal_id from public.deliveries where id=audited),
    'Void metadata or original seal evidence missing';
  perform public.command('approve_delivery',jsonb_build_object('station_id',sid,'id',legacy));
  perform public.command('decant',jsonb_build_object('station_id',sid,'id',legacy));
  failed=false;
  begin perform public.command('void_delivery',jsonb_build_object('station_id',sid,'id',legacy,'void_reason','QA posted')); exception when raise_exception then failed=true; end;
  assert failed,'Received stock could be voided';
  assert (select stock from public.tanks where id=tank)=1000,'Lifecycle changed inventory unexpectedly';
end
$$;
rollback;
