# Note Block Song Builder

Dùng và trải nghiệm ngay tại: https://thanhhfishyu.github.io/FishyuNoteblock

<img width="1007" height="913" alt="Screenshot 2026-11-30 233903" src="https://github.com/user-attachments/assets/5fe2f42c-7abb-458a-9c85-cded99054d09" />
<img width="526" height="717" alt="Screenshot 2026-11-30 233919" src="https://github.com/user-attachments/assets/a401f07a-68f7-41ab-9513-0a8c33d289b5" />


Biến file **MIDI** (`.mid`) hoặc **Open Note Block Studio** (`.nbs`) thành mạch note block + redstone cho Minecraft Java, xuất ra:

- **`.litematic`** cho Litematica
- **`.schem`** cho WorldEdit

Mọi thứ chạy ngay trong trình duyệt, file nhạc không được tải lên đâu cả.

## Tính năng

- Tự chọn nhạc cụ theo track MIDI, tự chọn quãng tám tốt nhất, nốt vượt quãng thì đổi nhạc cụ (giữ đúng cao độ) hoặc gập quãng tám
- Đọc file `.nbs` đã cân bằng sẵn trong Note Block Studio
- Chỉnh tốc độ bài, dịch tông, bật/tắt từng track
- 1–3 làn song song (tối đa 9 nốt kêu cùng lúc), có/không có note block tầng trên
- Xếp mạch: gập rắn gọn gần vuông, giới hạn dài × rộng, hoặc một hàng thẳng
- Vừa khu vực dài × rộng × cao: bài dài sẽ tự leo lên tầng trên bằng cột đuốc redstone
- Hợp âm có thể xếp các làn nằm cạnh nhau hoặc chồng lên nhau theo chiều cao
- Xem trước 3D (xoay, phóng to, di chuyển) và **mô phỏng trong game**: redstone sáng dần, note block kêu và hiện nốt nhạc
- Xem trước 2D theo từng lớp, nghe thử, bảng vật liệu
- Mạch được kiểm tra bằng mô phỏng redstone trước khi xuất

## Dùng

Mở `index.html` trên trình duyệt (hoặc trang GitHub Pages của repo này).

## Phát triển

Mã chính nằm ở `core.js` (không phụ thuộc DOM), `v3d.js` (xem 3D + mô phỏng) và `index.src.html` (giao diện). Chạy `python3 build.py` để gộp thành `index.html` một file. `three.min.js` (three.js r128, MIT) là bản dự phòng khi không tải được từ CDN.
