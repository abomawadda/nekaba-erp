-- 164 — كتالوج قوائم حجز الأجهزة: الماركات/المنتجات/الطرازات/السعات/قيم المواصفات
-- يُختار منها في نموذج الإدخال، وكل قيمة جديدة تُحفظ تلقائياً عند حفظ الجهاز.
create table if not exists activities.dvb_catalog(kind text not null, parent text not null default '', value text not null, uses int not null default 0,
  created_at timestamptz default now(), primary key(kind, parent, value));
alter table activities.dvb_catalog enable row level security;

create or replace function activities.dvb_cat_add(p_kind text, p_parent text, p_value text) returns void language sql as $$
  insert into activities.dvb_catalog(kind, parent, value, uses) select p_kind, coalesce(p_parent,''), btrim(p_value), 1
  where nullif(btrim(coalesce(p_value,'')),'') is not null
  on conflict (kind, parent, value) do update set uses = activities.dvb_catalog.uses + 1 $$;

-- بذرة أولية
insert into activities.dvb_catalog(kind, parent, value) select 'brand', t, b from (values
 ('mobile','Samsung'),('mobile','Apple'),('mobile','Xiaomi'),('mobile','Redmi'),('mobile','OPPO'),('mobile','realme'),('mobile','vivo'),('mobile','Honor'),('mobile','Huawei'),('mobile','Infinix'),('mobile','Tecno'),('mobile','Nokia'),('mobile','Motorola'),
 ('laptop','Lenovo'),('laptop','HP'),('laptop','Dell'),('laptop','ASUS'),('laptop','Acer'),('laptop','Apple'),('laptop','MSI'),
 ('acc','Anker'),('acc','Samsung'),('acc','Apple'),('acc','JBL'),('acc','Sony'),('acc','Baseus'),('acc','oraimo'),('acc','Xiaomi')) v(t,b) on conflict do nothing;
insert into activities.dvb_catalog(kind, parent, value) select 'product', b, p from (values
 ('Samsung','Galaxy A06'),('Samsung','Galaxy A16'),('Samsung','Galaxy A26'),('Samsung','Galaxy A36'),('Samsung','Galaxy A56'),('Samsung','Galaxy S25'),('Samsung','Galaxy S25 Ultra'),('Samsung','Galaxy Buds FE'),('Samsung','شاحن 25W'),
 ('Apple','iPhone 15'),('Apple','iPhone 16'),('Apple','iPhone 16 Pro'),('Apple','iPhone 16 Pro Max'),('Apple','AirPods 4'),('Apple','MacBook Air M3'),
 ('Xiaomi','Xiaomi 14T'),('Redmi','Redmi Note 14'),('Redmi','Redmi 14C'),('OPPO','Reno 13'),('OPPO','A3x'),('realme','realme 14'),('realme','C75'),
 ('Honor','Honor X9c'),('Honor','Honor 400'),('Infinix','Hot 50'),('Infinix','Note 40'),('Tecno','Spark 30'),('vivo','Y29'),
 ('Lenovo','IdeaPad Slim 3'),('Lenovo','IdeaPad Slim 5'),('Lenovo','ThinkPad E14'),('HP','HP 250 G10'),('HP','Victus 15'),('Dell','Inspiron 15'),('Dell','Vostro 3520'),
 ('ASUS','Vivobook 15'),('ASUS','TUF Gaming F15'),('Acer','Aspire 5'),('Acer','Aspire Lite'),
 ('Anker','PowerCore 20000'),('Anker','شاحن Nano 20W'),('JBL','Tune 520BT'),('JBL','Flip 6'),('Baseus','باور بنك 10000'),('oraimo','FreePods 4')) v(b,p) on conflict do nothing;
insert into activities.dvb_catalog(kind, parent, value) select 'capacity', t, c from (values
 ('mobile','64GB · 4GB RAM'),('mobile','128GB · 4GB RAM'),('mobile','128GB · 6GB RAM'),('mobile','128GB · 8GB RAM'),('mobile','256GB · 8GB RAM'),('mobile','256GB · 12GB RAM'),('mobile','512GB · 12GB RAM'),('mobile','128GB'),('mobile','256GB'),('mobile','512GB'),
 ('laptop','256GB SSD · 8GB'),('laptop','512GB SSD · 8GB'),('laptop','512GB SSD · 16GB'),('laptop','1TB SSD · 16GB'),
 ('acc','10000mAh'),('acc','20000mAh'),('acc','20W'),('acc','25W'),('acc','45W')) v(t,c) on conflict do nothing;
insert into activities.dvb_catalog(kind, parent, value) select 'spec:'||f, t, v from (values
 ('mobile','اللون','أسود'),('mobile','اللون','أزرق'),('mobile','اللون','أبيض'),('mobile','اللون','أخضر'),('mobile','اللون','ذهبي'),
 ('mobile','الشاشة','6.5″'),('mobile','الشاشة','6.6″ AMOLED'),('mobile','الشاشة','6.7″ AMOLED'),('mobile','الكاميرا','50MP'),('mobile','الكاميرا','108MP'),('mobile','الكاميرا','200MP'),
 ('laptop','المعالج','Core i3'),('laptop','المعالج','Core i5'),('laptop','المعالج','Core i7'),('laptop','المعالج','Ryzen 5'),('laptop','المعالج','Ryzen 7'),('laptop','المعالج','Apple M3'),
 ('laptop','الشاشة','14″ FHD'),('laptop','الشاشة','15.6″ FHD'),('laptop','كارت الشاشة','مدمج'),('laptop','كارت الشاشة','RTX 3050'),('laptop','كارت الشاشة','RTX 4050'),
 ('acc','النوع','باور بنك'),('acc','النوع','شاحن'),('acc','النوع','سماعة بلوتوث'),('acc','النوع','سماعة سلكية'),('acc','النوع','كابل'),('acc','النوع','جراب'),('acc','المنافذ','USB-C'),('acc','المنافذ','USB-C + USB-A')) x(t,f,v) on conflict do nothing;

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'DVB_SET_QTY' then$a$,
  $b$  elsif p_action = 'DVB_CATALOG' then
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('k', kind, 'p', parent, 'v', value) order by kind, parent, uses desc, value) from activities.dvb_catalog), '[]')));

  elsif p_action = 'DVB_SET_QTY' then$b$);
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    return api.ok(jsonb_build_object('id', v_id));

  elsif p_action = 'DVB_CATALOG' then$a$,
  $b$    perform activities.dvb_cat_add('brand', coalesce(api.t(r,'type_code'),'mobile'), api.t(r,'brand'));
    perform activities.dvb_cat_add('product', coalesce(api.t(r,'brand'),''), api.t(r,'product'));
    perform activities.dvb_cat_add('model', coalesce(api.t(r,'product'),''), api.t(r,'model'));
    perform activities.dvb_cat_add('capacity', coalesce(api.t(r,'type_code'),'mobile'), api.t(r,'capacity'));
    for x in select jsonb_build_object('k', e.key, 'v', e.value #>> '{}') from jsonb_each(coalesce(r->'specs','{}')) e loop
      perform activities.dvb_cat_add('spec:' || (x->>'k'), coalesce(api.t(r,'type_code'),'mobile'), x->>'v');
    end loop;
    return api.ok(jsonb_build_object('id', v_id));

  elsif p_action = 'DVB_CATALOG' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;
