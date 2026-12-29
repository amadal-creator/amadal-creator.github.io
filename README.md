# Amadal Creators

موقع ثابت: HTML وCSS وJavaScript بلا build وبلا سيرفر.

- `data/ideas.json`: الأفكار، الأسابيع والخطة. أسبوع جديد = عنصر جديد فـ `weeks`، والأفكار ديالو فـ `ideas`.
- الحفظ وتبديل الخطة كيبقاو فالمتصفح (`localStorage`).
- باش يخدم فالجهاز: `python3 -m http.server` من هاد المجلد.
- GitHub Pages: Settings > Pages > Deploy from a branch > main / root. كاع الروابط نسبية، كيخدم فأي عنوان.

الخط: Readex Pro (SIL OFL). الصور `hero.jpg` و`vietnam.jpg` و`avatar.jpg` واللوغو مقطوعين من صورة التصميم ديال صاحب المشروع. الرسومات الأخرى أصلية (`assets/scenes.js`).

## الصورة والعنوان (`assets/studio.js`)

- داخل claude.ai: كيستعمل Claude (اللقطات + الهضرة اللي كيحطها المستخدم).
- برا (GitHub Pages ولا الجهاز): كيستعمل Gemini API بالمفتاح ديال المستخدم. الصوت كيتخرج فالمتصفح بـ Mediabunny (MPL-2.0، `assets/vendor/`). المفتاح كيبقى فالمتصفح، وما خاصوش يدخل للكود.

## V2

- **الجمع** (`scripts/collect.py`، `config/sources.json`، `.github/workflows/collect.yml`): Google Trends RSS وأخبار، مرتين فالنهار. النتيجة كتمشي لبرانش `data`، والموقع كيقراها من تما. إلا طاح مصدر كيبقى آخر داكشي اللي جا منو، والحالة ديالو كتبان فالصفحة. ما كاينش scraping ديال يوتيوب.
- **أفكار الأسبوع** (`scripts/ideas.py`، `scripts/weekly.py`): كيبداو من القناة. `data/channel.json` فيه الفيديوهات، الجمهور، المواضيع اللي خدمات واللي خاصنا نبعدو منها. كل فكرة خاصها تكون تكملة لفيديو كاين فالقناة، والأخبار والأعياد كيعطيو غير التوقيت. القوالب ف `data/premises.json`، والأفكار المكتوبة باليد ف `data/ideas.json`. ملي تنشر فيديو جديد زيدو ف `data/channel.json`، وحط `"strong": true` إلا خدم مزيان.
- **السكريبت** (`assets/script.js`، `assets/ai.js`): Claude داخل claude.ai، ولا Gemini بالمفتاح ديال المستخدم، ولا نسخ ولصق، ولا نموذج فالجهاز (تجريبي). السكريبتات كيبقاو ف IndexedDB ديال المتصفح.
- **الاختبارات**: `python -m unittest discover -s tests` من بعد `pip install -r scripts/requirements.txt`.
- الجدولة كتخدم غير ملي يكون الملف ف `main`. GitHub يقدر يأخرها، وكيوقفها من بعد 60 يوم بلا نشاط.
- الرخص: `THIRD_PARTY_NOTICES.md`.
- من بعد أي تبديل ف `assets/`: `python scripts/stamp.py`، باش المتصفح ما يبقاش شاد النسخة القديمة.

## بلا Claude

- المفتاح ديال Gemini كيتحط فالموقع (كيبقى غير فالمتصفح) وف`GEMINI_API_KEY` فـGitHub Secrets (باش `scripts/weekly.py` يوجد 3 أفكار فالسيمانة). ما كاين حتى مفتاح فالكود.
- الفابور كيعطي 20 طلب فالنهار لكل نموذج كبير، وما فيهش البحث ديال Google (تجربة 28 دجنبر 2026). داكشي علاش البحث كيدوز من ويكيبيديا، وكل معلومة كتبقى غير إلا كانت الجملة ديالها بالحرف فالمقال وفيها نفس الأرقام.
- المفتاح ديال YouTube Data API كيتحط غير فالموقع. الأرقام كيبانو وما كيتخزنوش.
