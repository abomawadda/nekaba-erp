-- 165 — أنواع أجهزة إضافية: ألعاب، لاسلكي أرضي، راوترات، ماي فاي، مقويات إشارة، راوترات شريحة + قوائمها
insert into activities.dvb_types(code,name,icon,spec_fields,sort) values
 ('gaming','أجهزة ألعاب (بلايستيشن)','🎮','["الإصدار","التخزين","عدد أذرع التحكم","الألعاب المرفقة","اللون"]',4),
 ('cordless','تليفون أرضي لاسلكي','☎️','["عدد السماعات","الشاشة","مدى التغطية","كاشف الرقم","اللون"]',5),
 ('router','راوتر منزلي','📶','["المعيار","السرعة","عدد الهوائيات","المنافذ","النطاق"]',6),
 ('mifi','ماي فاي (راوتر جيب)','📡','["الشبكة","السرعة","البطارية","عدد الأجهزة المتصلة"]',7),
 ('repeater','مقوي إشارة (ريبيتر)','🔁','["المعيار","السرعة","عدد الهوائيات","منفذ شبكة"]',8),
 ('simrouter','راوتر شريحة (4G/5G)','📲','["الشبكة","السرعة","عدد الهوائيات","المنافذ","عدد الأجهزة المتصلة"]',9)
on conflict (code) do update set name = excluded.name, icon = excluded.icon, spec_fields = excluded.spec_fields, sort = excluded.sort;

insert into activities.dvb_catalog(kind, parent, value) select 'brand', t, b from (values
 ('gaming','Sony'),('gaming','Microsoft'),('gaming','Nintendo'),
 ('cordless','Panasonic'),('cordless','Gigaset'),('cordless','Alcatel'),('cordless','Philips'),('cordless','Motorola'),
 ('router','TP-Link'),('router','Huawei'),('router','ZTE'),('router','Tenda'),('router','Mercusys'),('router','D-Link'),('router','Xiaomi'),
 ('mifi','Huawei'),('mifi','ZTE'),('mifi','TP-Link'),
 ('repeater','TP-Link'),('repeater','Tenda'),('repeater','Mercusys'),('repeater','Xiaomi'),('repeater','D-Link'),
 ('simrouter','Huawei'),('simrouter','ZTE'),('simrouter','TP-Link'),('simrouter','Tenda')) v(t,b) on conflict do nothing;
insert into activities.dvb_catalog(kind, parent, value) select 'product', b, p from (values
 ('Sony','بلايستيشن 5 سليم'),('Sony','بلايستيشن 5 سليم ديجيتال'),('Sony','بلايستيشن 5 برو'),('Sony','يد تحكم DualSense'),('Microsoft','إكس بوكس سيريز S'),('Microsoft','إكس بوكس سيريز X'),('Nintendo','نينتندو سويتش 2'),
 ('Panasonic','تليفون لاسلكي KX-TGC310'),('Panasonic','تليفون لاسلكي KX-TGB110'),('Gigaset','تليفون لاسلكي A170'),('Gigaset','تليفون لاسلكي A690'),('Alcatel','تليفون لاسلكي F860'),('Philips','تليفون لاسلكي D1601'),
 ('TP-Link','راوتر Archer C6'),('TP-Link','راوتر Archer AX23'),('TP-Link','مقوي إشارة RE305'),('TP-Link','مقوي إشارة RE705X'),('TP-Link','ماي فاي M7350'),('TP-Link','راوتر شريحة TL-MR100'),('TP-Link','راوتر شريحة Archer MR600'),
 ('Huawei','راوتر WiFi AX3'),('Huawei','ماي فاي E5576'),('Huawei','ماي فاي E5785'),('Huawei','راوتر شريحة B311'),('Huawei','راوتر شريحة B535'),('Huawei','راوتر شريحة 5G CPE Pro'),
 ('ZTE','راوتر H188A'),('ZTE','ماي فاي MF927U'),('ZTE','راوتر شريحة MF286'),('ZTE','راوتر شريحة 5G MC888'),
 ('Tenda','راوتر AC10'),('Tenda','مقوي إشارة A18'),('Tenda','راوتر شريحة 4G03'),('Mercusys','راوتر MR70X'),('Mercusys','مقوي إشارة ME30'),('D-Link','راوتر DIR-842'),('Xiaomi','مقوي إشارة WiFi Range Extender AC1200')) v(b,p) on conflict do nothing;
insert into activities.dvb_catalog(kind, parent, value) select 'capacity', t, c from (values
 ('gaming','1TB'),('gaming','825GB'),('gaming','2TB'),('cordless','سماعة واحدة'),('cordless','سماعتان'),('cordless','3 سماعات'),
 ('router','AC1200'),('router','AX1500'),('router','AX3000'),('mifi','4G 150Mbps'),('mifi','4G+ 300Mbps'),('repeater','AC750'),('repeater','AC1200'),('repeater','AX1500'),
 ('simrouter','4G 150Mbps'),('simrouter','4G+ 300Mbps'),('simrouter','5G')) v(t,c) on conflict do nothing;
insert into activities.dvb_catalog(kind, parent, value) select 'spec:'||f, t, v from (values
 ('gaming','الإصدار','قرص'),('gaming','الإصدار','ديجيتال'),('gaming','عدد أذرع التحكم','1'),('gaming','عدد أذرع التحكم','2'),('gaming','اللون','أبيض'),('gaming','اللون','أسود'),
 ('cordless','الشاشة','ملونة'),('cordless','الشاشة','أبيض وأسود'),('cordless','كاشف الرقم','نعم'),('cordless','مدى التغطية','50م داخلي / 300م خارجي'),
 ('router','المعيار','Wi-Fi 5'),('router','المعيار','Wi-Fi 6'),('router','النطاق','ثنائي 2.4/5GHz'),('router','عدد الهوائيات','4'),('router','المنافذ','4 LAN'),
 ('mifi','الشبكة','4G'),('mifi','الشبكة','4G+'),('mifi','البطارية','1500mAh'),('mifi','البطارية','3000mAh'),('mifi','عدد الأجهزة المتصلة','10'),('mifi','عدد الأجهزة المتصلة','16'),
 ('repeater','المعيار','Wi-Fi 5'),('repeater','المعيار','Wi-Fi 6'),('repeater','منفذ شبكة','نعم'),
 ('simrouter','الشبكة','4G'),('simrouter','الشبكة','5G'),('simrouter','عدد الأجهزة المتصلة','32'),('simrouter','عدد الأجهزة المتصلة','64'),('simrouter','المنافذ','LAN + خط أرضي')) x(t,f,v) on conflict do nothing;
