# Lụa Họa Tranh — ebook frontend

## Mở ngay
Giải nén toàn bộ thư mục, mở `index.html` bằng Chrome/Safari, hoặc mở thư mục `lua-hoa-tranh` trong VS Code rồi chạy Live Server. Không cần npm, framework, backend, API, tài khoản hay kết nối mạng.

Có thể chạy bằng terminal trên macOS: `python3 -m http.server 8000` (trong thư mục này), rồi mở `http://localhost:8000`.

## Điều khiển
- Click mép trái / phải của sách, nút Trang trước / Trang sau, hoặc phím mũi tên.
- Desktop: bìa riêng, sau đó là các cặp trang 2–3, 4–5 ... 14–15. Hiệu ứng xoay tờ giấy 3D CSS cho các cặp trang; chuyển bìa và màn hình nhỏ sử dụng đổi trang trực tiếp.
- Mobile: đọc từng trang, hỗ trợ vuốt.
- Thanh trượt để đến trang. In / PDF để in 15 trang.

## Sửa và tích hợp
- `index.html`: toàn bộ nội dung 15 trang, mỗi trang là một `<article class="page ...">` trong `.print-book`. Trang bìa dùng ảnh nguyên trang PDF gốc; trang 2–15 dùng chữ HTML và ảnh gốc riêng biệt.
- `style.css`: thiết kế riêng theo `.p02` ... `.p15`, biến màu và kích thước ở `:root`; bố cục trang cơ sở 800 × 1131 px.
- `reader.js`: điều khiển hiển thị, scale, chuyển trang, điều khiển bàn phím.
- `assets/`: 23 ảnh nội dung trích nguyên từ PDF, cùng ảnh bìa được render từ trang gốc.

Không thay đổi từ ngữ, dấu câu, dữ liệu bảng hay phân trang nội dung. Chỉ chuẩn hóa khoảng trắng xuống dòng; thêm số trang để điều hướng, màu và đồ họa trang trí thuần CSS. Font dùng font hệ thống, không nhúng file font. Vì vậy kích thước/đường xuống dòng có thể khác đôi chút giữa trình duyệt và hệ điều hành. PDF kèm theo là bản tham chiếu bố cục đã kiểm tra bằng Chromium.
