# Kế Hoạch Triển Khai Chi Tiết WebApp (Discord-Style) & Kết Nối LandingPage

> **Mục tiêu:** Xây dựng hoàn chỉnh `WebApp/` theo phong cách **Discord Gaming Hub** (dựa trên 4 màn mockup đã chốt, tinh chỉnh lại để khớp 100% dữ liệu thật từ Backend và tận dụng `bannerUrl` của từng game), đảm bảo **chuyển trang tức thì không reload**, deploy lên **Vercel**, và gắn link chuyển sang từ **`LandingPage/`**.

---

## 1. Tinh chỉnh thiết kế từ Mockup AI cho khớp 100% Backend thật

| Điểm trên Mockup AI | Thực tế Backend hiện tại | Cách điều chỉnh cho hợp lý |
| --- | --- | --- |
| Nhãn `"Đã xác thực Rank"` (tích xanh) | Đã **bỏ duyệt ảnh Admin**; user upload ảnh chứng minh Rank (`proofImageUrl`) để người khác tự xem | Thay nhãn `"Đã xác thực"` bằng nút/huy hiệu **"Xem ảnh Rank"** (khi `proofImageUrl != null`) mở modal phóng to ảnh chụp hồ sơ game |
| `"96 uy tín"` (thang điểm 100) | `GET /users/:id/reputation` và `GET /leaderboard/reputation` tính theo `totalReviews` / `reputationScore` (số đồng đội cùng Group đã đánh giá) + `tagCounts` | Hiển thị **`{totalReviews} đánh giá`** + tag nổi bật (VD: *Đúng trình độ*, *Đúng giờ*) |
| Card Zone chỉ có icon game nhỏ | Mỗi `Game` đều có cả `iconUrl` và **`bannerUrl`** | Bổ sung `bannerUrl` vào query `game` của `ZonesService` & `GroupsService`, hiển thị banner game làm header mờ (gradient scrim) trên Zone Card, Quick Match card và Zone Detail Drawer |
| Màn hình Login/Register, Friends, Profile chưa có trong 4 ảnh | Đã có đủ API trong Backend | Dựng đồng bộ cùng phong cách Discord dark (`#090D1A` / `#1E1F22` / `#2B2D31` / `#2563FF`) |

---

## 2. Bản đồ API sử dụng (Đã đối chiếu trực tiếp với `Backend/src/`)

### A. Auth & User
- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `POST /auth/google` (nhận `{ idToken }` từ `@react-oauth/google` popup — không reload trang)
- `POST /auth/forgot-password`, `POST /auth/reset-password`
- `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/avatar`, `DELETE /users/me`
- `GET /users/:id` (public profile + `friendshipRelation`), `GET /users/presence?userIds=...`

### B. Games, Hồ sơ Game & Upload File
- `GET /games` (public, trả về `iconUrl`, `bannerUrl`, `platforms`, `availableRanks`, `availableRoles`)
- `GET /games/:id`
- `GET /user-game-profiles/me`, `GET /user-game-profiles/user/:userId`
- `POST /user-game-profiles`, `PATCH /user-game-profiles/:id`, `DELETE /user-game-profiles/:id`
- `POST /files/upload/avatar`, `POST /files/upload/rank-proof`
- `GET /tags`

### C. Zones, Join Requests & Zone Invites
- `GET /zones/search` (`q`, `gameId`, `targetRank`, `role`, `status`, `sortBy`, `page`, `limit`)
- `GET /zones/my`, `GET /zones/:id/public`, `GET /zones/:id` (owner)
- `POST /zones`, `PATCH /zones/:id`, `DELETE /zones/:id`
- `POST /zones/:id/join`, `DELETE /zones/:id/join`, `GET /users/me/join-requests`
- `GET /zones/:id/requests` (owner), `PATCH /zones/:id/requests/:requestId` (`{ action: 'APPROVED' | 'REJECTED' }`)
- `POST /zones/:zoneId/invite`, `GET /users/me/zone-invites`, `PATCH /zones/:zoneId/invites/:inviteId` (`{ status: 'ACCEPTED' | 'DECLINED' }`), `DELETE /zones/:zoneId/invites/:inviteId`

### D. Quick Match & Realtime Socket.IO (`/chat`)
- `POST /quick-match/join`, `DELETE /quick-match/leave`, `GET /quick-match/status`
- WebSocket namespace `/chat`:
  - Emit: `joinRoom`, `leaveRoom`, `sendMessage`, `typing`
  - Listen: `newMessage`, `userTyping`, `user:online`, `user:offline`, `notification:new`, `quickMatch:found`

### E. Groups, Chat, Đánh giá Uy tín, Bạn bè, Báo cáo & Thông báo
- `GET /groups`, `GET /groups/:id`, `GET /groups/:id/members`, `POST /groups/:id/leave`, `DELETE /groups/:id`, `DELETE /groups/:id/members/:userId`, `PATCH /groups/:id/members/:userId`
- `GET /groups/:groupId/messages`, `DELETE /messages/:id`
- `POST /groups/:groupId/reviews`, `GET /groups/:groupId/reviews/me`, `GET /users/:id/reputation`
- `GET /leaderboard/reputation`, `GET /leaderboard/users`, `POST /users/:id/like`, `DELETE /users/:id/like`
- `GET /friends`, `GET /friends/requests`, `POST /friends/request/:userId`, `PATCH /friends/request/:id`, `DELETE /friends/:userId`
- `GET /blocks`, `POST /blocks/:id`, `DELETE /blocks/:id`
- `POST /reports`
- `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id`

---

## 3. Lộ trình triển khai từng bước (Step-by-Step)

### Bước 6.0 — Bổ sung nhỏ ở Backend (trả `bannerUrl` & tối ưu dữ liệu cho Web)
- [ ] Cập nhật `ZonesService` (`search`, `findAllByUser`, `findOneByPublic`, `findAllByOwner`, `getSuggestedZones`) và `GroupsService` (`getUserGroups`, `getGroupDetail`) để select và transform **`game.bannerUrl`** bên cạnh `iconUrl`.
- [ ] Kiểm tra lại `npm run build` & `eslint` ở `Backend/` (sau đó deploy lại Backend lên VPS `47-131-72-190.sslip.io` khi sẵn sàng lên production).

### Bước 6.1 — Nền tảng Discord Shell, Socket Global & Auth hoàn chỉnh (`WebApp/`)
- [ ] Cài `@react-oauth/google` vào `WebApp/`, bọc `<GoogleOAuthProvider>` trong `main.tsx`/`App.tsx`.
- [ ] Thiết kế lại **App Shell kiểu Discord**:
  - **Sidebar trái (`256px`):** Logo `TeamZoneVN`, nhóm menu `KHÁM PHÁ` (`Sảnh Zone`, `Phòng của tôi`, `Bạn bè` kèm badge số lời mời chờ, `Bảng xếp hạng`, `Hồ sơ`), mục **`NHÓM ĐANG THAM GIA`** (fetch live `GET /groups` kèm `iconUrl` game, tên Zone, số thành viên, bấm phát mở thẳng phòng Chat), và thanh User ở đáy (Avatar, chấm xanh online, nút Cài đặt/Hồ sơ, Đăng xuất).
  - **Topbar (`64px`):** Tiêu đề route hiện tại + thanh tìm kiếm nhanh Zone + nút `⚡ Quick Match` + nút `+ Tạo Zone` + Chuông thông báo realtime (`NotificationPopover` lắng nghe `notification:new`, hỗ trợ đánh dấu đã đọc, xóa thông báo `DELETE /notifications/:id`, và **bấm vào thông báo tự điều hướng tới đúng Zone / Phòng Chat / Tab Bạn bè**).
  - **Socket Context / Provider:** Kết nối 1 socket `/chat` duy nhất khi đã đăng nhập, giữ sống xuyên suốt khi chuyển tab (không reconnect thừa), đồng bộ realtime `notification:new`, `quickMatch:found`, `user:online` / `user:offline`.
- [ ] Hoàn thiện các trang Auth:
  - `/login`: Email/Mật khẩu + nút Google Login (`@react-oauth/google` $\rightarrow$ `POST /auth/google`) + nút **Demo HR 1-click**.
  - `/register`, `/forgot-password`, `/reset-password` (dùng token query param giống link email Backend gửi).
- [ ] Thành phần dùng chung (Shared Modals/Drawers):
  - **`PublicProfileModal`**: Xem hồ sơ công khai bất kỳ user nào từ Card Zone, Chat, Bạn bè hoặc Leaderboard — gồm thông tin cá nhân, thống kê `reputation` (5 tags), danh sách `UserGameProfile` (có `bannerUrl`/`iconUrl`, `ingameName`, `rank`, `roles`, nút xem phóng to `proofImageUrl`), nút Kết bạn / Thích / Chặn / Báo cáo.
  - **`ImageLightboxModal`**: Xem phóng to ảnh chứng minh Rank (`proofImageUrl`).

### Bước 6.2 — Sảnh Zone, Bộ lọc, Tạo Zone, Drawer Chi tiết Zone & Quick Match
- [ ] **Inline Quick Match Bar (trên đầu Sảnh Zone) + Quick Match Modal:**
  - Chọn Game (kèm icon/banner), Quy mô đội (`2`, `3`, `5`), Rank & Role theo `availableRanks`/`availableRoles` của Game.
  - Bấm **"Tìm đội ngay"** $\rightarrow$ `POST /quick-match/join`. Khi đang tìm: hiện thanh trạng thái đếm giây + số người trong hàng đợi + nút Hủy (`DELETE /quick-match/leave`). Nhận `quickMatch:found` $\rightarrow$ tự chuyển sang `/groups/:groupId`.
- [ ] **Sảnh Zone (`/`):**
  - Bộ lọc nền tảng (**`Tất cả` / `PC` / `Console` / `Mobile`**) + dải chọn tựa game (pills có `iconUrl`) + thanh filter `targetRank`, `role`, `status` (`OPEN`/`FULL`), `sortBy` (`GET /zones/search`).
  - Khi chọn 1 tựa game cụ thể, hiển thị **Game Hero Banner** (dùng `bannerUrl`, `iconUrl`, tên game và số phòng đang mở — thay thế mượt mà cho `DiscoverScreen` + `TeamZoneVNsScreen` trên Mobile).
  - **Zone Cards (3 cột desktop):** Header hiển thị **`bannerUrl` của game** + lớp phủ gradient tối, `iconUrl`, tên game, badge `Đang mở`/`Đủ người`; thân card hiện tiêu đề, mô tả, `targetRank`, `neededRoles`, tags, thanh tiến độ `current/max`; chân card hiện chủ phòng (kèm nút xem nhanh `proofImageUrl` nếu có) + nút hành động thông minh (**Mở Chat nhóm** / **Quản lý phòng** / **Đã gửi YC** / **Xin vào phòng**).
- [ ] **Phòng của tôi (`/my-zones` hoặc tab trong Sảnh Zone — tương đương `MyZonesScreen`):**
  - Tab **Phòng tôi tạo (`GET /zones/my`)**: hiện số yêu cầu `PENDING` cần duyệt, mở nhanh `ZoneDetailDrawer`, Sửa, Mời bạn bè, hoặc Xóa phòng.
  - Tab **Yêu cầu đã gửi (`GET /users/me/join-requests`)**: theo dõi trạng thái `PENDING` / `APPROVED` / `REJECTED` và hủy yêu cầu (`DELETE /zones/:id/join`).
- [ ] **Right Slide-over Drawer Chi tiết Zone (`ZoneDetailDrawer`) & `InviteFriendsModal`:**
  - Header dùng `bannerUrl` của game, thông tin đầy đủ, nút copy nhanh Discord / In-game (`ZoneContactMethod` + `contactInfo`).
  - Danh sách thành viên hiện tại (bấm vào mở `PublicProfileModal`).
  - Nếu là Chủ phòng: danh sách `PENDING` (`GET /zones/:id/requests`) với nút xem hồ sơ/ảnh Rank từng người + Duyệt/Từ chối; nút **Mời bạn bè** mở **`InviteFriendsModal`** (`GET /friends`, tìm bạn, gửi `POST /zones/:zoneId/invite`, hủy `DELETE /zones/:zoneId/invites/:inviteId`); nút Sửa/Xóa Zone.
  - Nếu là Khách: Nút Xin vào / Hủy yêu cầu / Báo cáo Zone (`POST /reports`).
- [ ] **Modal Tạo / Sửa Zone (`CreateZoneModal`):**
  - Chọn Game (hiện preview banner), Tiêu đề, Mô tả, `targetRank`, `neededRoles`, `requiredPlayers`, Tags (tối đa 3), `autoApprove` toggle, kênh liên lạc Discord/In-game (`contacts` + `contactInfo`).

### Bước 6.3 — Phòng Chat Nhóm 3 Cột Kiểu Discord (`/groups/:groupId`)
- [ ] **Cột danh sách nhóm** (trên Sidebar trái + view thu gọn trên mobile) & **Khu vực Chat giữa**:
  - Header phòng chat (tên phòng, tên game + rank, nút **Copy Discord/ID**, nút **Chi tiết Zone** mở `ZoneDetailDrawer`, nút **Rời nhóm** / **Giải tán nhóm**).
  - Lịch sử tin nhắn (`GET /groups/:groupId/messages`), auto-scroll, hiển thị `userTyping`, gửi tin (`sendMessage`), xóa tin nhắn của mình (`DELETE /messages/:id`).
- [ ] **Cột thành viên bên phải (`260px`):**
  - Phân nhóm: `TRƯỞNG NHÓM` (`LEADER`), `TRỰC TUYẾN`, `NGOẠI TUYẾN` (dùng `GET /users/presence` + Socket `user:online`/`user:offline`).
  - Click thành viên $\rightarrow$ mở Menu hành động: Xem hồ sơ & ảnh Rank (`PublicProfileModal`), **Đánh giá uy tín** (`POST /groups/:groupId/reviews` chọn 1–5 tag, đồng bộ với `GET /groups/:groupId/reviews/me`), Kết bạn, Thích, Chuyển quyền / Kick (nếu là Leader), Báo cáo / Chặn.

### Bước 6.4 — Bảng xếp hạng, Bạn bè & Hồ sơ Cá nhân
- [ ] **Bảng xếp hạng (`/leaderboard`):**
  - Tab **Uy tín (Group)** (`GET /leaderboard/reputation`) & **Lượt tim** (`GET /leaderboard/users`), lọc theo Game & Thời gian (`week`, `month`, `all`).
  - Top 3 Podium (`#2`, `#1`, `#3`) + bảng xếp hạng chi tiết bên dưới; click vào người chơi mở `PublicProfileModal`.
- [ ] **Bạn bè (`/friends`):**
  - 4 tab: `Bạn bè` (kèm trạng thái online), `Lời mời kết bạn` (Chấp nhận / Từ chối), `Lời mời vào Zone` (Chấp nhận / Từ chối), `Đã chặn` (Bỏ chặn).
- [ ] **Hồ sơ cá nhân (`/profile`):**
  - Chỉnh sửa Bio / PlayStyle / Timezone / Contact mặc định (`PATCH /users/me`), upload Avatar (`POST /files/upload/avatar` $\rightarrow$ `PATCH /users/me/avatar`), và nút **Xóa tài khoản vĩnh viễn** (`DELETE /users/me` có hộp thoại xác nhận).
  - Thống kê uy tín bản thân (`GET /users/:id/reputation`).
  - **Quản lý Hồ sơ Game:** Grid các card game có **`bannerUrl` làm nền header**, hiển thị `ingameName`, `rank`, `roles`, ảnh chứng minh Rank `proofImageUrl`, nút Thêm / Sửa / Xóa và kéo-thả/chọn ảnh upload lên `POST /files/upload/rank-proof`.

### Bước 6.5 — Cập nhật `LandingPage/` & Deploy Vercel
- [ ] Cập nhật `LandingPage/` (dùng `VITE_WEB_APP_URL`):
  - Navbar, Hero, CTA và thẻ Demo User trong [RecruiterAccess.tsx](file:///d:/TeamZoneVN/LandingPage/src/components/RecruiterAccess.tsx) thêm nút **"Mở Web App"** dẫn thẳng sang `WebApp` (vẫn giữ nút tải APK song song).
  - (Tùy chọn) Chép `Frontend/android/app/build/outputs/apk/release/app-release.apk` sang `LandingPage/public/teamzonevn.apk` để link tải APK trên Landing Page luôn là bản mới nhất.
- [ ] Kiểm tra `npm run lint` & `npm run build` cho `Backend/`, `WebApp/`, `LandingPage/`.
- [ ] Checklist deploy:
  1. Deploy `Backend/` mới lên VPS (`47-131-72-190.sslip.io`).
  2. Deploy `WebApp/` lên Vercel (cấu hình `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_GOOGLE_CLIENT_ID`).
  3. Cập nhật `CORS_ORIGIN` trên Backend VPS thêm domain Vercel của `WebApp` + thêm domain Vercel vào *Authorized JavaScript origins* trên Google Cloud Console.
  4. Deploy `LandingPage/` lên Vercel với `VITE_WEB_APP_URL=<domain-webapp-vercel>`.
