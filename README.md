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
