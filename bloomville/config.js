/* Bloomville — toàn bộ số liệu game. Mọi giá trị đánh dấu TODO là số tạm, chờ người thiết kế chốt. */
window.BLOOMVILLE_CONFIG = {
  // Khung thiết kế của mockup (px). Giao diện co giãn theo bề rộng điện thoại.
  designWidth: 1181,
  designHeight: 2560,

  // Sáu thẻ ở màn Trò chơi. status: 'play' = vào được, 'soon' = "Sắp ra mắt".
  games: [
    { id: 'bloomville',    name: 'Bloomville',    img: 'bloomville/assets/games/bloomville.webp',    layout: 'wide', status: 'play', target: 'screen-bloomville' },
    { id: 'sandwich_rush', name: 'Sandwich Rush', img: 'bloomville/assets/games/sandwich_rush.webp', layout: 'wide', status: 'soon' },
    { id: 'chyhab_dash',   name: 'ChYHab Dash',   img: 'bloomville/assets/games/chyhab_dash.webp',   layout: 'wide', status: 'soon' },
    { id: 'chybuddy',      name: 'ChyBuddy',      img: 'bloomville/assets/games/chybuddy.webp',      layout: 'wide', status: 'play', action: 'openChyBuddy' },
    { id: 'meteor_blast',  name: 'Meteor Blast',  img: 'bloomville/assets/games/meteor_blast.webp',  layout: 'half', status: 'play', action: 'openMeteorBlast' },
    { id: 'word_flip',     name: 'Word Flip',     img: 'bloomville/assets/games/word_flip.webp',     layout: 'half', status: 'play', action: 'openMatchGameModal' }
  ],

  garden: {
    plotsPerBed: 6,          // ô mỗi luống
    waterPerCell: 1,         // giọt nước / ô, phải đủ cả luống mới tưới (không phụ thuộc số ô đã gieo)
    beds: 10,                // TODO: mockup có 10 luống, chưa rõ mở sẵn hay mở dần -> mở sẵn
    maxWater: 130,           // TODO
    waterRegenSeconds: 60,   // TODO: chưa có tốc độ hồi nước
    essencePerHarvest: 1,    // TODO: chưa có tinh tuý mỗi lần thu
    fastWaitSeconds: 4       // chỉ dùng khi mở với ?bvfast=1 để test thời gian chờ
  },

  // TODO: toàn bộ số liệu khởi đầu lấy từ mockup để demo, cần thay bằng số thật.
  start: {
    water: 32, coins: 79600, hearts: 10600, gems: 688,
    outfitTickets: 32, premiumTickets: 12,
    seeds:   { rose: 12, tulip: 9, sunflower: 8, lily: 10, lavender: 6, daisy: 15, hydrangea: 7, sakura: 5, marigold: 9, orchid: 4 },
    flowers: { hibiscus: 560, sunflower: 320, lavender: 210, lily: 180, rose: 160, daisy: 80, tulip: 40, hydrangea: 10 },
    essence: { rose: 6, tulip: 5, sunflower: 7, lavender: 5, daisy: 3, hydrangea: 2 }
  },

  // Bảng level hoa (mockup 23). Nguồn: bảng; level 5 ghi chú nói 2 lần nhưng bảng ghi 3 -> theo bảng (TODO xác nhận).
  levels: [
    { level: 1,  harvests: 1, waitReduce: 0,   essence: 0 },
    { level: 2,  harvests: 2, waitReduce: 0,   essence: 5 },
    { level: 3,  harvests: 2, waitReduce: 0.1, essence: 10 },
    { level: 4,  harvests: 2, waitReduce: 0.2, essence: 15 },
    { level: 5,  harvests: 3, waitReduce: 0.2, essence: 25 },
    { level: 6,  harvests: 3, waitReduce: 0.3, essence: 40 },
    { level: 7,  harvests: 3, waitReduce: 0.4, essence: 60 },
    { level: 8,  harvests: 4, waitReduce: 0.4, essence: 85 },
    { level: 9,  harvests: 4, waitReduce: 0.5, essence: 120 },
    { level: 10, harvests: 4, waitReduce: 0.6, essence: 160 }
  ],

  // waitMinutes: TODO chưa có thời gian chờ từng hoa, đặt tạm 5 phút (ví dụ mockup 07).
  // seed: màu hạt trên luống. sprite: ảnh hoa. filter: TODO chưa có ảnh riêng, tạm đổi màu từ ảnh gần nhất.
  flowers: [
    { id: 'rose',      name: 'Rose',      waitMinutes: 5, seed: '#c8a35a', sprite: 'rose' },
    { id: 'tulip',     name: 'Tulip',     waitMinutes: 5, seed: '#e8a3b8', sprite: 'tulip' },
    { id: 'sunflower', name: 'Sunflower', waitMinutes: 5, seed: '#e9c53a', sprite: 'sunflower' },
    { id: 'lily',      name: 'Lily',      waitMinutes: 5, seed: '#f4efe0', sprite: 'lily' },
    { id: 'lavender',  name: 'Lavender',  waitMinutes: 5, seed: '#8a6bc8', sprite: 'lavender' },
    { id: 'daisy',     name: 'Daisy',     waitMinutes: 5, seed: '#fff6d8', sprite: 'daisy' },
    { id: 'hydrangea', name: 'Hydrangea', waitMinutes: 5, seed: '#5a8de0', sprite: 'hydrangea' },
    { id: 'sakura',    name: 'Sakura',    waitMinutes: 5, seed: '#f2a0c4', sprite: 'hibiscus' },                                   // TODO ảnh Sakura
    { id: 'marigold',  name: 'Marigold',  waitMinutes: 5, seed: '#f0a030', sprite: 'sunflower', filter: 'hue-rotate(-14deg) saturate(1.15)' }, // TODO ảnh Marigold
    { id: 'orchid',    name: 'Orchid',    waitMinutes: 5, seed: '#c070d8', sprite: 'hydrangea', filter: 'hue-rotate(70deg)' },     // TODO ảnh Orchid
    { id: 'hibiscus',  name: 'Hibiscus',  waitMinutes: 5, seed: '#e8607a', sprite: 'hibiscus', noSeed: true }                      // TODO: mockup không có hạt Hibiscus, chỉ có trong Home
  ],

  // ===== Giai đoạn 2 =====
  // Nhiệm vụ ngày (mockup 11). kind = loại bộ đếm trong BV.track(). go = nơi nút Go dẫn tới.
  // TODO: 4 nhiệm vụ phụ thuộc hệ thống chưa có đủ thiết kế (balloon, market, bán, bạn bè) — xem mục Giai đoạn 3 / balloon.
  dailyTasks: [
    { id: 't1', kind: 'balloon',  goal: 1,  icon: 't_balloon',  title: 'Deliver 1 hot air balloon order.',    reward: { water: 10, coins: 1500 }, go: 'balloon' },
    { id: 't2', kind: 'balloon',  goal: 2,  icon: 't_balloons', title: 'Deliver 2 hot air balloon orders.',   reward: { hearts: 20, coins: 2000 }, go: 'balloon' },
    { id: 't3', kind: 'water',    goal: 30, icon: 't_can',      title: 'Water 30 flowers.',                   reward: { water: 15, hearts: 10 }, go: 'garden' },
    { id: 't4', kind: 'buy',      goal: 5,  icon: 't_market',   title: 'Buy 5 flowers at the Market.',        reward: { coins: 2000, gems: 5 }, go: 'market' },
    { id: 't5', kind: 'upgrade',  goal: 1,  icon: 't_upgrade',  title: 'Upgrade 1 flower.',                   reward: { hearts: 15, water: 10 }, go: 'upgrade' },
    { id: 't6', kind: 'list',     goal: 3,  icon: 't_sign',     title: 'List 3 flowers for sale.',            reward: { coins: 2500, outfitTickets: 1 }, go: 'market' },
    { id: 't7', kind: 'harvest',  goal: 40, icon: 't_basket',   title: 'Harvest 40 flowers.',                 reward: { water: 20, coins: 2000 }, go: 'garden' },
    { id: 't8', kind: 'helpwater',goal: 3,  icon: 't_friends',  title: 'Help friends water flowers 3 times.', reward: { hearts: 20, gems: 5 }, go: 'friends' }
  ],
  dailyFinalReward: { gems: 50, outfitTickets: 5 },

  // Điểm danh 30 ngày (mockup 12). Mỗi ngày nhận 1 phần, đủ 30 ngày nhận quà tháng.
  // TODO: chưa rõ nếu bỏ lỡ ngày thì sao -> tạm tính theo số ngày đã điểm danh trong chu kỳ, không phạt.
  checkin: {
    cycle: [
      { water: 10 }, { coins: 1000 }, { gems: 5 }, { water: 15 }, { coins: 1500 }, { gems: 8 },
      { water: 20 }, { coins: 2000 }, { gems: 10 }, { water: 25 }, { coins: 2500 }, { gems: 12 },
      { water: 30 }, { coins: 3000 }, { gems: 15 }, { water: 35 }, { coins: 3500 }, { gems: 18 },
      { water: 40 }, { coins: 4000 }, { gems: 20 }, { water: 45 }, { coins: 4500 }, { gems: 22 },
      { water: 50 }, { coins: 5000 }, { gems: 25 }, { water: 55 }, { coins: 6000 }, { gems: 30 }
    ],
    monthly: { water: 150, coins: 20000, gems: 100 }
  },

  // Đơn khinh khí cầu. TODO: mockup không có màn này; đây là bản tối thiểu để nhiệm vụ 1-2 làm được.
  balloon: { flowerCount: 5, coinsPerFlower: 160 },

  // Sự kiện (mockup 13): tạm chỉ "Coming soon".
  events: [{ id: 'christmas', name: 'Christmas Event', img: 'bloomville/assets/ui/event_christmas.jpg', status: 'soon' }],

  // ===== Giai đoạn 3 (MOCK cục bộ, chưa có backend) =====
  // TODO: toàn bộ giá/giới hạn dưới đây là số tạm, chờ người thiết kế.
  market: {
    totalSlots: 15, freeSlots: 1,          // spec: mở sẵn 1 hàng/ô, mở thêm từng ô bằng kim cương
    unlockBase: 10, unlockStep: 5,         // TODO: giá ô thứ k = base + k*step (kim cương), càng nhiều càng đắt
    unitPrice: { rose: 30, tulip: 20, sunflower: 40, lily: 36, lavender: 38, daisy: 16, hydrangea: 24, sakura: 32, marigold: 28, orchid: 44, hibiscus: 50 },
    sellMin: 30, sellMax: 90,              // mock: người lạ mua hàng sau 30-90 giây
    maxFriends: 50, friendBeds: 3,
    giftReward: { water: 5 }, helpReward: { coins: 200 }
  },
  clan: {
    members: 30, dailyCap: 20,             // spec: tối đa 30 người; mỗi người nhận tối đa 20 nhiệm vụ/ngày
    startPoints: 3240, lastMonthRank: 3,   // TODO: hạng tháng trước đang cố định (mock)
    rivals: [
      { name: 'Moonlight', members: 30, points: 10420, icon: 'banner4' }, { name: 'Breeze', members: 30, points: 9780, icon: 'banner5' },
      { name: 'Angel', members: 20, points: 8560, icon: 'banner6' }, { name: 'Blossom', members: 30, points: 8210, icon: 'banner4' },
      { name: 'Clover', members: 28, points: 7980, icon: 'banner5' }, { name: 'TulipCare', members: 30, points: 7620, icon: 'banner6' },
      { name: 'FlowerLand', members: 29, points: 7310, icon: 'banner7' }, { name: 'DreamLeaf', members: 28, points: 7050, icon: 'banner8' },
      { name: 'Sunrise', members: 25, points: 6800, icon: 'banner4' }, { name: 'Petal', members: 27, points: 6520, icon: 'banner7' },
      { name: 'Meadow', members: 22, points: 6100, icon: 'banner8' }, { name: 'Daisy Club', members: 30, points: 5900, icon: 'banner5' }
    ],
    taskPool: [
      { pid: 'quiz5',  kind: 'quiz',    goal: 5,  pts: 30, title: 'Answer 5 Questions', desc: 'Answer 5 questions in the Quiz.', icon: 'quiz' },
      { pid: 'quiz10', kind: 'quiz',    goal: 10, pts: 70, title: 'Answer 10 Questions', desc: 'Answer 10 questions in the Quiz.', icon: 'quiz' },
      { pid: 'water20', kind: 'water',  goal: 20, pts: 40, title: 'Water 20 Flowers', desc: 'Water flowers 20 times.', icon: 'can' },
      { pid: 'harvest12', kind: 'harvest', goal: 12, pts: 50, title: 'Harvest 12 Flowers', desc: 'Harvest flowers 12 times.', icon: 'basket' },
      { pid: 'rose6',  kind: 'plant', flower: 'rose', goal: 6, pts: 45, title: 'Plant 6 Roses', desc: 'Plant 6 roses in the garden.', icon: 'rose' },
      { pid: 'tulip8', kind: 'plant', flower: 'tulip', goal: 8, pts: 60, title: 'Plant 8 Tulips', desc: 'Plant 8 tulips in the garden.', icon: 'tulips' },
      { pid: 'hydra6', kind: 'plant', flower: 'hydrangea', goal: 6, pts: 55, title: 'Plant 6 Hydrangeas', desc: 'Plant 6 hydrangeas in the garden.', icon: 'hydra' },
      { pid: 'orchid5', kind: 'plant', flower: 'orchid', goal: 5, pts: 65, title: 'Plant 5 Orchids', desc: 'Plant 5 orchids in the garden.', icon: 'orchid' }
    ],
    demoProgress: [{ pid: 'quiz5', progress: 3 }, { pid: 'quiz10', progress: 6 }, { pid: 'harvest12', progress: 4 }, { pid: 'rose6', progress: 2 }, { pid: 'tulip8', progress: 8 }],
    // Đổi quà bằng điểm clan, giới hạn reset theo tháng (mockup 18)
    rewards: [
      { id: 'coins',   name: 'Coins ×20,000', icon: 'coins',   cost: 200,  limit: 20, give: { coins: 20000 } },
      { id: 'gems',    name: 'Gems ×70',      icon: 'gems',    cost: 500,  limit: 20, give: { gems: 70 } },
      { id: 'water',   name: 'Energy ×100',   icon: 'water',   cost: 300,  limit: 20, give: { water: 100 } },
      { id: 'outfit',  name: 'Outfit Ticket ×5', icon: 'outfit', cost: 600, limit: 15, give: { outfitTickets: 5 } },
      { id: 'premium', name: 'Premium Outfit Ticket ×2', icon: 'premium', cost: 1200, limit: 5, give: { premiumTickets: 2 } },
      { id: 'flower',  name: 'Random Flower ×1', icon: 'flower', cost: 1000, limit: 3, give: { randomFlower: 1 } },
      { id: 'frame',   name: 'Avatar Frame ×1', icon: 'frame',  cost: 1500, limit: 1, give: { frames: 1 } }
    ],
    // Cây clan theo hạng tháng trước (mockup 20). Chọn được cây ở bậc của hạng mình và các bậc thấp hơn.
    trees: [
      { id: 'legendary', label: 'Legendary Tree', badge: 'Rank 1', minRank: 1, maxRank: 1, items: ['legendary'] },
      { id: 'exclusive', label: 'Exclusive Trees', badge: 'Top 5', minRank: 2, maxRank: 5, items: ['ex1', 'ex2'] },
      { id: 'standard',  label: 'Standard Trees',  badge: 'Top 6 – 20', minRank: 6, maxRank: 20, items: ['st1', 'st2', 'st3', 'st4'] },
      { id: 'rustic',    label: 'Rustic Trees',    badge: 'Top 21 – 100', minRank: 21, maxRank: 100, items: ['ru1', 'ru2'] },
      { id: 'basic',     label: 'Basic Trees',     badge: 'Top 101+', minRank: 101, maxRank: 99999, items: ['ba1', 'ba2'] }
    ]
  }
};
