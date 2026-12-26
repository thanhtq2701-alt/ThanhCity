// =====================================================================
//  CÔNG TRÌNH CỦA THANH'S CITY
//  Sửa ở đây để đổi tên, mô tả, vị trí hoặc gắn sản phẩm sau này.
//  products: bỏ trống hoặc []  -> "Chưa xây"
//  products: [{ name: 'Cờ Chill', url: 'https://cochill.vn/', about: '...' }, ...] -> mỗi sản phẩm một nút "Mở …" (một công trình chứa được nhiều sản phẩm)
//    about (tùy chọn, tối đa 60 ký tự): một câu nói sản phẩm là gì, hiện cạnh nút mở; công trình có sản phẩm mang biển ghi tên sản phẩm trên bản đồ
//    en: { url, about } (bắt buộc): link bản tiếng Anh và câu giới thiệu tiếng Anh (tối đa 60 ký tự), dùng khi mở trang bằng ?lang=en;
//      tên, nhóm của công trình có sản phẩm dịch trong en.js (bản tiếng Anh không hiện mô tả công trình)
//  at: [x, z] vị trí (x hướng đông, z hướng nam); coast: k = cách bờ biển k đơn vị (số dương là ra biển)
//  fp: [rộng theo x, sâu theo z]; sign: chữ trên biển tên gắn ở tòa nhà
//  icon: tên biểu tượng (bộ Lucide); shot: góc quay riêng khi bay tới { az, polar, dist } (tùy chọn)
//  Sau khi đổi vị trí, chạy: npm run check
// =====================================================================
import { EN, tr } from './en.js';

// danh sách sản phẩm của một công trình (chưa có thì rỗng); mọi chỗ hiện sản phẩm đều đọc qua hàm này
export const productsOf = (l) => l.products || [];

export const CATS = {
  hanhchinh:  { name: 'Hành chính',          color: '#3E6FD6' },
  yte:        { name: 'Y tế',                color: '#D8463F' },
  giaoduc:    { name: 'Giáo dục',            color: '#C77A12' },
  kinhte:     { name: 'Kinh tế',             color: '#14897A' },
  vanhoa:     { name: 'Văn hóa và giải trí', color: '#A54BC2' },
  thiennhien: { name: 'Thiên nhiên',         color: '#4A9334' },
  hatang:     { name: 'Hạ tầng',             color: '#5E6672' },
  langque:    { name: 'Làng quê',            color: '#7E8B1F' },
  biendao:    { name: 'Biển đảo',            color: '#2F9FD8' },
};

export const LOTS = [
  { id: 'quang-truong',  name: 'Quảng trường',         cat: 'vanhoa',     at: [0, 0],      fp: [14, 12], build: 'square', icon: 'coffee',     desc: 'Quảng trường lát đá ở trung tâm, có đài phun nước và quán cà phê ngoài trời.' , shot: { az: 0.42, polar: 0.98, dist: 44 }, products: [{ name: 'Cờ Chill', url: 'https://cochill.vn/', about: 'Chơi cờ tướng, học từ nước đi của mình',
    en: { url: 'https://cochill.vn/?lang=en', about: 'Learn Xiangqi (Chinese chess)' } }] },
  { id: 'toa-thi-chinh', name: 'Tòa thị chính',        cat: 'hanhchinh',  at: [0, -15],    fp: [14, 9],  build: 'townHall', icon: 'landmark',   desc: 'Tòa nhà hành chính với tháp đồng hồ, nhìn ra quảng trường.', sign: 'TÒA THỊ CHÍNH' },
  { id: 'tttm',          name: 'Trung tâm thương mại', cat: 'kinhte',     at: [30, -6],    fp: [18, 12], build: 'mall', icon: 'shopping-bag',       desc: 'Trung tâm mua sắm lớn với sảnh kính, nhiều tầng cửa hàng.', sign: 'TRUNG TÂM THƯƠNG MẠI' },
  { id: 'cho',           name: 'Chợ trung tâm',        cat: 'kinhte',     at: [2, 20],     fp: [12, 7],  build: 'market', icon: 'shopping-basket',     desc: 'Nhà chợ mái vòm kính, sạp hàng bày ra phía trước.', sign: 'CHỢ' },
  { id: 'khu-lam-viec',  name: 'Khu làm việc',         cat: 'kinhte',     at: [26, -22],   fp: [12, 10], build: 'offices', icon: 'briefcase',    desc: 'Các tòa văn phòng hiện đại, mái phủ cây xanh.', products: [{ name: 'Quote Sim', url: 'https://quote-sim.onrender.com/', about: 'Mô phỏng báo giá',
    en: { url: 'https://quote-sim.onrender.com/', about: 'Approve a bot\'s price quotes (slow first load)' } }] },
  { id: 'benh-vien',     name: 'Bệnh viện',            cat: 'yte',        at: [58, -6],    fp: [16, 14], build: 'hospital', icon: 'hospital',   desc: 'Bệnh viện lớn của thành phố, có bãi đáp trực thăng trên mái.', sign: 'BỆNH VIỆN' },
  { id: 'truong-hoc',    name: 'Trường học',           cat: 'giaoduc',    at: [54, -28],   fp: [12, 12], build: 'school', icon: 'school',     desc: 'Trường học xây gạch, sân bóng ở phía trước.', sign: 'TRƯỜNG HỌC', products: [{ name: 'Science Lab', url: 'https://science-phenomenons.onrender.com/', about: 'Mô phỏng Hóa, Lí, Sinh lớp 12',
    en: { url: 'https://science-phenomenons.onrender.com/?lang=en', about: '81 science simulations (6 in English)' } },
    { name: 'Combina', url: 'https://combina-m17o.onrender.com/', about: 'Học Toán tổ hợp tương tác, biến bài khó thành trò khám phá',
    en: { url: 'https://combina-m17o.onrender.com/?lang=en', about: 'Math exam problems turned into games' } }] },
  { id: 'dai-hoc',       name: 'Trường đại học',       cat: 'giaoduc',    at: [-36, -12],  fp: [16, 12], build: 'university', icon: 'graduation-cap', desc: 'Khuôn viên cổ quanh một bãi cỏ, có tháp mái vòm.', sign: 'ĐẠI HỌC' },
  { id: 'thu-vien',      name: 'Thư viện',             cat: 'giaoduc',    at: [-32, 18],   fp: [10, 8],  build: 'library', icon: 'library',    desc: 'Thư viện kiểu cổ điển với hàng cột phía trước.', sign: 'THƯ VIỆN' },
  { id: 'bao-tang',      name: 'Bảo tàng',             cat: 'vanhoa',     at: [-30, -36],  fp: [11, 9],  build: 'museum', icon: 'palette',     desc: 'Bảo tàng hiện đại, có khối kính và tượng ngoài sân.', sign: 'BẢO TÀNG' },
  { id: 'lau-dai',       name: 'Lâu đài trên đồi',     cat: 'vanhoa',     at: [-50, -38],  fp: [12, 12], build: 'castle', icon: 'castle',     desc: 'Lâu đài cổ trên đỉnh đồi, nhìn xuống toàn thành phố.' , shot: { az: 0.62, polar: 0.98, dist: 50 } },
  { id: 'khu-vui-choi',  name: 'Cầu tàu vui chơi',     cat: 'vanhoa',     at: [-30], coast: 6, fp: [12, 18], build: 'pier', icon: 'ferris-wheel', desc: 'Cầu tàu vươn ra biển với vòng quay và đu quay ngựa gỗ.' , shot: { az: 0.18, polar: 1.06, dist: 54 }, products: [{ name: 'Dual Face', url: 'https://dualface.onrender.com/', about: 'Flappy Bird bằng khuôn mặt bạn',
    en: { url: 'https://thanhtq2701-alt.github.io/dualface/?lang=en', about: 'Flappy Bird where the bird is your face' } }] },
  { id: 'san-the-thao',  name: 'Sân thể thao',         cat: 'vanhoa',     at: [36, 19],    fp: [14, 9],  build: 'sports', icon: 'trophy',     desc: 'Sân bóng có khán đài một bên và đèn chiếu sáng.' },
  { id: 'cong-vien',     name: 'Công viên và hồ',      cat: 'thiennhien', at: [-58, 16],   fp: [16, 12], build: 'park', icon: 'trees',       desc: 'Hồ nước, đường dạo, chòi nghỉ và nhiều cây xanh.' },
  { id: 'bai-bien',      name: 'Bãi biển',             cat: 'thiennhien', at: [-58], coast: 0.5, fp: [14, 6], build: 'beach', icon: 'umbrella', desc: 'Bãi cát với ô dù, nhà thay đồ sơn màu và chòi cứu hộ.' },
  { id: 'doi-nho',       name: 'Đồi nho',              cat: 'thiennhien', at: [66, -39],   fp: [14, 10], build: 'vineyard', icon: 'grape',   desc: 'Những hàng nho chạy theo sườn đồi, có một trang trại nhỏ.' , shot: { az: -0.35, polar: 0.96, dist: 48 } },
  { id: 'ben-cang',      name: 'Bến cảng và hải đăng', cat: 'hatang',     at: [28], coast: 4.5, fp: [18, 14], build: 'harbor', icon: 'anchor', desc: 'Cảng nhỏ có đê chắn sóng, thuyền buồm và ngọn hải đăng.' , shot: { az: 0.32, polar: 1.04, dist: 56 } },
  { id: 'ga-tau',        name: 'Nhà ga',               cat: 'hatang',     at: [30, -38],   fp: [16, 8],  build: 'station', icon: 'train-front',    desc: 'Nhà ga có đồng hồ lớn, đường ray chạy dọc phía bắc.', sign: 'NHÀ GA' },
  // ---- ngoại ô: làng quê phía bắc
  { id: 'dong-lua',      name: 'Cánh đồng lúa',        cat: 'langque',    at: [38, -82],   fp: [16, 12], build: 'riceField', icon: 'wheat',
    desc: 'Đồng lúa xanh xen vạt lúa chín vàng, có chòi canh, người đội nón lá đang làm đồng và trâu gặm cỏ.', shot: { az: 0.55, polar: 1.02, dist: 46 } },
  { id: 'lang-que',      name: 'Làng quê',             cat: 'langque',    at: [-74, -118], fp: [30, 22], build: 'village', icon: 'fence',
    desc: 'Xóm nhà mái ngói đỏ quanh ao làng dưới chân núi, có lũy tre bao quanh và cổng làng.', shot: { az: 0.38, polar: 0.98, dist: 62 } },
  { id: 'dinh-lang',     name: 'Đình làng',            cat: 'langque',    at: [-40, -124], fp: [20, 14], build: 'communalHouse', icon: 'drum',
    desc: 'Đình mái cong lợp ngói, sân gạch rộng, cây đa và giếng làng phía trước.', shot: { az: 0.3, polar: 1.0, dist: 50 } },
  { id: 'chua',          name: 'Chùa',                 cat: 'langque',    at: [60, -140],  fp: [18, 16], build: 'pagoda', icon: 'bell',
    desc: 'Chùa nhỏ dưới chân núi, có tháp bảy tầng, gác chuông và hồ sen.', shot: { az: 0.42, polar: 1.0, dist: 52 } },
  // ---- ngoại ô: phía đông và phía tây
  { id: 'nha-may',       name: 'Nhà máy',              cat: 'kinhte',     at: [146, -22],  fp: [28, 20], build: 'factory', icon: 'factory', sign: 'NHÀ MÁY',
    desc: 'Xưởng mái răng cưa, ống khói nhả hơi nước trắng, kho hàng và bãi container cạnh đường ray.', shot: { az: 0.5, polar: 1.0, dist: 66 } },
  { id: 'dien-gio',      name: 'Cánh đồng điện gió',   cat: 'hatang',     at: [190], coast: 9, fp: [56, 8], build: 'windFarm', icon: 'fan',
    desc: 'Hàng tua-bin gió trắng đứng ngoài khơi phía đông, cánh quay nhanh hay chậm theo sức gió.', shot: { az: 0.1, polar: 1.12, dist: 84 } },
  { id: 'cong-vien-giai-tri', name: 'Công viên giải trí', cat: 'vanhoa', at: [-138, -20], fp: [30, 24], build: 'themePark', icon: 'roller-coaster',
    desc: 'Tàu lượn siêu tốc, đu quay dây văng và tháp rơi tự do ở phía tây thành phố.', shot: { az: 0.45, polar: 1.0, dist: 66 }, products: [{ name: 'The Oval', url: 'https://fleet-council.onrender.com/', about: 'Làm chỉ huy một trạm vũ trụ',
    en: { url: 'https://thanhtq2701-alt.github.io/the-oval/?lang=en', about: 'Run a space station with hard choices' } }] },
  { id: 'dai-ngam-canh', name: 'Đài ngắm cảnh',        cat: 'vanhoa',     at: [-108, 18],  fp: [10, 10], build: 'lookout', icon: 'binoculars',
    desc: 'Tháp ngắm cảnh trên gò đất sát biển, nhìn ra quần đảo và toàn thành phố.', shot: { az: 0.2, polar: 1.06, dist: 52 } },
  // ---- biển đảo
  { id: 'vinh-da',       name: 'Vịnh đảo đá',          cat: 'biendao',    at: [84, 76],    fp: [46, 30], build: 'karstBay', icon: 'mountain',
    desc: 'Cụm đảo đá vôi phủ rừng, chân đảo bị sóng khoét, lạch nước xanh ngọc ở giữa; thuyền buồm nâu chạy vòng ngoài, khách chèo kayak dọc lạch.', shot: { az: 0.25, polar: 1.02, dist: 104 } },
  { id: 'lang-chai',     name: 'Làng chài',            cat: 'biendao',    at: [-112, 64],  fp: [30, 22], build: 'fishingVillage', icon: 'fish',
    desc: 'Nhà bè trên phao dưới chân dãy núi đá, mái tôn, cầu ván nối các nhà; lồng bè nuôi cá, thuyền thúng và thuyền gỗ chèo tay.', shot: { az: 0.3, polar: 1.04, dist: 60 } },
  { id: 'dao-nghi-duong', name: 'Đảo nghỉ dưỡng',      cat: 'biendao',    at: [-50, 80],   fp: [28, 22], build: 'resortIsland', icon: 'tree-palm',
    desc: 'Đảo có bãi cát trắng, hàng dừa, nhà gỗ trên mặt nước và cầu tàu.', shot: { az: 0.35, polar: 1.04, dist: 58 } },
];

// bản tiếng Anh: đổi tên, nhóm, link và câu giới thiệu sang tiếng Anh ngay tại đây, để mọi chỗ khác dùng như thường
if (EN) {
  for (const c of Object.values(CATS)) c.name = tr(c.name);
  for (const l of LOTS) { l.name = tr(l.name); for (const q of productsOf(l)) Object.assign(q, q.en); }
}
// các công trình bấm vào được: bản tiếng Việt là tất cả, bản tiếng Anh chỉ những công trình đã có sản phẩm (còn lại là cảnh nền)
export const PLACES = EN ? LOTS.filter((l) => productsOf(l).length) : LOTS;

// Thứ tự đi qua các công trình trong chế độ "Phát bản tin" (đi theo đường vòng, đỡ bay xa)
export const TOUR = ['quang-truong', 'toa-thi-chinh', 'khu-lam-viec', 'ga-tau', 'dong-lua', 'chua', 'lang-que', 'dinh-lang', 'bao-tang', 'lau-dai', 'dai-hoc',
  'cong-vien-giai-tri', 'dai-ngam-canh', 'thu-vien', 'cong-vien', 'bai-bien', 'lang-chai', 'dao-nghi-duong', 'khu-vui-choi', 'cho', 'ben-cang', 'vinh-da', 'dien-gio',
  'san-the-thao', 'tttm', 'benh-vien', 'truong-hoc', 'doi-nho', 'nha-may'].filter((id) => PLACES.some((l) => l.id === id));
