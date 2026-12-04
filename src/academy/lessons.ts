import type { Technique } from '../engine';

/**
 * Faz 11.2 — ders metinleri. Her teknik: kartta görünen bir cümlelik özet, "Fikir" ekranının
 * 2–3 cümlelik anlatımı ve "Kural özeti" kartı. Örnek ekranı, alıştırma verisindeki ilk konumdan
 * ve mevcut görsel ipucu sisteminden (exampleFrames) üretilir.
 */
export interface Lesson {
  summary: string;
  idea: string[];
  rule: string;
}

export const LESSONS: Record<Technique, Lesson> = {
  nakedSingle: {
    summary: 'Adayı tek kalan hücreye o rakamı yaz.',
    idea: [
      'Her hücrenin satırı, sütunu ve kutusu birlikte 20 komşu hücre eder.',
      'Bu komşularda 1’den 9’a sekiz farklı rakam zaten varsa hücreye yalnızca kalan rakam gelebilir.',
      'Notlarda tek aday kalmış hücreler bu yüzden en kolay hamledir.',
    ],
    rule: 'Bir hücrenin tek adayı kaldıysa o rakam oraya yazılır.',
  },
  hiddenSingle: {
    summary: 'Bir birimde yalnızca bir yere gidebilen rakamı bul.',
    idea: [
      'Her satır, sütun ve kutuda 1–9 rakamlarının her biri tam bir kez bulunur.',
      'Bir rakam, birimin diğer boş hücrelerinin hepsine komşulardaki aynı rakam yüzünden giremiyorsa tek bir yeri kalır.',
      'Hücrenin başka adayları olsa bile rakam oraya yazılır: rakamın gidecek başka yeri yoktur.',
    ],
    rule: 'Bir rakam bir satır, sütun veya kutuda yalnızca bir hücreye gidebiliyorsa oraya yazılır.',
  },
  nakedPair: {
    summary: 'Aynı iki adayı paylaşan iki hücre, bu adayları birimden temizler.',
    idea: [
      'Aynı birimdeki iki hücrenin ikisinde de yalnızca aynı iki aday (ör. 3 ve 7) kaldıysa bu iki rakam bu iki hücreye paylaştırılır.',
      'Hangisinin nereye gideceği henüz bilinmese de birimin diğer hücrelerinde 3 ve 7 olamaz.',
    ],
    rule: 'İki hücre aynı iki adayı taşıyorsa, ortak birimlerinin diğer hücrelerinden bu adaylar silinir.',
  },
  pointing: {
    summary: 'Kutudaki aday tek bir çizgideyse, çizginin kutu dışından silinir.',
    idea: [
      'Bir rakam bir kutunun içinde yalnızca aynı satırdaki (ya da sütundaki) hücrelere gidebiliyor olsun.',
      'Rakam o kutuda mutlaka bu çizgiye gelecek; bu yüzden aynı çizginin kutu dışındaki hücrelerinde olamaz.',
    ],
    rule: 'Kutudaki bir aday tek bir satır/sütunda toplanmışsa, o satırın/sütunun kutu dışındaki hücrelerinden silinir.',
  },
  boxLine: {
    summary: 'Çizgideki aday tek bir kutudaysa, kutunun geri kalanından silinir.',
    idea: [
      'Gösteren ikilinin tersidir: bir rakam bir satırda (ya da sütunda) yalnızca tek bir kutunun içindeki hücrelere gidebiliyor olsun.',
      'Satırın o rakamı bu kutuda olacak; kutunun bu satır dışındaki hücrelerinde o rakam olamaz.',
    ],
    rule: 'Bir satırdaki/sütundaki aday tek bir kutuda toplanmışsa, o kutunun diğer hücrelerinden silinir.',
  },
  nakedTriple: {
    summary: 'Üç hücre üç adayı paylaşıyorsa bu adaylar birimden temizlenir.',
    idea: [
      'Açık ikilinin üç hücreli hâlidir: aynı birimdeki üç hücrenin adayları birlikte yalnızca üç rakamdan (ör. 2, 5, 8) oluşuyorsa bu üç rakam bu üç hücreye gider.',
      'Hücrelerin her birinde üç adayın hepsinin bulunması gerekmez; 2/5, 5/8 ve 2/8 de üçlü oluşturur.',
    ],
    rule: 'Üç hücrenin adayları toplam üç rakamsa, ortak birimin diğer hücrelerinden bu rakamlar silinir.',
  },
  hiddenPair: {
    summary:
      'İki rakam yalnızca aynı iki hücreye gidebiliyorsa, o hücrelerin diğer adayları silinir.',
    idea: [
      'Bir birimde iki rakam (ör. 4 ve 9) yalnızca aynı iki hücrede aday olarak duruyor olsun.',
      'Bu iki hücre 4 ve 9’a ayrılmıştır; hücrelerdeki diğer adaylar bu yüzden silinebilir.',
      'Gizli ikili, silme yapılınca açık ikiliye dönüşür.',
    ],
    rule: 'İki rakam bir birimde yalnızca aynı iki hücreye gidebiliyorsa, bu hücrelerden diğer adaylar silinir.',
  },
  hiddenTriple: {
    summary: 'Üç rakam yalnızca aynı üç hücreye gidebiliyorsa, diğer adaylar silinir.',
    idea: [
      'Gizli ikilinin üç rakamlı hâlidir: bir birimde üç rakam yalnızca aynı üç hücrede aday olarak duruyor olsun.',
      'Bu üç hücre o üç rakama ayrılmıştır; hücrelerin diğer adayları silinir. Fark etmesi zordur, çünkü hücrelerde başka adaylar da vardır.',
    ],
    rule: 'Üç rakam bir birimde yalnızca aynı üç hücreye gidebiliyorsa, bu hücrelerden diğer adaylar silinir.',
  },
  xWing: {
    summary: 'İki satırda aynı iki sütuna sıkışan aday, o sütunlardan silinir.',
    idea: [
      'Bir rakam iki satırın her birinde yalnızca iki hücreye gidebiliyor ve bu hücreler aynı iki sütunda olsun: dört köşeli bir dikdörtgen oluşur.',
      'Rakam ya bir köşegene ya da diğerine gelir; her iki durumda da bu iki sütunun her birinde rakam bu satırlardan birinde olur.',
      'Bu yüzden iki sütunun diğer hücrelerinde o rakam olamaz. Satır ve sütunlar yer değiştirince de çalışır.',
    ],
    rule: 'Bir aday iki satırda yalnızca aynı iki sütunda duruyorsa, o sütunların diğer hücrelerinden silinir (veya tersi).',
  },
  swordfish: {
    summary: 'Üç satırda aynı üç sütuna sıkışan aday, o sütunlardan silinir.',
    idea: [
      'X-Wing’in üç satırlı hâlidir: bir rakam üç satırın her birinde en fazla üç hücreye gidebiliyor ve bu hücrelerin hepsi aynı üç sütunda olsun.',
      'Üç satırın üç rakamı bu üç sütuna dağılmak zorundadır; her sütunun rakamı bu satırlardan gelir.',
      'Bu yüzden üç sütunun diğer hücrelerinde o rakam olamaz.',
    ],
    rule: 'Bir aday üç satırda yalnızca aynı üç sütunda duruyorsa, o sütunların diğer hücrelerinden silinir (veya tersi).',
  },
  xyWing: {
    summary: 'İki adaylı üç hücrenin oluşturduğu kıskaç, ortak adayı siler.',
    idea: [
      'Ortadaki (pivot) hücrenin iki adayı var: X ve Y. Pivotu gören iki kanat hücresinin adayları X/Z ve Y/Z.',
      'Pivot X olursa birinci kanat Z olur; Y olursa ikinci kanat Z olur. Her durumda kanatlardan biri Z’dir.',
      'Bu yüzden iki kanadı birden gören hücrelerde Z olamaz.',
    ],
    rule: 'Pivot X/Y, kanatlar X/Z ve Y/Z ise iki kanadı da gören hücrelerden Z silinir.',
  },
};
