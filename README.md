# Kredit nazorati

Kredit, mijoz, kafil, to'lov tarixi va AI moliyaviy tahlilni boshqaruvchi brauzer ilovasi.
Ma'lumotlar brauzerning `localStorage` bazasida saqlanadi.

## Imkoniyatlar

- `admin / admin123` hisobiga kirish
- Yangi foydalanuvchi ro'yxatdan o'tishi, parolni tiklash va profilni tahrirlash
- Kredit qo'shish, to'lov qayd qilish, o'chirish, qidirish va holat bo'yicha filtr
- Demo kreditlar, kafil ma'lumotlari va to'lov tarixi
- Oylik to'lov, erkin mablag', yuklama foizi va to'lov qobiliyati bo'yicha AI tahlil
- `window.KreditNazoratiAPI` orqali ochiq JavaScript/JSON API

## Tuzilishi

- `index.html` — sahifa tarkibi va forma elementlari.
- `style.css` — sahifaning ko'rinishi va moslashuvchan dizayni.
- `src/domain/credits.mjs` — kredit hisob-kitoblari, muddatlar, formatlash va to'lovga layoqat qoidalari.
- `src/db.mjs` — localStorage bazasi, demo ma'lumotlar, autentifikatsiya va CRUD.
- `src/ai.mjs` — kredit qobiliyatini tahlil qiluvchi lokal AI moduli.
- `src/api.mjs` — ochiq `window.KreditNazoratiAPI` interfeysi.
- `src/services/credit-repository.mjs` — kredit ma'lumotlarini brauzer xotirasidan o'qish va yozish.
- `src/ui/credit-renderer.mjs` — jadval, umumiy ko'rsatkichlar, kalendar va javoblarni sahifada ko'rsatish.
- `src/app.mjs` — ilovani boshlash, holatni boshqarish va foydalanuvchi hodisalarini bog'lash.

## Ishga tushirish

ES modullar brauzerda ishlashi uchun sahifani mahalliy HTTP server orqali oching. VS Code'da `Live Server` kengaytmasidan foydalanib, `index.html` faylida **Open with Live Server** ni tanlang.

> AI yordamchi hozircha kiritilgan daromad va kredit ma'lumotlariga asoslangan oddiy hisob-kitob qiladi; tashqi AI xizmatiga ulanmagan.

API chaqirish namunasi: [API_DOCS.md](API_DOCS.md).
