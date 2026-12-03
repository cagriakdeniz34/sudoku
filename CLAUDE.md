# Sudoku — Claude Code talimatları

- Proje belgesi: docs/SUDOKU_PROJE.md. Her göreve başlamadan önce ilgili bölümü oku.
- Yığın: Expo + React Native + TypeScript (strict), expo-router, zustand, AsyncStorage, Jest.
- src/engine/ saf TypeScript'tir; React/Expo import etme. Math.random kullanma, rng parametresi al.
- Her fazın sonunda: `npx tsc --noEmit`, `npx jest`, `npx eslint .` çalıştır ve hepsi geçmeden fazı bitmiş sayma.
- Kullanıcıya görünen tüm metinler Türkçe.
- Bir fazı bitirince kısa bir özet yaz ve git commit at: "faz-N: <özet>".
- Belgeyle çelişen bir karar gerekirse önce sor.
- Altın testleri (`__tests__/engine/golden.test.ts`) asla sadece yeni çıktıya göre güncelleme. Kırılırsa ya değişikliği geri al ya da `GENERATOR_VERSION`'ı artırıp eski sürümün üretim yolunu koru (bkz. `src/engine/version.ts`).
- Commit mesajlarına ve PR açıklamalarına `Co-Authored-By` / "Generated with Claude Code" satırı ekleme.
