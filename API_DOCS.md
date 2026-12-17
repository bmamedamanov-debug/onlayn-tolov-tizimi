# Kredit nazorati API dokumentatsiyasi

Loyiha brauzer ichida `window.KreditNazoratiAPI` ochiq REST-uslubidagi JavaScript interfeysini taqdim etadi.

## Kreditlar ro'yxati

```js
const result = await window.KreditNazoratiAPI.getCredits();
console.log(result);
```

## Kredit qo'shish

```js
const result = await window.KreditNazoratiAPI.createCredit({
  owner: "admin",
  borrower: "Aziza Karimova",
  amount: 10000000,
  rate: 20,
  term: 12,
  date: "2026-12-16",
  monthlyIncome: 6000000,
  monthlyExpenses: 3000000,
  employment: "Dizayner",
  guarantorName: "Nodir Karimov",
  guarantorIncome: 7000000,
  guarantorPhone: "+998 90 000 00 00"
});
```

## AI tahlil

```js
const result = window.KreditNazoratiAPI.analyze({
  borrower: "Aziza Karimova",
  amount: 10000000,
  rate: 20,
  term: 12,
  monthlyIncome: 6000000,
  monthlyExpenses: 3000000,
  guarantorIncome: 7000000
}, "Bu mijoz to‘lay oladimi?");
```

Har bir javob `{ ok: true, data: ... }` yoki `{ ok: false, error: "..." }` formatida qaytadi.
