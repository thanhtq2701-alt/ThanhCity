// =====================================================================
//  GIỚI THIỆU VÀ LIÊN HỆ (bảng mở bằng nút "Giới thiệu")
//  Sửa ở đây để đổi lời giới thiệu hoặc thêm, bớt, đổi cách liên hệ.
//  Mục "Sản phẩm đang chạy" tự lấy từ trường products trong lots.js, không sửa ở đây.
//  name: tên hiển thị; sub: dòng phụ dưới tên; intro: đoạn giới thiệu (màn chờ trên điện thoại chỉ hiện câu đầu, nên câu đầu phải nói ai làm và AI viết mã); note: dòng cuối bảng
//  links: các cách liên hệ, hiện đúng theo thứ tự trong danh sách
//    { name: 'GitHub', icon: 'code-xml', url: 'https://...' }  -> url chỉ nhận http:// hoặc https://
//    { name: 'Email', icon: 'mail', email: ['ten', 'ten-mien.com'] }  -> địa chỉ tách hai mảnh quanh dấu @,
//      lúc trang chạy mới ghép lại, để máy quét thư rác khó nhặt được địa chỉ từ file
//  icon: tên biểu tượng (bộ Lucide); Lucide không có logo GitHub, Facebook, Instagram nên dùng biểu tượng chung
//  en: bản tiếng Anh (mở bằng ?lang=en); links: tên các cách liên hệ được hiện trong bản tiếng Anh
// =====================================================================
import { EN } from './en.js';

export const ABOUT = {
  name: 'Thanh City',
  sub: 'Học sinh lớp 12 chuyên Toán · THPT chuyên Hà Nội – Amsterdam',
  intro: 'Mình lên ý tưởng và chỉ đạo các sản phẩm web này; công cụ AI viết phần lớn mã. The Oval bắt đầu từ một nhóm hackathon 5 người. Mỗi công trình là chỗ dành cho các sản phẩm của mình: chỗ nào đã có thì bấm vào là dùng được ngay, chỗ nào ghi "Chưa xây" thì đang chờ sản phẩm tiếp theo.',
  links: [
    { name: 'Email',     icon: 'mail',     email: ['thanhtq2701', 'gmail.com'] },
    { name: 'GitHub',    icon: 'code-xml', url: 'https://github.com/thanhtq2701-alt' },
    { name: 'Facebook',  icon: 'globe',    url: 'https://www.facebook.com/tran.quoc.thanh.154157' },
    { name: 'Instagram', icon: 'camera',   url: 'https://www.instagram.com/pussinboots009/' },
  ],
  note: 'Trang không dùng cookie hay công cụ theo dõi.',
  en: {
    name: 'Thanh Tran',
    sub: 'Grade 12, specialized math class · Hanoi – Amsterdam High School for the Gifted',
    intro: 'I come up with these web projects and direct the work; AI tools wrote most of the code. The Oval began with a hackathon team of five. The signs on the map lead to the projects.',
    links: ['Email', 'GitHub'],
    note: 'This page uses no cookies and no tracking tools.',
  },
};
if (EN) Object.assign(ABOUT, ABOUT.en, { links: ABOUT.links.filter((k) => ABOUT.en.links.includes(k.name)) });
