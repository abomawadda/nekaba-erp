-- إضافة عمود notes إلى activities.booking_people لتخزين ملاحظات المقعد/الفرد (مثل رقم التذكرة وفئتها)
ALTER TABLE activities.booking_people ADD COLUMN IF NOT EXISTS notes text;
