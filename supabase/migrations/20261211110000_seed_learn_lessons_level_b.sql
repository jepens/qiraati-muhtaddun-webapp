-- AI Qur'an Companion: DRAFT lessons for level B (huruf berharakat), MVP plan T16.
--
-- Written by Claude as a first draft for the founder to review: method-inspired, not copied
-- from any book. Status 'draft' keeps them invisible to learners; admins see them in /belajar
-- (learn_lessons RLS), so they can be reviewed in the app. After review, publish with:
--
--   update public.learn_lessons set status = 'published' where level = 'B';
--
-- 12 lessons: kasrah and dhammah next to fathah, thick letters with all three, letter shapes at
-- the start of a word, then whole words. 4 introduction, 5 drill, 3 reading (25% audio,
-- under the spec's one-third). src/modules/companion/__tests__/lessonSeed.test.ts derives the
-- reading of every Arabic word in the drills from the level A letter sounds and checks the
-- answer keys against it.
--
-- Existing rows are left alone (on conflict do nothing), so re-running never overwrites edits.

insert into public.learn_lessons (level, order_index, title, kind, status, content) values
('B', 1, 'Mengenal kasrah (i)', 'letter', 'draft', $lesson$
{
  "intro": "Kasrah adalah garis kecil miring di bawah huruf. Huruf berkasrah dibaca dengan bunyi i.",
  "letters": [
    {
      "char": "ا",
      "voweled": "إِ",
      "name": "Alif berkasrah",
      "sound": "i",
      "tip": "Alif yang berkasrah ditulis dengan hamzah di bawahnya: إِ. Dibaca i."
    },
    {
      "char": "ب",
      "voweled": "بِ",
      "name": "Ba berkasrah",
      "sound": "bi",
      "tip": "Rapatkan kedua bibir, lalu bunyikan i: bi."
    },
    {
      "char": "ت",
      "voweled": "تِ",
      "name": "Ta berkasrah",
      "sound": "ti",
      "tip": "Ujung lidah di pangkal gigi seri atas: ti, tipis."
    },
    {
      "char": "ج",
      "voweled": "جِ",
      "name": "Jim berkasrah",
      "sound": "ji",
      "tip": "Tengah lidah ke langit-langit: ji."
    },
    {
      "char": "د",
      "voweled": "دِ",
      "name": "Dal berkasrah",
      "sound": "di",
      "tip": "Ujung lidah di pangkal gigi seri atas, bersuara: di."
    },
    {
      "char": "س",
      "voweled": "سِ",
      "name": "Sin berkasrah",
      "sound": "si",
      "tip": "Desis tipis: si. Bedakan dengan صِ yang dibaca tebal."
    }
  ]
}
$lesson$::jsonb),
('B', 2, 'Latihan fathah dan kasrah', 'drill', 'draft', $lesson$
{
  "intro": "Fathah di atas huruf dibaca a, kasrah di bawah huruf dibaca i.",
  "questions": [
    {
      "prompt": "Bagaimana membacanya?",
      "display": "بِ",
      "options": [
        "ba",
        "bi",
        "ti"
      ],
      "answer": 1,
      "explain": "Garis di bawah huruf adalah kasrah: dibaca i."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "تَ",
      "options": [
        "ti",
        "ta",
        "ba"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "جِ",
      "options": [
        "ja",
        "ji",
        "ḥi"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "سِ",
      "options": [
        "si",
        "sa",
        "syi"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana yang dibaca \"di\"?",
      "options": [
        "دَ",
        "دِ",
        "ذِ"
      ],
      "answer": 1
    },
    {
      "prompt": "Mana yang dibaca \"ta\"?",
      "options": [
        "تِ",
        "ثَ",
        "تَ"
      ],
      "answer": 2
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "إِ",
      "options": [
        "a",
        "i",
        "ya"
      ],
      "answer": 1,
      "explain": "Alif berkasrah ditulis dengan hamzah di bawahnya: إِ, dibaca i."
    }
  ]
}
$lesson$::jsonb),
('B', 3, 'Mengenal dhammah (u)', 'letter', 'draft', $lesson$
{
  "intro": "Dhammah bentuknya seperti wau kecil di atas huruf. Huruf berdhammah dibaca dengan bunyi u, bibir dibulatkan.",
  "letters": [
    {
      "char": "ا",
      "voweled": "أُ",
      "name": "Alif berdhammah",
      "sound": "u",
      "tip": "Alif yang berdhammah ditulis dengan hamzah di atasnya: أُ. Dibaca u."
    },
    {
      "char": "ب",
      "voweled": "بُ",
      "name": "Ba berdhammah",
      "sound": "bu",
      "tip": "Bibir rapat, lalu dibulatkan: bu."
    },
    {
      "char": "ت",
      "voweled": "تُ",
      "name": "Ta berdhammah",
      "sound": "tu",
      "tip": "Ujung lidah di pangkal gigi seri atas, bibir dibulatkan: tu."
    },
    {
      "char": "ج",
      "voweled": "جُ",
      "name": "Jim berdhammah",
      "sound": "ju",
      "tip": "Tengah lidah ke langit-langit, bibir dibulatkan: ju."
    },
    {
      "char": "د",
      "voweled": "دُ",
      "name": "Dal berdhammah",
      "sound": "du",
      "tip": "Ujung lidah di pangkal gigi seri atas, bersuara: du."
    },
    {
      "char": "س",
      "voweled": "سُ",
      "name": "Sin berdhammah",
      "sound": "su",
      "tip": "Desis tipis, bibir dibulatkan: su."
    }
  ]
}
$lesson$::jsonb),
('B', 4, 'Latihan tiga harakat', 'drill', 'draft', $lesson$
{
  "intro": "Fathah dibaca a, kasrah dibaca i, dhammah dibaca u.",
  "questions": [
    {
      "prompt": "Bagaimana membacanya?",
      "display": "بُ",
      "options": [
        "ba",
        "bi",
        "bu"
      ],
      "answer": 2,
      "explain": "Tanda seperti wau kecil di atas huruf adalah dhammah: dibaca u."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "دُ",
      "options": [
        "du",
        "da",
        "di"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "جِ",
      "options": [
        "ju",
        "ji",
        "ja"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "أُ",
      "options": [
        "a",
        "i",
        "u"
      ],
      "answer": 2
    },
    {
      "prompt": "Mana yang dibaca \"tu\"?",
      "options": [
        "تُ",
        "تِ",
        "ثُ"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana yang dibaca \"si\"?",
      "options": [
        "سُ",
        "سِ",
        "شِ"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "تَ",
      "options": [
        "tu",
        "ti",
        "ta"
      ],
      "answer": 2
    },
    {
      "prompt": "Harakat apa yang dibaca \"u\"?",
      "options": [
        "Fathah",
        "Kasrah",
        "Dhammah"
      ],
      "answer": 2
    }
  ]
}
$lesson$::jsonb),
('B', 5, 'Membaca tiga harakat', 'reading', 'draft', $lesson$
{
  "intro": "Bacalah dengan suara, pelan dan jelas, dari kanan ke kiri. Setiap huruf muncul dengan fathah, kasrah, lalu dhammah.",
  "text": "بَ بِ بُ تَ تِ تُ جَ جِ جُ دَ دِ دُ سَ سِ سُ",
  "tip": "Baca per kelompok tiga: ba bi bu, ta ti tu, ja ji ju, da di du, sa si su."
}
$lesson$::jsonb),
('B', 6, 'Huruf tebal dengan tiga harakat', 'letter', 'draft', $lesson$
{
  "intro": "Huruf tebal tetap dibaca tebal dengan harakat apa pun. Bandingkan dengan pasangan tipisnya: ص dengan س, ق dengan ك.",
  "letters": [
    {
      "char": "ص",
      "voweled": "صَ",
      "name": "Shod berfathah",
      "sound": "sho",
      "tip": "Pangkal lidah terangkat, suara memenuhi mulut: sho, bukan sa."
    },
    {
      "char": "ص",
      "voweled": "صِ",
      "name": "Shod berkasrah",
      "sound": "shi",
      "tip": "Tetap tebal walau berkasrah: shi, bukan si."
    },
    {
      "char": "ص",
      "voweled": "صُ",
      "name": "Shod berdhammah",
      "sound": "shu",
      "tip": "Bibir dibulatkan, suara tetap tebal: shu, bukan su."
    },
    {
      "char": "ق",
      "voweled": "قَ",
      "name": "Qof berfathah",
      "sound": "qo",
      "tip": "Dari pangkal lidah paling belakang: qo, bukan ka."
    },
    {
      "char": "ق",
      "voweled": "قِ",
      "name": "Qof berkasrah",
      "sound": "qi",
      "tip": "Tetap dari pangkal lidah paling belakang dan tebal: qi, bukan ki."
    },
    {
      "char": "ق",
      "voweled": "قُ",
      "name": "Qof berdhammah",
      "sound": "qu",
      "tip": "Bibir dibulatkan, suara tetap tebal: qu, bukan ku."
    }
  ]
}
$lesson$::jsonb),
('B', 7, 'Latihan tebal dan tipis', 'drill', 'draft', $lesson$
{
  "intro": "Bedakan huruf tebal dari pasangan tipisnya, dengan harakat apa pun.",
  "questions": [
    {
      "prompt": "Bagaimana membacanya?",
      "display": "صِ",
      "options": [
        "si",
        "shi",
        "syi"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "سُ",
      "options": [
        "su",
        "shu",
        "syu"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "قُ",
      "options": [
        "ku",
        "qu",
        "qo"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "كِ",
      "options": [
        "ki",
        "qi",
        "ka"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana yang dibaca \"tho\"?",
      "options": [
        "تَ",
        "طَ",
        "ظَ"
      ],
      "answer": 1
    },
    {
      "prompt": "Mana yang dibaca \"khu\"?",
      "options": [
        "خُ",
        "حُ",
        "خِ"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "ضِ",
      "options": [
        "di",
        "dhi",
        "zhi"
      ],
      "answer": 1,
      "explain": "ض tetap dari sisi lidah dan tebal: dhi."
    },
    {
      "prompt": "Mana yang dibaca \"ghu\"?",
      "options": [
        "عُ",
        "غُ",
        "غِ"
      ],
      "answer": 1
    }
  ]
}
$lesson$::jsonb),
('B', 8, 'Huruf di awal kata', 'letter', 'draft', $lesson$
{
  "intro": "Saat disambung, kebanyakan huruf berubah bentuk. Di awal kata, huruf hanya tampak bagian depannya; titiknya tetap sama. Enam huruf tidak pernah disambung ke huruf sesudahnya: ا د ذ ر ز و.",
  "letters": [
    {
      "char": "ب",
      "voweled": "بَـ",
      "name": "Ba di awal kata",
      "sound": "ba",
      "tip": "Tinggal kepalanya; titik satu di bawah tetap ada."
    },
    {
      "char": "ت",
      "voweled": "تَـ",
      "name": "Ta di awal kata",
      "sound": "ta",
      "tip": "Bentuknya sama seperti بـ, tetapi dua titik di atas."
    },
    {
      "char": "ج",
      "voweled": "جَـ",
      "name": "Jim di awal kata",
      "sound": "ja",
      "tip": "Tanpa lengkungan bawah; titiknya tetap di bawah."
    },
    {
      "char": "س",
      "voweled": "سَـ",
      "name": "Sin di awal kata",
      "sound": "sa",
      "tip": "Tiga gigi kecil, tanpa ekor."
    },
    {
      "char": "ك",
      "voweled": "كَـ",
      "name": "Kaf di awal kata",
      "sound": "ka",
      "tip": "Garis atasnya miring, tanpa tanda kecil di dalamnya."
    },
    {
      "char": "ل",
      "voweled": "لَـ",
      "name": "Lam di awal kata",
      "sound": "la",
      "tip": "Tinggal tiang tegaknya."
    }
  ]
}
$lesson$::jsonb),
('B', 9, 'Mengenali huruf dalam kata', 'drill', 'draft', $lesson$
{
  "intro": "Kata Arab dibaca dari kanan. Temukan hurufnya, lalu baca suku demi suku.",
  "questions": [
    {
      "prompt": "Huruf pertama kata ini?",
      "display": "كَتَبَ",
      "options": [
        "ك",
        "ت",
        "ب"
      ],
      "answer": 0,
      "explain": "Huruf pertama ada di paling kanan: كَ."
    },
    {
      "prompt": "Huruf pertama kata ini?",
      "display": "جَعَلَ",
      "options": [
        "ل",
        "ع",
        "ج"
      ],
      "answer": 2
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "كَتَبَ",
      "options": [
        "kataba",
        "katiba",
        "kutiba"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "خَلَقَ",
      "options": [
        "kholaqo",
        "kalaqo",
        "kholaka"
      ],
      "answer": 0,
      "explain": "خَ dibaca kho dan قَ dibaca qo, keduanya tebal."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "ذَهَبَ",
      "options": [
        "zahaba",
        "dzahaba",
        "dahaba"
      ],
      "answer": 1
    },
    {
      "prompt": "Huruf mana yang tidak disambung ke huruf sesudahnya?",
      "options": [
        "ب",
        "د",
        "ك"
      ],
      "answer": 1,
      "explain": "ا د ذ ر ز و tidak pernah disambung ke huruf sesudahnya."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "رَزَقَ",
      "options": [
        "rozaqo",
        "razaka",
        "rozaka"
      ],
      "answer": 0
    }
  ]
}
$lesson$::jsonb),
('B', 10, 'Membaca kata berfathah', 'reading', 'draft', $lesson$
{
  "intro": "Bacalah kata-kata ini dengan suara, suku demi suku, dari kanan ke kiri.",
  "text": "خَلَقَ جَعَلَ كَتَبَ ذَهَبَ فَتَحَ رَزَقَ",
  "tip": "Suku demi suku: kho-la-qo, ja-'a-la, ka-ta-ba, dza-ha-ba, fa-ta-ḥa, ro-za-qo."
}
$lesson$::jsonb),
('B', 11, 'Kata dengan tiga harakat', 'drill', 'draft', $lesson$
{
  "intro": "Perhatikan harakat setiap huruf sebelum membaca katanya.",
  "questions": [
    {
      "prompt": "Bagaimana membacanya?",
      "display": "عَلِمَ",
      "options": [
        "'alima",
        "alama",
        "'ulima"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "سَمِعَ",
      "options": [
        "sami'a",
        "sama'a",
        "sumi'a"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "كُتِبَ",
      "options": [
        "kataba",
        "kutiba",
        "kitaba"
      ],
      "answer": 1,
      "explain": "كُ dhammah, تِ kasrah, بَ fathah: ku-ti-ba."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "حَسُنَ",
      "options": [
        "ḥasuna",
        "ḥasana",
        "ḥusina"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "شَرِبَ",
      "options": [
        "syaroba",
        "syariba",
        "syaraba"
      ],
      "answer": 1
    },
    {
      "prompt": "Mana yang dibaca \"kutiba\"?",
      "options": [
        "كَتَبَ",
        "كُتِبَ",
        "كُتُبُ"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "فَهِمَ",
      "options": [
        "fahima",
        "fahama",
        "fuhima"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "وُلِدَ",
      "options": [
        "walada",
        "wulida",
        "walida"
      ],
      "answer": 1
    }
  ]
}
$lesson$::jsonb),
('B', 12, 'Membaca kata dengan tiga harakat', 'reading', 'draft', $lesson$
{
  "intro": "Bacalah dengan suara, suku demi suku, dari kanan ke kiri.",
  "text": "عَلِمَ سَمِعَ فَهِمَ شَرِبَ حَسُنَ كَرُمَ كُتِبَ وُلِدَ",
  "tip": "Suku demi suku: 'a-li-ma, sa-mi-'a, fa-hi-ma, sya-ri-ba, ḥa-su-na, ka-ru-ma, ku-ti-ba, wu-li-da."
}
$lesson$::jsonb)
on conflict (level, order_index) do nothing;
