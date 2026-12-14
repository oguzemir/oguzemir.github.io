const projects = [
  {
    id: 'apex-legends',
    title: 'Apex Legends',
    role: ['Character rigging', 'Karakter rigleme'],
    kind: ['AAA battle royale · 100M+ players', 'AAA battle royale · 100 milyonun üzerinde oyuncu'],
    date: ['Oct 2025 – Mar 2026', 'Eki 2025 – Mar 2026'],
    description: [
      'I built character rigs in Maya with IK/FK systems and controls for the animation team.',
      'Maya’da karakter riglerini hazırladım. Animasyon ekibi için IK/FK sistemleri ve karakter kontrolleri kurdum.'
    ],
    tools: ['Maya', 'IK/FK', 'Control rigs'],
    links: [{ label: ['Steam', 'Steam'], url: 'https://store.steampowered.com/app/1172470/Apex_Legends/' }],
    category: '3d'
  },
  {
    id: 'rogue-legend',
    title: 'Rogue Legend',
    role: ['2D & 2.5D animation', '2D ve 2.5D animasyon'],
    kind: ['Mobile RPG · 1M+ downloads', 'Mobil RPG · 1 milyonun üzerinde indirme'],
    date: ['Oct 2025 – Jun 2026', 'Eki 2025 – Haz 2026'],
    description: [
      'I animated characters in Spine and integrated them into Unity. I also wrote C# tools so the team could fine-tune how movement feels in play.',
      'Karakter animasyonlarını Spine’da hazırlayıp Unity’ye aktardım. Ekibin hareketleri oyun içinde ayarlayabilmesi için C# araçları yazdım.'
    ],
    tools: ['Spine', 'Unity', 'C#'],
    links: [
      { label: ['Google Play', 'Google Play'], url: 'https://play.google.com/store/apps/details?id=com.pockethaven.roguelegend' },
      { label: ['App Store', 'App Store'], url: 'https://apps.apple.com/tr/app/rogue-legend-roguelike-rpg/id6754965520' }
    ],
    category: '2d'
  },
  {
    id: 'volt',
    title: 'V.O.L.T',
    role: ['Technical animation', 'Teknik animasyon'],
    kind: ['PC hero shooter', 'Kahraman tabanlı FPS · PC'],
    date: ['Jun 2024 – Feb 2026', 'Haz 2024 – Şub 2026'],
    description: [
      'I rigged characters and weapons, set up Animation Blueprints and Blend Spaces in Unreal Engine 5, and wrote Python and MEL tools to automate work across multiple rigs.',
      'Karakter ve silah riglerini hazırladım. Unreal Engine 5’te Animation Blueprint ve Blend Space sistemlerini kurdum. Python ve MEL ile birden fazla rigde aynı işlemleri otomatikleştirdim.'
    ],
    tools: ['UE5', 'Python', 'MEL'],
    links: [{ label: ['Steam', 'Steam'], url: 'https://store.steampowered.com/app/3413390/VOLT/' }],
    category: '3d'
  },
  {
    id: 'rise-online',
    title: 'Rise Online World',
    role: ['Rigging & animation', 'Rigleme ve animasyon'],
    kind: ['PC MMORPG', 'MMORPG · PC'],
    date: ['Sep 2023 – Feb 2026', 'Eyl 2023 – Şub 2026'],
    description: [
      'I built rigs for humanoids, quadrupeds and other creatures. I animated gameplay and cinematics and automated animation retargeting between skeletons.',
      'İnsansı karakterler, dört ayaklılar ve diğer yaratıklar için rigler kurdum. Oynanış ve sinematikler için animasyonlar hazırladım, animasyonların iskeletler arasında aktarımını otomatikleştirdim.'
    ],
    tools: ['Maya', 'Unreal Engine', 'Retargeting'],
    links: [{ label: ['Game website', 'Oyun sitesi'], url: 'https://riseonlineworld.com/' }],
    category: '3d'
  },
  {
    id: 'reflection',
    title: 'Reflection: The Greed',
    role: ['Technical animation', 'Teknik animasyon'],
    kind: ['PC horror game', 'Korku oyunu · PC'],
    date: ['Dec 2021 – Apr 2023', 'Ara 2021 – Nis 2023'],
    description: [
      'I rigged humanoids and creatures in Maya and animated them for gameplay and cinematics. I also automated retargeting and edited the trailer.',
      'Maya’da insansı karakterleri ve yaratıkları rigledim, oyun içi ve sinematik animasyonlarını hazırladım. Animasyon aktarımını otomatikleştirdim ve fragmanın kurgusunu yaptım.'
    ],
    tools: ['Maya', 'Cinematics', 'Editing'],
    links: [{ label: ['Steam', 'Steam'], url: 'https://store.steampowered.com/app/2067260/Reflection_The_Greed/' }],
    category: '3d'
  },
  {
    id: 'slime-spy',
    title: 'Slime Spy: Ninja Assassin',
    role: ['Gameplay animation', 'Oyun içi animasyon'],
    kind: ['Casual mobile game · 100K+ downloads', 'Mobil oyun · 100 binin üzerinde indirme'],
    date: ['Dec 2021 – May 2022', 'Ara 2021 – May 2022'],
    description: [
      'I animated the intro and gameplay, rigged characters and props, and set up sockets for attachments.',
      'Açılış ve oynanış animasyonlarını hazırladım. Karakterleri ve aksesuarları rigledim, aksesuarlar için bağlantı noktaları oluşturdum.'
    ],
    tools: ['Rigging', 'Gameplay animation'],
    links: [{ label: ['Watch trailer', 'Fragmanı izle'], url: 'https://www.youtube.com/watch?v=9QSz9F0Pop0' }],
    category: '2d'
  },
  {
    id: 'old-war',
    title: 'Old War',
    role: ['Rigging & animation', 'Rigleme ve animasyon'],
    kind: ['PC game', 'PC oyunu'],
    date: ['Jun 2023 – Sep 2023', 'Haz 2023 – Eyl 2023'],
    description: [
      'I created gameplay and cinematic animations, built humanoid and creature rigs, and automated retargeting. I also cut the game trailer.',
      'Oynanış ve sinematikler için animasyonlar hazırladım. İnsansı karakterler ve yaratıklar için rigler kurdum, animasyon aktarımını otomatikleştirdim. Oyunun fragmanını da kurguladım.'
    ],
    tools: ['Animation', 'Rigging', 'Trailer editing'],
    links: [{ label: ['Steam', 'Steam'], url: 'https://store.steampowered.com/app/4839400/Old_War_Demo/' }],
    category: '3d'
  }
]

const positions = [
  {
    studio: 'Paxie Games',
    role: ['Game Animator', 'Oyun Animatörü'],
    date: ['Jun 2026 – Present', 'Haz 2026 – Bugün'],
    description: [
      'I create and optimize animations in Spine and Unity. I work with programmers to fine-tune how each movement feels during play.',
      'Spine ve Unity’de animasyonlar hazırlıyor, oyun içinde akıcı çalışmaları için onları optimize ediyorum. Hareketlere yazılımcılarla birlikte ince ayar yapıyorum.'
    ],
    location: ['Istanbul, Turkey', 'İstanbul, Türkiye']
  },
  {
    studio: 'Rogue Legend',
    role: ['Freelance · 2D Animator', 'Serbest · 2D Animatör'],
    date: ['Oct 2025 – Jun 2026', 'Eki 2025 – Haz 2026'],
    description: [
      'I brought 2D and 2.5D Spine animations into Unity and wrote C# tools to give the team control over how the characters move.',
      'Spine’da hazırladığım 2D ve 2.5D animasyonları Unity’ye aktardım. Ekibin karakter hareketlerini ayarlayabilmesi için C# araçları yazdım.'
    ],
    location: ['Remote', 'Uzaktan']
  },
  {
    studio: 'Apex Legends',
    role: ['Freelance · Character Rigger', 'Serbest · Karakter Rig Uzmanı'],
    date: ['Oct 2025 – Mar 2026', 'Eki 2025 – Mar 2026'],
    description: [
      'I built IK/FK systems and character controls in Maya for the animation team.',
      'Animasyon ekibi için Maya’da IK/FK sistemleri ve karakter kontrolleri hazırladım.'
    ],
    location: ['Remote', 'Uzaktan']
  },
  {
    studio: 'Rokogame Studios',
    role: ['Technical Animator', 'Teknik Animatör'],
    date: ['Jun 2023 – Feb 2026', 'Haz 2023 – Şub 2026'],
    description: [
      'I worked on V.O.L.T and Rise Online World. I animated 3D characters, built rigs and wrote scripts for Maya and Unreal Engine.',
      'V.O.L.T ve Rise Online World için 3D karakter animasyonları hazırladım, rigler kurdum. Maya ve Unreal Engine için araçlar yazdım.'
    ],
    location: ['Istanbul, Turkey', 'İstanbul, Türkiye']
  },
  {
    studio: 'Warner Bros. Discovery Turkey',
    role: ['3D Generalist', '3D Sanatçısı'],
    date: ['Feb 2022 – Feb 2023', 'Şub 2022 – Şub 2023'],
    description: [
      'I designed environments and handled modeling, lighting, animation and visual effects in Blender for a documentary that was later cancelled.',
      'Daha sonra iptal edilen bir belgesel için Blender’da çevre tasarımı, modelleme, ışıklandırma, animasyon ve görsel efekt çalışmalarını yürüttüm.'
    ],
    location: ['Istanbul, Turkey', 'İstanbul, Türkiye']
  },
  {
    studio: 'Zonex Entertainment Studios',
    role: ['Technical Animator', 'Teknik Animatör'],
    date: ['Oct 2021 – May 2023', 'Eki 2021 – May 2023'],
    description: [
      'I modeled, rigged and animated characters for Reflection: The Greed. I also edited videos and worked on social media.',
      'Reflection: The Greed için 3D modelleme, rigleme ve animasyon yaptım. Video kurgusu ve sosyal medya çalışmalarında da görev aldım.'
    ],
    location: ['Istanbul, Turkey', 'İstanbul, Türkiye']
  },
  {
    studio: 'Demikro Technology',
    role: ['Intern Animator', 'Stajyer Animatör'],
    date: ['Sep 2021 – Mar 2022', 'Eyl 2021 – Mar 2022'],
    description: [
      'During my university internship, I worked on both 2D and 3D animation projects and learned how the studio organized production.',
      'Üniversite stajımda 2D ve 3D animasyon projelerinde çalıştım, stüdyonun üretim sürecini öğrendim.'
    ],
    location: ['Istanbul, Turkey', 'İstanbul, Türkiye']
  },
  {
    studio: 'Big Media & Technology',
    role: ['Intern Motion Designer', 'Stajyer Hareketli Grafik Tasarımcısı'],
    date: ['Jul 2017 – Aug 2019', 'Tem 2017 – Ağu 2019'],
    description: [
      'I edited videos and created static and motion graphics for LEVEL and CHIP magazines.',
      'LEVEL ve CHIP dergileri için video kurgusu, grafik tasarım ve hareketli grafik çalışmaları yaptım.'
    ],
    location: ['Istanbul, Turkey', 'İstanbul, Türkiye']
  }
]
