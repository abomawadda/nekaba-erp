# فيديو «نقابتي» ثلاثي الأبعاد

مصدر الفيديو التعريفي: شخصيات وموبايل مجسم بشاشات التطبيق الفعلية ببيانات تجريبية. لا يُنشر مع الموقع (الموقع من `web/` فقط).

| الملف | الدور |
|---|---|
| `SCRIPT.md` | سيناريو النسخة الكاملة |
| `kit.js` و`cast.js` و`base.js` | الشخصيات والموبايل والشعار والإضاءة |
| `film.html` | المشاهد والحركة والنصوص، `renderAt(t)` |
| `lines.json` و`caps.json` و`voice/` | الكلام، والنصوص الظاهرة، والصوت المختار |
| `shots.mjs` | التقاط شاشات التطبيق |
| `tts.py` | توليد الصوت المصري (NAMAA-Egyptian-TTS، رخصة MIT) |
| `mix.py` | التوقيت وحركة الشفايف والموسيقى (أصلية، مولّدة بالكود) |

## التشغيل (من `tools/promo`)
```
npm i && cp ../../web/img/logo-union.png logo.png && cp ../../web/fonts/*.woff2 .
node -e "import('qrcode').then(q => q.default.toFile('qr.png', 'https://nekaba-erp.vercel.app', { margin: 1, width: 600 }))"
(cd ../../web && python3 -m http.server 8787 &) ; python3 -m http.server 8790 &
node shots.mjs
python3 mix.py .9
for o in 0 1 2 3; do node render.mjs 0 99999 4 $o & done; wait
ffmpeg -framerate 25 -i fr/%05d.jpg -i mix.wav -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -shortest nekabaty.mp4
```
الصوت: `pip install chatterbox-tts 'setuptools<81'` ثم `python tts.py 1,2,3`، واختيار الأوضح في `pick.json`.
