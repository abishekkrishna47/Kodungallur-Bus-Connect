-- Starting data: towns, KSRTC and the sources looked at so far. No bus timings.
-- Safe to run again: rows that already exist are left alone.

insert into public.cities
  (slug, name_en, name_ml, district_en, district_ml, aliases, featured, sort_order,
   latitude, longitude, location_source)
values
  ('kodungallur', 'Kodungallur', 'കൊടുങ്ങല്ലൂർ', 'Thrissur', 'തൃശ്ശൂർ', array['Cranganore', 'Kodungalloor'], null, 10, 10.23263, 76.19513, 'GeoNames'),
  ('thrissur', 'Thrissur', 'തൃശ്ശൂർ', 'Thrissur', 'തൃശ്ശൂർ', array['Trichur', 'തൃശൂർ'], 'nearby', 20, 10.51667, 76.21667, 'GeoNames'),
  ('ernakulam', 'Ernakulam', 'എറണാകുളം', 'Ernakulam', 'എറണാകുളം', array['EKM'], 'nearby', 30, 9.98161, 76.29989, 'Wikipedia'),
  ('kochi', 'Kochi', 'കൊച്ചി', 'Ernakulam', 'എറണാകുളം', array['Cochin'], 'nearby', 40, 9.93988, 76.26022, 'GeoNames'),
  ('aluva', 'Aluva', 'ആലുവ', 'Ernakulam', 'എറണാകുളം', array['Alwaye'], 'nearby', 50, 10.10764, 76.35158, 'GeoNames'),
  ('north-paravur', 'North Paravur', 'വടക്കൻ പറവൂർ', 'Ernakulam', 'എറണാകുളം', array['Paravur', 'Paravoor', 'N Paravur'], 'nearby', 60, 10.15, 76.23, 'Wikipedia'),
  ('mala', 'Mala', 'മാള', 'Thrissur', 'തൃശ്ശൂർ', '{}', 'nearby', 70, 10.24018, 76.26119, 'Wikipedia'),
  ('irinjalakuda', 'Irinjalakuda', 'ഇരിങ്ങാലക്കുട', 'Thrissur', 'തൃശ്ശൂർ', array['Irinjalakkuda', 'IJK'], 'nearby', 80, 10.34238, 76.21124, 'GeoNames'),
  ('chalakudy', 'Chalakudy', 'ചാലക്കുടി', 'Thrissur', 'തൃശ്ശൂർ', array['Chalakkudy'], 'nearby', 90, 10.30067, 76.33763, 'GeoNames'),
  ('guruvayur', 'Guruvayur', 'ഗുരുവായൂർ', 'Thrissur', 'തൃശ്ശൂർ', array['Guruvayoor'], 'nearby', 100, 10.5943, 76.0411, 'GeoNames'),
  ('angamaly', 'Angamaly', 'അങ്കമാലി', 'Ernakulam', 'എറണാകുളം', array['Angamali'], null, 110, 10.19055, 76.38789, 'GeoNames'),
  ('vellangallur', 'Vellangallur', 'വെള്ളാങ്ങല്ലൂർ', 'Thrissur', 'തൃശ്ശൂർ', array['Vellangalloor'], null, 120, 10.3013, 76.216, 'Wikipedia'),
  ('palakkad', 'Palakkad', 'പാലക്കാട്', 'Palakkad', 'പാലക്കാട്', array['Palghat'], 'further', 130, 10.775, 76.651, 'Wikipedia'),
  ('kozhikode', 'Kozhikode', 'കോഴിക്കോട്', 'Kozhikode', 'കോഴിക്കോട്', array['Calicut'], 'further', 140, 11.24802, 75.7804, 'GeoNames'),
  ('kottayam', 'Kottayam', 'കോട്ടയം', 'Kottayam', 'കോട്ടയം', '{}', 'further', 150, 9.58692, 76.52132, 'GeoNames'),
  ('alappuzha', 'Alappuzha', 'ആലപ്പുഴ', 'Alappuzha', 'ആലപ്പുഴ', array['Alleppey'], 'further', 160, 9.49004, 76.3264, 'GeoNames'),
  ('kollam', 'Kollam', 'കൊല്ലം', 'Kollam', 'കൊല്ലം', array['Quilon'], 'further', 170, 8.88113, 76.58469, 'GeoNames'),
  ('thiruvananthapuram', 'Thiruvananthapuram', 'തിരുവനന്തപുരം', 'Thiruvananthapuram', 'തിരുവനന്തപുരം', array['Trivandrum', 'TVM'], 'further', 180, 8.4855, 76.94924, 'GeoNames'),
  ('kannur', 'Kannur', 'കണ്ണൂർ', 'Kannur', 'കണ്ണൂർ', array['Cannanore'], 'further', 190, 11.86752, 75.35763, 'GeoNames'),
  ('kasaragod', 'Kasaragod', 'കാസർഗോഡ്', 'Kasaragod', 'കാസർഗോഡ്', array['Kasargod'], 'further', 200, 12.49838, 74.98959, 'GeoNames'),
  ('munnar', 'Munnar', 'മൂന്നാർ', 'Idukki', 'ഇടുക്കി', '{}', 'further', 210, 10.08818, 77.06239, 'GeoNames')
on conflict (slug) do nothing;

insert into public.operators (name, operator_type) values ('KSRTC', 'ksrtc')
on conflict (name) do nothing;

insert into public.data_sources (name, source_type, url, licence, attribution, permission, coverage, notes, last_checked_on)
values
  ('Ticket to Get Lost', 'website', 'https://www.tickettogetlost.com/', null, null, 'ask_first',
   'KSRTC departures from Kodungallur by destination',
   'Travel blog. No permission to copy found. Use as a checklist until the owner agrees.', '2026-12-28'),
  ('Jungle Bus KochiTransport', 'gtfs', 'https://jungle-bus.github.io/KochiTransport/', 'ODbL-1.0',
   'Jungle Bus © OpenStreetMap contributors', 'allowed', 'Kochi city buses and boats',
   'Feed dates ended 25 March 2023. Leaves out KSRTC and mofussil intercity buses. Derived data must keep the same licence.', '2026-12-28'),
  ('Chalo', 'website', 'https://chalo.com/', null, null, 'reference_only', 'KSRTC live locations',
   'Link only. No public API assumed.', '2026-12-28')
on conflict (name) do nothing;
