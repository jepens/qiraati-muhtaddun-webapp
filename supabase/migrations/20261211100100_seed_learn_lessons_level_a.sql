-- AI Qur'an Companion: DRAFT lessons for level A (mengenal huruf hijaiyah), MVP plan T16.
--
-- Written by Claude as a first draft for the founder to review: method-inspired, not copied
-- from any book. Status 'draft' keeps them invisible to learners; admins see them in /belajar
-- (learn_lessons RLS), so they can be reviewed in the app. After review, publish with:
--
--   update public.learn_lessons set status = 'published' where level = 'A';
--
-- 16 lessons cover all 29 letters (28 + hamzah): 7 letter, 6 drill, 3 reading (19% audio, under
-- the spec's one-third). The content shape is checked by
-- src/modules/companion/__tests__/lessonSeed.test.ts against lib/lessonContent.ts.
--
-- Existing rows are left alone (on conflict do nothing), so re-running never overwrites edits.

insert into public.learn_lessons (level, order_index, title, kind, status, content) values
('A', 1, 'Mengenal ا ب ت ث', 'letter', 'draft', $lesson$
{
  "intro": "Huruf hijaiyah ditulis dan dibaca dari kanan ke kiri. Kita mulai dari empat huruf pertama. Perhatikan bentuknya, lalu ucapkan bunyinya dengan harakat fathah (a).",
  "letters": [
    {
      "char": "ا",
      "voweled": "أَ",
      "name": "Alif",
      "sound": "a",
      "tip": "Dibaca \"a\" pendek dan jelas. Alif yang berharakat ditulis dengan hamzah di atasnya: أَ."
    },
    {
      "char": "ب",
      "voweled": "بَ",
      "name": "Ba",
      "sound": "ba",
      "tip": "Rapatkan kedua bibir, lalu lepaskan."
    },
    {
      "char": "ت",
      "voweled": "تَ",
      "name": "Ta",
      "sound": "ta",
      "tip": "Ujung lidah menempel di pangkal gigi seri atas. Bunyinya tipis, tidak tebal."
    },
    {
      "char": "ث",
      "voweled": "ثَ",
      "name": "Tsa",
      "sound": "tsa",
      "tip": "Ujung lidah menyentuh ujung gigi seri atas, udara mendesis, seperti \"th\" pada kata Inggris \"think\". Bukan \"sa\"."
    }
  ]
}
$lesson$::jsonb),
('A', 2, 'Latihan ا ب ت ث', 'drill', 'draft', $lesson$
{
  "intro": "Bentuk ب, ت dan ث sama; yang membedakan adalah titiknya. Pilih jawaban yang tepat.",
  "questions": [
    {
      "prompt": "Huruf apa ini?",
      "display": "ب",
      "options": [
        "Ba",
        "Ta",
        "Tsa"
      ],
      "answer": 0,
      "explain": "Ba punya satu titik di bawah."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ت",
      "options": [
        "Tsa",
        "Ta",
        "Ba"
      ],
      "answer": 1,
      "explain": "Ta punya dua titik di atas."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ث",
      "options": [
        "Ta",
        "Ba",
        "Tsa"
      ],
      "answer": 2,
      "explain": "Tsa punya tiga titik di atas."
    },
    {
      "prompt": "Mana huruf Alif?",
      "options": [
        "ب",
        "ا",
        "ت"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "تَ",
      "options": [
        "ta",
        "ba",
        "tsa"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "ثَ",
      "options": [
        "sa",
        "tsa",
        "ta"
      ],
      "answer": 1,
      "explain": "ث dibaca dengan ujung lidah menyentuh ujung gigi seri atas, bukan \"sa\"."
    },
    {
      "prompt": "Apa yang membedakan ب, ت dan ث?",
      "options": [
        "Jumlah dan letak titiknya",
        "Panjang garisnya",
        "Arah hurufnya"
      ],
      "answer": 0
    }
  ]
}
$lesson$::jsonb),
('A', 3, 'Mengenal ج ح خ', 'letter', 'draft', $lesson$
{
  "intro": "Tiga huruf ini bentuknya sama; yang membedakan adalah titiknya. ح dan خ diucapkan dari tenggorokan.",
  "letters": [
    {
      "char": "ج",
      "voweled": "جَ",
      "name": "Jim",
      "sound": "ja",
      "tip": "Tengah lidah menempel ke langit-langit, lalu lepaskan."
    },
    {
      "char": "ح",
      "voweled": "حَ",
      "name": "Ha (ح)",
      "sound": "ḥa",
      "tip": "Dari tengah tenggorokan, napas dihembuskan tanpa serak. Lebih berdesah daripada ه."
    },
    {
      "char": "خ",
      "voweled": "خَ",
      "name": "Kho",
      "sound": "kho",
      "tip": "Dari ujung tenggorokan dekat mulut, terdengar serak seperti mengorok halus. Bunyinya tebal."
    }
  ]
}
$lesson$::jsonb),
('A', 4, 'Latihan ج ح خ', 'drill', 'draft', $lesson$
{
  "intro": "Perhatikan titiknya: ج di dalam lengkungan, خ di atas, ح tanpa titik.",
  "questions": [
    {
      "prompt": "Huruf apa ini?",
      "display": "ج",
      "options": [
        "Jim",
        "Ha (ح)",
        "Kho"
      ],
      "answer": 0,
      "explain": "Jim punya satu titik di dalam lengkungannya."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "خ",
      "options": [
        "Ha (ح)",
        "Kho",
        "Jim"
      ],
      "answer": 1,
      "explain": "Kho punya satu titik di atas."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ح",
      "options": [
        "Kho",
        "Jim",
        "Ha (ح)"
      ],
      "answer": 2,
      "explain": "Ha (ح) tidak bertitik."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "خَ",
      "options": [
        "ḥa",
        "kho",
        "ja"
      ],
      "answer": 1
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "جَ",
      "options": [
        "ja",
        "ḥa",
        "kho"
      ],
      "answer": 0
    },
    {
      "prompt": "Huruf ح diucapkan dari mana?",
      "options": [
        "Tengah tenggorokan",
        "Kedua bibir",
        "Ujung lidah"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana huruf Ta?",
      "options": [
        "ث",
        "ت",
        "ب"
      ],
      "answer": 1,
      "explain": "Ta punya dua titik di atas."
    }
  ]
}
$lesson$::jsonb),
('A', 5, 'Mengenal د ذ ر ز', 'letter', 'draft', $lesson$
{
  "intro": "Dua pasang huruf yang mirip: د dengan ذ, dan ر dengan ز. Yang bertitik satu di atas adalah pasangan bersuara desis.",
  "letters": [
    {
      "char": "د",
      "voweled": "دَ",
      "name": "Dal",
      "sound": "da",
      "tip": "Ujung lidah di pangkal gigi seri atas, sama seperti ت tetapi bersuara."
    },
    {
      "char": "ذ",
      "voweled": "ذَ",
      "name": "Dzal",
      "sound": "dza",
      "tip": "Ujung lidah menyentuh ujung gigi seri atas dan bersuara, seperti \"th\" pada kata Inggris \"this\". Bukan \"za\"."
    },
    {
      "char": "ر",
      "voweled": "رَ",
      "name": "Ro",
      "sound": "ro",
      "tip": "Ujung lidah dekat gusi atas, sedikit bergetar."
    },
    {
      "char": "ز",
      "voweled": "زَ",
      "name": "Zai",
      "sound": "za",
      "tip": "Ujung lidah dekat gigi seri bawah, suaranya berdesing dan bersuara."
    }
  ]
}
$lesson$::jsonb),
('A', 6, 'Latihan د ذ ر ز', 'drill', 'draft', $lesson$
{
  "intro": "Bedakan pasangan yang mirip dari titiknya.",
  "questions": [
    {
      "prompt": "Huruf apa ini?",
      "display": "ذ",
      "options": [
        "Dal",
        "Dzal",
        "Ro"
      ],
      "answer": 1,
      "explain": "Dzal adalah Dal dengan satu titik di atas."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ز",
      "options": [
        "Ro",
        "Zai",
        "Dzal"
      ],
      "answer": 1,
      "explain": "Zai adalah Ro dengan satu titik di atas."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "د",
      "options": [
        "Dal",
        "Zai",
        "Ro"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "رَ",
      "options": [
        "ro",
        "da",
        "za"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "ذَ",
      "options": [
        "da",
        "dza",
        "za"
      ],
      "answer": 1,
      "explain": "ذ diucapkan dengan ujung lidah menyentuh ujung gigi seri atas, bukan \"za\"."
    },
    {
      "prompt": "Mana huruf Zai?",
      "options": [
        "ر",
        "ذ",
        "ز"
      ],
      "answer": 2
    },
    {
      "prompt": "Mana yang tidak bertitik?",
      "options": [
        "ذ",
        "د",
        "ز"
      ],
      "answer": 1
    }
  ]
}
$lesson$::jsonb),
('A', 7, 'Membaca ا sampai ز', 'reading', 'draft', $lesson$
{
  "intro": "Bacalah deretan huruf berharakat fathah ini dengan suara, pelan dan jelas, dari kanan ke kiri.",
  "text": "أَ بَ تَ ثَ جَ حَ خَ دَ ذَ رَ زَ",
  "tip": "Setiap huruf dibaca pendek: a, ba, ta, tsa, ja, ḥa, kho, da, dza, ro, za."
}
$lesson$::jsonb),
('A', 8, 'Mengenal س ش ص ض', 'letter', 'draft', $lesson$
{
  "intro": "Dua pasang lagi: س dengan ش, dan ص dengan ض. ص dan ض dibaca tebal.",
  "letters": [
    {
      "char": "س",
      "voweled": "سَ",
      "name": "Sin",
      "sound": "sa",
      "tip": "Ujung lidah dekat gigi seri bawah, desis tipis tanpa suara."
    },
    {
      "char": "ش",
      "voweled": "شَ",
      "name": "Syin",
      "sound": "sya",
      "tip": "Tengah lidah ke arah langit-langit, udara menyebar di dalam mulut."
    },
    {
      "char": "ص",
      "voweled": "صَ",
      "name": "Shod",
      "sound": "sho",
      "tip": "Seperti س tetapi tebal: pangkal lidah terangkat sehingga suara memenuhi mulut."
    },
    {
      "char": "ض",
      "voweled": "ضَ",
      "name": "Dhod",
      "sound": "dho",
      "tip": "Sisi lidah menekan gigi geraham atas, bunyinya tebal. Bukan \"da\" dan bukan \"za\"."
    }
  ]
}
$lesson$::jsonb),
('A', 9, 'Latihan س ش ص ض', 'drill', 'draft', $lesson$
{
  "intro": "Perhatikan titik dan tebal-tipisnya bunyi.",
  "questions": [
    {
      "prompt": "Huruf apa ini?",
      "display": "ش",
      "options": [
        "Sin",
        "Syin",
        "Shod"
      ],
      "answer": 1,
      "explain": "Syin adalah Sin dengan tiga titik di atas."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ض",
      "options": [
        "Shod",
        "Dhod",
        "Dal"
      ],
      "answer": 1,
      "explain": "Dhod adalah Shod dengan satu titik di atas."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "صَ",
      "options": [
        "sa",
        "sho",
        "sya"
      ],
      "answer": 1,
      "explain": "ص dibaca tebal; س dibaca tipis."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "سَ",
      "options": [
        "sa",
        "sho",
        "tsa"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "ضَ",
      "options": [
        "da",
        "dho",
        "za"
      ],
      "answer": 1,
      "explain": "ض diucapkan dengan sisi lidah menekan geraham atas, bukan \"da\" atau \"za\"."
    },
    {
      "prompt": "Huruf ض diucapkan dengan...",
      "options": [
        "Sisi lidah menekan geraham atas",
        "Kedua bibir",
        "Ujung lidah di ujung gigi"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana huruf Shod?",
      "options": [
        "س",
        "ص",
        "ض"
      ],
      "answer": 1
    }
  ]
}
$lesson$::jsonb),
('A', 10, 'Mengenal ط ظ ع غ', 'letter', 'draft', $lesson$
{
  "intro": "Dua pasang berikutnya: ط dengan ظ yang dibaca tebal, lalu ع dengan غ yang diucapkan dari tenggorokan.",
  "letters": [
    {
      "char": "ط",
      "voweled": "طَ",
      "name": "Tho",
      "sound": "tho",
      "tip": "Ujung lidah di pangkal gigi seri atas seperti ت, tetapi tebal dan kuat."
    },
    {
      "char": "ظ",
      "voweled": "ظَ",
      "name": "Zho",
      "sound": "zho",
      "tip": "Ujung lidah menyentuh ujung gigi seri atas seperti ذ, tetapi tebal."
    },
    {
      "char": "ع",
      "voweled": "عَ",
      "name": "'Ain",
      "sound": "'a",
      "tip": "Dari tengah tenggorokan, suaranya tertahan. Lebih dalam daripada alif."
    },
    {
      "char": "غ",
      "voweled": "غَ",
      "name": "Ghoin",
      "sound": "gho",
      "tip": "Dari ujung tenggorokan dekat mulut, seperti berkumur. Bukan \"ga\"."
    }
  ]
}
$lesson$::jsonb),
('A', 11, 'Latihan ط ظ ع غ', 'drill', 'draft', $lesson$
{
  "intro": "Bedakan dari titik, lalu dari tempat keluarnya suara.",
  "questions": [
    {
      "prompt": "Huruf apa ini?",
      "display": "ظ",
      "options": [
        "Tho",
        "Zho",
        "Ghoin"
      ],
      "answer": 1,
      "explain": "Zho adalah Tho dengan satu titik di atas."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "غ",
      "options": [
        "'Ain",
        "Ghoin",
        "Fa"
      ],
      "answer": 1,
      "explain": "Ghoin adalah 'Ain dengan satu titik di atas."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "طَ",
      "options": [
        "ta",
        "tho",
        "da"
      ],
      "answer": 1,
      "explain": "ط dibaca tebal; ت dibaca tipis."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "غَ",
      "options": [
        "ga",
        "gho",
        "ka"
      ],
      "answer": 1,
      "explain": "غ seperti berkumur, dari ujung tenggorokan; bukan \"ga\"."
    },
    {
      "prompt": "Huruf ع diucapkan dari mana?",
      "options": [
        "Tengah tenggorokan",
        "Ujung lidah",
        "Kedua bibir"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana huruf Tho?",
      "options": [
        "ظ",
        "ط",
        "ت"
      ],
      "answer": 1
    },
    {
      "prompt": "Mana pasangan tipis dan tebal dari tempat yang sama?",
      "options": [
        "ت dan ط",
        "ب dan ط",
        "ع dan ت"
      ],
      "answer": 0,
      "explain": "ت dan ط sama-sama dari ujung lidah di pangkal gigi seri atas; ت tipis, ط tebal."
    }
  ]
}
$lesson$::jsonb),
('A', 12, 'Membaca س sampai غ', 'reading', 'draft', $lesson$
{
  "intro": "Bacalah dengan suara, pelan dan jelas, dari kanan ke kiri.",
  "text": "سَ شَ صَ ضَ طَ ظَ عَ غَ",
  "tip": "Perhatikan huruf yang tebal: sho, dho, tho, zho, gho."
}
$lesson$::jsonb),
('A', 13, 'Mengenal ف ق ك ل', 'letter', 'draft', $lesson$
{
  "intro": "Empat huruf berikutnya. Perhatikan beda ق yang tebal dan ك yang tipis.",
  "letters": [
    {
      "char": "ف",
      "voweled": "فَ",
      "name": "Fa",
      "sound": "fa",
      "tip": "Bibir bawah bagian dalam menyentuh ujung gigi seri atas."
    },
    {
      "char": "ق",
      "voweled": "قَ",
      "name": "Qof",
      "sound": "qo",
      "tip": "Pangkal lidah paling belakang menyentuh langit-langit lunak. Bunyinya tebal."
    },
    {
      "char": "ك",
      "voweled": "كَ",
      "name": "Kaf",
      "sound": "ka",
      "tip": "Pangkal lidah, sedikit lebih depan daripada ق, menyentuh langit-langit. Bunyinya tipis."
    },
    {
      "char": "ل",
      "voweled": "لَ",
      "name": "Lam",
      "sound": "la",
      "tip": "Ujung lidah menempel di gusi atas."
    }
  ]
}
$lesson$::jsonb),
('A', 14, 'Mengenal م ن و ه ء ي', 'letter', 'draft', $lesson$
{
  "intro": "Enam huruf terakhir. Setelah pelajaran ini, Anda sudah mengenal semua huruf hijaiyah.",
  "letters": [
    {
      "char": "م",
      "voweled": "مَ",
      "name": "Mim",
      "sound": "ma",
      "tip": "Rapatkan kedua bibir; suaranya keluar lewat hidung."
    },
    {
      "char": "ن",
      "voweled": "نَ",
      "name": "Nun",
      "sound": "na",
      "tip": "Ujung lidah menempel di gusi atas; suaranya keluar lewat hidung."
    },
    {
      "char": "و",
      "voweled": "وَ",
      "name": "Wau",
      "sound": "wa",
      "tip": "Bulatkan kedua bibir."
    },
    {
      "char": "ه",
      "voweled": "هَ",
      "name": "Ha (ه)",
      "sound": "ha",
      "tip": "Dari pangkal tenggorokan yang paling dalam, napasnya ringan. Lebih ringan daripada ح."
    },
    {
      "char": "ء",
      "voweled": "ءَ",
      "name": "Hamzah",
      "sound": "a",
      "tip": "Dari pangkal tenggorokan, suaranya terputus dengan jelas."
    },
    {
      "char": "ي",
      "voweled": "يَ",
      "name": "Ya",
      "sound": "ya",
      "tip": "Tengah lidah ke arah langit-langit."
    }
  ]
}
$lesson$::jsonb),
('A', 15, 'Latihan ف sampai ي', 'drill', 'draft', $lesson$
{
  "intro": "Latihan untuk sepuluh huruf terakhir.",
  "questions": [
    {
      "prompt": "Huruf apa ini?",
      "display": "ق",
      "options": [
        "Fa",
        "Qof",
        "Kaf"
      ],
      "answer": 1,
      "explain": "Qof punya dua titik di atas; Fa satu titik."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ف",
      "options": [
        "Fa",
        "Qof",
        "Wau"
      ],
      "answer": 0
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "قَ",
      "options": [
        "ka",
        "qo",
        "ga"
      ],
      "answer": 1,
      "explain": "ق dari pangkal lidah paling belakang dan tebal; ك lebih depan dan tipis."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ن",
      "options": [
        "Ba",
        "Nun",
        "Ta"
      ],
      "answer": 1,
      "explain": "Nun punya satu titik di atas dan lengkungannya lebih dalam."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "ي",
      "options": [
        "Ya",
        "Ta",
        "Nun"
      ],
      "answer": 0,
      "explain": "Ya punya dua titik di bawah."
    },
    {
      "prompt": "Huruf apa ini?",
      "display": "م",
      "options": [
        "Mim",
        "Wau",
        "Ha (ه)"
      ],
      "answer": 0
    },
    {
      "prompt": "Mana huruf Ha (ه)?",
      "options": [
        "ح",
        "ه",
        "خ"
      ],
      "answer": 1,
      "explain": "ه diucapkan dari pangkal tenggorokan, ringan."
    },
    {
      "prompt": "Bagaimana membacanya?",
      "display": "لَ",
      "options": [
        "la",
        "na",
        "ro"
      ],
      "answer": 0
    }
  ]
}
$lesson$::jsonb),
('A', 16, 'Membaca ف sampai ي', 'reading', 'draft', $lesson$
{
  "intro": "Bacalah dengan suara, pelan dan jelas, dari kanan ke kiri.",
  "text": "فَ قَ كَ لَ مَ نَ وَ هَ ءَ يَ",
  "tip": "Bedakan qo yang tebal dan ka yang tipis."
}
$lesson$::jsonb)
on conflict (level, order_index) do nothing;
