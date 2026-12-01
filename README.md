# Note Block Song Builder

[![CI](https://github.com/thanhhfishyu/FishyuNoteblock/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhhfishyu/FishyuNoteblock/actions/workflows/ci.yml)

**Dùng ngay / Try it:** https://thanhhfishyu.github.io/FishyuNoteblock

<img width="1007" height="913" alt="Screenshot 2026-11-30 233903" src="https://github.com/user-attachments/assets/5fe2f42c-7abb-458a-9c85-cded99054d09" />
<img width="526" height="717" alt="Screenshot 2026-11-30 233919" src="https://github.com/user-attachments/assets/a401f07a-68f7-41ab-9513-0a8c33d289b5" />

[Tiếng Việt](#tiếng-việt) · [English](#english)

---

## Tiếng Việt

Biến file **MIDI** (`.mid`) hoặc **Open Note Block Studio** (`.nbs`) thành mạch note block + redstone cho **Minecraft Java Edition**, xuất ra:

- **`.litematic`** cho Litematica
- **`.schem`** cho WorldEdit

Mọi thứ chạy ngay trong trình duyệt, file nhạc không được tải lên đâu cả. Giao diện có tiếng Việt và tiếng Anh (nút VI / EN ở đầu trang).

### Phiên bản Minecraft

Chọn phiên bản trong menu trước khi tải file: Java **1.20 → 1.21.10** và các bản mới hơn (26.x…). File xuất ra ghi đúng DataVersion của phiên bản đã chọn.

### Tính năng

- Tự chọn nhạc cụ theo track MIDI, tự chọn quãng tám tốt nhất, nốt vượt quãng thì đổi nhạc cụ (giữ đúng cao độ) hoặc gập quãng tám
- Đọc file `.nbs` đã cân bằng sẵn trong Note Block Studio
- Chỉnh tốc độ bài, dịch tông, bật/tắt từng track
- Xem nhịp gốc của bài (tick/giây của NBS, hoặc BPM + lưới nốt của MIDI) và chỉnh ngay về **10 tick/giây** (mỗi tick của bài = đúng 1 tick redstone) hoặc **20 tick/giây**; app báo bao nhiêu nốt bị làm tròn và có thể căn nốt MIDI vào lưới
- 1–3 làn song song (tối đa 9 nốt kêu cùng lúc), có/không có note block tầng trên
- Xếp mạch: gập rắn gọn gần vuông, giới hạn dài × rộng, hoặc một hàng thẳng
- Vừa khu vực dài × rộng × cao: bài dài sẽ tự leo lên tầng trên bằng cột đuốc redstone
- Hợp âm có thể xếp các làn nằm cạnh nhau hoặc chồng lên nhau theo chiều cao
- Xem trước 3D (xoay, phóng to, di chuyển) và **mô phỏng trong game**: redstone sáng dần, note block kêu và hiện nốt nhạc
- Xem trước 2D theo từng lớp, nghe thử, bảng vật liệu
- **Mạch được kiểm tra bằng mô phỏng redstone trước khi xuất**: từng note block phải kêu đúng tick, đúng một lần

### Dùng

1. Mở trang web ở trên (hoặc tải `index.html` về mở bằng trình duyệt; để có xem 3D khi không có mạng thì để `three.min.js` cùng thư mục).
2. Kéo thả file `.mid` hoặc `.nbs` vào.
3. Chỉnh track, số làn, kiểu xếp mạch, chọn phiên bản Minecraft.
4. Tải `.litematic` hoặc `.schem`, dán vào thế giới, bấm nút đá ở đầu mạch để phát.

---

## English

Turn a **MIDI** (`.mid`) or **Open Note Block Studio** (`.nbs`) file into a working note block + redstone circuit for **Minecraft Java Edition**, exported as:

- **`.litematic`** for Litematica
- **`.schem`** for WorldEdit

Everything runs in your browser. Your music files are never uploaded. The interface is available in English and Vietnamese (EN / VI switch at the top).

### Minecraft versions

Pick your version in the menu before downloading: Java **1.20 → 1.21.10** and newer (26.x…). The file is written with that version's DataVersion.

### Features

- Picks instruments per MIDI track and the best octave; out-of-range notes switch to another instrument at the same pitch, or fold by an octave
- Reads `.nbs` songs already arranged in Note Block Studio
- Tempo, transpose, per-track on/off
- See the song's original speed (NBS ticks per second, or MIDI BPM + note grid) and set it to **10 ticks/s** (one song tick = exactly one redstone tick) or **20 ticks/s**; the app reports how many notes get rounded and can snap MIDI notes to the grid
- 1–3 parallel lanes (up to 9 simultaneous notes), optional upper note block row
- Layouts: compact near-square snake, fixed length × width, or one straight line
- Fit inside a length × width × height box: long songs climb to new floors with redstone torch towers
- Chord lanes side by side or stacked vertically
- 3D preview (orbit, zoom, pan) with **in-game simulation**: redstone lights up, note blocks play and show particles
- 2D layer-by-layer view, audio preview, bill of materials
- **Every circuit is checked by a redstone simulation before export**: each note block must fire on the right tick, exactly once

### How to use

1. Open the page above (or download `index.html` and open it; keep `three.min.js` next to it for the 3D view offline).
2. Drop in a `.mid` or `.nbs` file.
3. Adjust tracks, lanes, layout and Minecraft version.
4. Download `.litematic` or `.schem`, paste it in your world, and press the stone button at the start of the circuit.

---

## Phát triển / Development

| File | Nội dung / Contents |
| --- | --- |
| `core.js` | Đọc MIDI/NBS, cân bằng nốt, xếp mạch, mô phỏng redstone, xuất NBT (không phụ thuộc DOM) · parsing, balancing, layout, redstone simulation, NBT export (no DOM) |
| `v3d.js` | Xem 3D + mô phỏng · 3D preview + simulation |
| `index.src.html` | Giao diện · UI |
| `index.html` | File gộp, **đừng sửa tay** · built single file, **don't edit by hand** |
| `three.min.js` | three.js r128 (MIT), bản dự phòng khi không tải được CDN · fallback when the CDN is unreachable |

```bash
python3 build.py   # gộp thành index.html / build index.html
npm test           # chạy test / run tests (Node 18+, không cần cài gì / no install needed)
```

Test tạo file MIDI/NBS mẫu, chạy hết các tổ hợp làn / tầng trên / chồng làn / kiểu xếp, kiểm tra mạch bằng mô phỏng redstone, rồi đọc lại file `.litematic` và `.schem` để so từng khối. CI trên GitHub chạy test và kiểm tra `index.html` đã được build từ mã mới nhất.

Tests generate sample MIDI/NBS files, run every lane / top row / stacking / layout combination through the redstone simulator, then read the exported `.litematic` and `.schem` back and compare every block. GitHub CI runs the tests and checks that `index.html` is rebuilt from the latest sources.

## License

MIT
