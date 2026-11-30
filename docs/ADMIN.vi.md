# Hướng dẫn admin — tg-zalo

Tài liệu ngắn cho người vận hành bot hàng ngày (không cần biết code).

Liên hệ hỗ trợ: Telegram [@mrwin68](https://t.me/mrwin68)

---

## Bot làm gì?

| Việc | Cách làm |
|------|----------|
| Khách nhắn Zalo | Hiện trong **topic** tương ứng trên group forum Telegram |
| Admin trả lời trong topic | Tin (và ảnh) gửi sang đúng người/group Zalo |
| Đăng bài lên **channel** | Tự gửi tới mọi khách/group đã **approved** (không mute/block) |

Mỗi khách Zalo (hoặc mỗi **group** Zalo) = **một topic** trên forum.

---

## Bạn cần nhớ 3 chỗ

1. **Chat riêng với bot** — gõ lệnh quản lý (`/help`, `/users`, `/useradd`…)
2. **Group forum** — đọc/trả lời từng topic khách
3. **Channel** — chỗ đăng tin broadcast

Chỉ tài khoản nằm trong `TELEGRAM_ADMIN_IDS` mới dùng được lệnh và reply sang Zalo.

---

## Việc thường làm

### 1) Thêm người / group Zalo vào hệ thống

**Cách 0 — Inbox chung (khuyên dùng để phát hiện)**  
1. `/inbox on` — tạo **hai** topic: **📥 Zalo Inbox · User** + **📥 Zalo Inbox · Group**  
   (hoặc `/inbox group on` nếu chỉ cần group)  
2. Tin 1-1 chưa map → Inbox · User; tin group chưa map → Inbox · Group (kèm `id=` + gợi ý `/useradd`)  
3. Thấy tiềm năng → `/useradd <id>` hoặc `/useradd <id> group`  
   → tạo topic riêng (**mặc định readonly**: chỉ Zalo→TG)  
4. Muốn reply ngược từ TG: `/twoway` trong topic hoặc `/useradd <id> twoway`  
5. Tắt: `/inbox off` (cả hai) hoặc `/inbox group off`

**Cách A — khách tự đăng ký (chỉ chat 1-1)**  
Khách nhắn Zalo: `đăng ký` hoặc `/register`  
→ Topic mới hiện `pending` (cũng **readonly** mặc định)  
→ Vào topic gõ `/approve` hoặc `/reject`

**Cách B — admin thêm tay (khuyên dùng cho group)**

1. Lấy id:
   - Topic **Inbox** (sau `/inbox on`)  
   - `/zalochats` — ai vừa chat gần đây  
   - `/zalochats group` — chỉ group  
   - `/zalofriends` — danh sách bạn bè  
2. Thêm:
   ```
   /useradd 123456789
   /useradd 987654321 group
   /useradd 123456789 twoway
   ```
   Không cần gõ tên — bot tự lấy từ Zalo nếu được. Topic mới = **readonly** trừ khi ghi `twoway`.

### 2) Trả lời khách

Vào đúng topic → gõ chữ hoặc gửi ảnh (có thể gửi nhiều ảnh).

- Chỉ **admin** reply mới sang Zalo  
- Khách phải **approved** và không bị **block**

### 3) Đăng tin hàng loạt (broadcast)

Đăng **text** hoặc **ảnh** lên channel đã cấu hình.  
Bot gửi lần lượt cho danh sách approved (không mute) → **mirror bản sao vào từng topic** → báo cáo admin (`ok` / `fail`).

Muốn thu hồi trên Zalo: vào topic → reply tin mirror → `/del`.

Gửi lại phần lỗi: `/retrybroadcast <jobId>` (id nằm trong tin báo cáo).

### 4) Tạm dừng / chặn

| Lệnh | Ý nghĩa |
|------|---------|
| `/mute` | Không nhận broadcast (vẫn chat topic ↔ Zalo được) |
| `/unmute` | Bật lại broadcast |
| `/block` | Chặn cứng — không gửi/nhận qua bridge |
| `/unblock` | Bỏ chặn |

Gõ trong topic khách, hoặc kèm id: `/mute 123456789`

---

## Các lệnh hay dùng

Gõ `/help` trên bot để xem bản rút gọn.

### Xem

| Lệnh | Mục đích |
|------|----------|
| `/users` | Ai đã có trong hệ thống |
| `/users pending` | Đang chờ duyệt |
| `/users allowed` | Đã approved |
| `/zalochats` | Chat gần đây trên nick Zalo |
| `/search tên` | Tìm nhanh |
| `/user` hoặc `/user <id>` | Chi tiết 1 khách |
| `/status` | Số liệu nhanh |
| `/config` | Kiểm tra cấu hình + quyền bot |

### Thêm / sửa / xoá

Nhiều id cùng lúc: **cách nhau bởi dấu phẩy** `,`.

| Lệnh | Ví dụ |
|------|--------|
| `/inbox on` | Bật cả Inbox · User + Inbox · Group |
| `/inbox group on` | Chỉ bật inbox group |
| `/inbox off` | Tắt cả hai |
| `/inbox group off` | Tắt inbox group |
| `/inbox recreate` | Tạo lại Inbox · User |
| `/inbox group recreate` | Tạo lại Inbox · Group |
| `/useradd <id>` | `/useradd 123` — topic mới **readonly** |
| `/useradd <id> group` | `/useradd 456 group` — tạo topic + nạp 50 tin gần nhất |
| `/useradd <id> twoway` | Bật reply Telegram→Zalo ngay khi thêm |
| `/history` (trong topic group) | Nạp lại 50 tin gần nhất (Cloud; nếu trống → ảnh/file/link từ Media Store) |
| `/useradd id1,id2,id3` | `/useradd 111,222,333` |
| `/useradd id1,id2 group` | Thêm nhiều group |
| `/useredit <id> name=Tên` | Đổi tên topic/hiển thị |
| `/useredit id1,id2 inbound_only=1` | Bật chỉ đọc hàng loạt |
| `/userdel <id>` | Xoá khỏi hệ thống |
| `/userdel id1,id2,id3` | Xoá hàng loạt |

### Duyệt

Trong topic: `/approve` · `/reject` · `/block` · `/unblock` · `/mute` · `/unmute` · `/readonly` · `/twoway`

### Chữ ký channel & đồng bộ xoá/sửa topic

| Lệnh | Ý nghĩa |
|------|---------|
| `/signature` | Xem chữ ký (chỉ khi **broadcast channel → Zalo**) |
| `/signature set <chữ>` | Bật + đặt chữ ký (`— chữ` dưới tin channel gửi Zalo) |
| `/signature on` / `off` | Bật / tắt (giữ text đã lưu) |
| `/del` (reply) | Xoá tin trên Telegram **và** thu hồi tin Zalo tương ứng (kể cả mirror broadcast) |

Topic (Zalo↔Telegram) **không** thêm chữ ký.

Đồng bộ tự động:

- **Thu hồi trên Zalo** → **không** xoá Telegram (giữ log trên topic); chỉ bỏ liên kết sync.
- **Sửa tin trên Telegram** (tin admin đã gửi sang Zalo) → thu hồi + gửi lại nội dung mới trên Zalo.
- Bot API **không** báo khi bạn xoá tin bằng nút Delete trên Telegram → dùng **reply `/del`** nếu muốn xoá TG **và** thu hồi Zalo.
- Zalo (zca-js) **không** có API sửa tin; sửa phía Zalo app không sync sang Telegram.

Env mặc định (tuỳ chọn): `FORWARD_SIGNATURE=...` — runtime `/signature` ghi đè.

### Sự cố

| Lệnh | Khi nào |
|------|---------|
| `/recreate` | Topic bị xoá trên Telegram — tạo lại |
| `/retrybroadcast 12` | Broadcast lỗi, gửi lại |
| `/config` | Bot không gửi được / nghi sai quyền |

---

## Trạng thái khách

| Status | Ý nghĩa |
|--------|---------|
| `pending` | Chờ admin duyệt |
| `approved` | Đang dùng bình thường + nhận broadcast |
| `rejected` | Từ chối đăng ký |
| `unsubscribed` | Khách tự hủy (`hủy đăng ký`) |

---

## Lưu ý nhanh

- **Group Zalo** gắn theo **id group**, không theo từng thành viên gửi tin. Topic hiện `Tên người gửi: nội dung`.
- Người lạ nhắn Zalo mà chưa đăng ký / chưa `/useradd` → **không** auto-reply Zalo; nếu `/inbox on` thì tin vào topic Inbox (không tạo topic riêng).
- Topic mới (`/useradd`, đăng ký) mặc định **readonly**. Đổi bằng `/twoway` / `/readonly`.
- `/mute` ≠ hủy đăng ký của khách.
- Ảnh channel/topic đều hỗ trợ; nếu broadcast ảnh lỗi timeout Telegram → kiểm tra mạng rồi `/retrybroadcast`.
- Forum: bot phải là **admin** (+ Manage Topics). Channel: bot phải là admin. Kiểm bằng `/config`.

---

## Checklist ngày đầu

1. [ ] Bạn nằm trong `TELEGRAM_ADMIN_IDS`
2. [ ] Bot admin đúng forum (có Topics) và channel
3. [ ] `/config` không báo đỏ forum/channel
4. [ ] `/inbox on` → tin 1-1 / group chưa map vào đúng Inbox · User / · Group
5. [ ] `/useradd` thử 1 người → topic **readonly**; `/twoway` rồi reply → Zalo nhận
6. [ ] Post thử channel → khách approved nhận được

---

## Cần hỗ trợ?

Telegram: [@mrwin68](https://t.me/mrwin68)
