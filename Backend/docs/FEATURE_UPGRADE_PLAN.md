# Kế Hoạch Nâng Cấp Tính Năng Tạo Khác Biệt Cho TeamZoneVN

> **Mục tiêu:** Chuyển TeamZoneVN từ mô hình "bảng tin tìm người + chat" sang nền tảng ghép đội có giá trị thực tế hơn Facebook Group/Discord **mà không phụ thuộc API của hãng game**.
>
> **Các quyết định phạm vi đã chốt:**
> - **Có làm:** Khai báo & lọc Rank/Role + **Up ảnh profile game để xác thực Rank**.
> - **Có làm:** **Quick Match tự động** bằng Redis + Socket.IO + Push Notification.
> - **Có làm:** **Đánh giá uy tín chỉ giữa những người từng chung `Group`**.
> - **Bỏ:** Không làm tiêu chí/bộ lọc **Mic**.
> - **Không làm lúc này:** Không bật cron tự động đóng/xóa Zone hết hạn (giữ nguyên dữ liệu Zone để phục vụ demo và cho HR xem; tài liệu `CRONJOB_ZONE_CLEANUP.md` giữ ở trạng thái đề xuất).

---

## Tổng quan kiến trúc thay đổi

- **Tạo ứng dụng Web riêng (`WebApp/`):** React 19 + Vite + Tailwind CSS + React Router + TanStack Query + Socket.IO Client, **deploy độc lập lên Vercel** (tương tự `Dashboard/`), dùng chung `Backend/` REST API & WebSocket.
- **Kết nối từ `LandingPage/`:** Gắn nút *"Trải nghiệm Web App"* trên Navbar, Hero, CTA và thẻ `USER` trong [RecruiterAccess.tsx](file:///d:/TeamZoneVN/LandingPage/src/components/RecruiterAccess.tsx) (dùng biến môi trường `VITE_WEB_APP_URL`) để user và HR chuyển thẳng sang Web App chỉ với 1 click (vẫn giữ nút tải APK song song).
- **Thiết kế lại giao diện chuyên nghiệp cho Web (Desktop-first & Responsive):** Không bê nguyên layout mobile phóng to; thiết kế lại theo bố cục gaming hub hiện đại (Sidebar điều hướng + Sảnh Zone dạng lưới/bộ lọc trực quan + Khung Chat realtime/Thành viên dạng Split-view + Quick Match overlay), đồng bộ nhận diện thương hiệu (`#090D1A`, `#2563FF`, `#7C3AED`, `Chakra Petch` / `Russo One` hoặc font web dễ đọc cho UI).

| Hạng mục | Backend (`Backend/`) | Web App (`WebApp/` — mới, deploy Vercel) | Admin (`Dashboard/`) & `LandingPage/` |
| --- | --- | --- | --- |
| 0. Nền tảng Web App & Liên kết | Cập nhật `CORS_ORIGIN` cho domain Vercel của `WebApp` | Khung app, Auth (Login/Register/Forgot/Google), Layout chính, Toast/Alert, Socket provider | `LandingPage`: gắn link chuyển sang `WebApp` |
| 1. Rank/Role & Ảnh chứng minh Rank | Prisma (`Game`, `UserGameProfile`, `Zone`), `FilesController`, `UserGameProfilesModule`, `ZonesModule` | Sảnh Zone + Bộ lọc Rank/Role, Tạo Zone, Chi tiết Zone, Hồ sơ cá nhân & Hồ sơ Game (upload ảnh chứng minh Rank để người chơi tự xem và quyết định) | `Dashboard`: cấu hình Rank/Role cho Game |
| 2. Quick Match tự động | `QuickMatchModule` (mới), Redis queue, `ChatGateway`, Web Push / Socket | Thanh/Modal Quick Match chọn Game + Rank/Role + đếm giờ ghép đội, tự mở phòng Chat | — |
| 3. Uy tín theo `Group` | `TeammateReview`, kiểm tra cùng `GroupMember`, `LeaderboardService` | Chat nhóm + Panel thành viên + Đánh giá đồng đội theo tag uy tín, Bảng xếp hạng uy tín, Bạn bè & Thông báo | — |

*(Ghi chú: `Frontend/` Mobile giữ nguyên API tương thích ngược, có thể port UI các tính năng mới sang Mobile sau khi bản Web đã chạy ổn định.)*

---

## Phase 1: Hồ sơ Game (Rank/Role) & Ảnh chứng minh Rank (User tự quyết định)

### 1.1. Thay đổi Database (`Backend/prisma/schema.prisma`)
- **`Game`:**
  - `availableRanks String[] @default([])` — danh sách rank theo từng game do Admin cấu hình (VD: `["Đồng", "Bạc", "Vàng", "Bạch Kim", "Kim Cương", "Tinh Anh", "Cao Thủ"]`).
  - `availableRoles String[] @default([])` — danh sách vị trí chơi (VD: `["Top", "Rừng", "Mid", "AD", "SP"]`).
- **`UserGameProfile`:**
  - `ingameName String?`
  - `rank String?`
  - `roles String[] @default([])`
  - `proofImageUrl String?` — URL ảnh chụp màn hình hồ sơ trong game lưu trên Supabase Storage, hiển thị công khai để đồng đội/chủ phòng tự xem và quyết định có mời hay duyệt vào nhóm không *(không cần Admin duyệt)*.
- **`Zone`:**
  - `targetRank String?` — mức rank mong muốn khi tạo phòng.
  - `neededRoles String[] @default([])` — các vị trí đang thiếu.
  - *(Không thêm trường liên quan đến mic.)*

### 1.2. Backend API
- **`FilesController` (`Backend/src/files/files.controller.ts`):**
  - `POST /files/upload/rank-proof` (`@Roles('USER', 'ADMIN')`), tái sử dụng `FilesService.uploadFile(file, 'game-assets', 'rank-proofs')` với giới hạn 5MB.
- **`GamesModule` (`Backend/src/games/`):**
  - Cập nhật `CreateGameDto` / `UpdateGameDto` nhận `availableRanks` và `availableRoles`.
- **`UserGameProfilesModule` (`Backend/src/user-game-profiles/`):**
  - Mở rộng `CreateUserGameProfileDto` & `UpdateUserGameProfileDto` cho phép lưu `ingameName`, `rank`, `roles`, `proofImageUrl`.
  - `GET /user-game-profiles/user/:userId` (công khai) trả về `ingameName`, `rank`, `roles` và `proofImageUrl` để người chơi khác tự xem và đánh giá trước khi mời/duyệt.
- **`ZonesModule` (`Backend/src/zones/`):**
  - Mở rộng `CreateZoneDto`, `UpdateZoneDto`, `SearchZonesDto` hỗ trợ lọc theo `targetRank` và `role` (kiểm tra `neededRoles` có chứa role cần tìm).

### 1.3. Dashboard (`Dashboard/`)
- Cập nhật `GameManagement.tsx`: form nhập danh sách Rank và Role cho từng tựa game.

### 1.4. Mobile (`Frontend/`) & WebApp (`WebApp/`)
- `AddGameProfileScreen.tsx` & `ProfileScreen.tsx`: chọn Rank, đa chọn Role theo cấu hình của Game, nhập `ingameName`, chọn ảnh từ thư viện để upload lên `/files/upload/rank-proof`.
- `PublicProfileScreen.tsx` & `ZoneDetailsScreen.tsx`: hiển thị ảnh chứng minh Rank (nếu user đã upload) để chủ phòng/đồng đội tự xem trước khi mời hoặc duyệt yêu cầu.
- `CreateZoneScreen.tsx` & `DiscoverScreen.tsx`: cho phép chọn và lọc Zone theo Rank, Role.

---

## Phase 2: Quick Match tự động (Redis + Socket.IO + Push Notification)

### 2.1. Thay đổi Database (`Backend/prisma/schema.prisma`)
- **`QuickMatchQueue`** (model đã có sẵn, mở rộng thêm):
  - `rank String?`
  - `role String?`
  - `status` hoặc xóa bản ghi ngay khi đã ghép xong / hủy.
- **`DeviceToken`** (model mới để gửi Push Notification):
  - `id`, `userId`, `expoPushToken String @unique`, `platform Platform`, `updatedAt DateTime @updatedAt`.
- Tận dụng `NotificationType.QUICK_MATCH_FOUND` đã có sẵn trong enum.

### 2.2. Backend (`Backend/src/quick-match/` + `NotificationsModule`)
- Tạo `QuickMatchModule` và đăng ký vào `AppModule`:
  - `POST /quick-match/join`:
    - Validate user không đang nằm trong hàng đợi khác.
    - Lưu bản ghi vào `QuickMatchQueue` (PostgreSQL) và đẩy payload `{ userId, gameId, requiredPlayers, rank, role, joinedAt }` vào **Redis** (Sorted Set / List theo key `qm:queue:{gameId}:{requiredPlayers}`).
    - Chạy logic tìm người phù hợp trong Redis (dùng Redis lock theo key queue để tránh race condition khi nhiều request match cùng thời điểm).
  - `DELETE /quick-match/leave`: rút khỏi Redis queue và xóa khỏi `QuickMatchQueue`.
  - `GET /quick-match/status`: kiểm tra user có đang tìm trận hay không.
- **Logic ghép đội khi đủ `requiredPlayers`:**
  1. Tạo `Zone` (hoặc `Group` gắn với 1 `Zone` hệ thống có `status: FULL`) + tạo đủ `GroupMember` (chọn 1 người làm `LEADER`, còn lại `MEMBER`) trong transaction Prisma.
  2. Xóa các user đã ghép khỏi Redis queue và `QuickMatchQueue`.
  3. Tạo `Notification` (`type: QUICK_MATCH_FOUND`, `data: { groupId, zoneId, gameId }`) cho tất cả thành viên.
  4. Emit Socket.IO event `quickMatch:found` qua `ChatGateway` tới từng user đang mở app.
  5. Gửi **Expo Push Notification** tới `expoPushToken` của các user (phòng trường hợp user đang thu nhỏ app hoặc khóa màn hình).

### 2.3. Mobile (`Frontend/`)
- Cài `expo-notifications` và xin quyền thông báo sau khi đăng nhập, gửi `expoPushToken` về endpoint đăng ký token trên Backend.
- Xây dựng luồng Quick Match trên `HomeScreen` / `TeamZoneVNsScreen` (hoặc màn `QuickMatchScreen` riêng):
  - Chọn Game, số người (`2`, `3`, `5`), Rank/Role mong muốn $\rightarrow$ Bấm **"Tìm đội ngay"**.
  - Hiển thị trạng thái đang tìm (timer + nút Hủy).
  - Khi nhận event `quickMatch:found` hoặc chạm vào Push Notification $\rightarrow$ điều hướng thẳng vào `ChatRoomScreen` của `groupId` vừa tạo.

---

## Phase 3: Đánh giá uy tín chỉ giữa những người từng chung `Group`

### 3.1. Vấn đề cần thay thế
- Hiện tại `LeaderboardService` (`Backend/src/leaderboard/leaderboard.service.ts`) dựa vào `UserLike` — ai cũng có thể like bất kỳ ai mà chưa từng chơi chung, dễ bị spam và không phản ánh độ uy tín khi ghép đội.

### 3.2. Thay đổi Database (`Backend/prisma/schema.prisma`)
- Thêm enum `ReputationTag`:
  - `ACCURATE_RANK` (Đúng trình độ/Rank)
  - `GOOD_COMMUNICATION` (Giao tiếp tốt)
  - `PUNCTUAL` (Đúng giờ, không bùng kèo)
  - `FRIENDLY` (Thân thiện, không toxic)
  - `CARRY` (Gánh team / kỹ năng tốt)
- Thêm model `TeammateReview` (giữ hoặc tách riêng khỏi `UserLike` để không vỡ API cũ trong lúc chuyển tiếp):
  - `id String @id @default(uuid())`
  - `groupId String`
  - `reviewerId String`
  - `targetUserId String`
  - `tags ReputationTag[]`
  - `createdAt DateTime @default(now())`
  - `@@unique([groupId, reviewerId, targetUserId])` — mỗi cặp trong cùng 1 Group chỉ đánh giá nhau tối đa 1 lần.

### 3.3. Backend (`LeaderboardModule` / `GroupsModule`)
- Tạo endpoint `POST /groups/:groupId/reviews`:
  - Kiểm tra `reviewerId !== targetUserId`.
  - Kiểm tra **cả `reviewerId` và `targetUserId` đều là thành viên trong `GroupMember` của `groupId`**.
  - Kiểm tra hai user không chặn nhau (`UserBlock`).
  - Lưu `TeammateReview` và cộng điểm uy tín vào Redis Sorted Set (`LeaderboardRedisService`) theo tổng số lượt đánh giá hợp lệ (hoặc số tag uy tín nhận được).
- Endpoint `GET /users/:id/reputation`:
  - Trả về tổng số đồng đội đã từng đánh giá, tổng điểm uy tín và thống kê số lần nhận từng `ReputationTag`.
- Cập nhật `LeaderboardService.getLeaderboard` sử dụng điểm uy tín thực từ `TeammateReview` thay vì `UserLike` tự do.

### 3.4. Mobile (`Frontend/`)
- Trong `ChatRoomScreen.tsx` (modal danh sách thành viên) hoặc `PublicProfileScreen.tsx` (nếu từng chung ít nhất 1 `Group` chưa đánh giá): hiện nút **"Đánh giá đồng đội"** cho phép tick chọn 1–3 tag uy tín.
- Hiển thị thẻ uy tín (VD: *12 đánh giá từ đồng đội · Đúng giờ (9) · Thân thiện (11)*) trên `PublicProfileScreen.tsx` và `ZoneDetailsScreen.tsx`.

---

## Chính sách Zone (Không tự đóng / Không xóa tự động)

- **Không triển khai** cronjob tự đóng hoặc xóa Zone cũ trong giai đoạn hiện tại.
- Giữ nguyên [CRONJOB_ZONE_CLEANUP.md](file:///d:/TeamZoneVN/Backend/docs/CRONJOB_ZONE_CLEANUP.md) ở trạng thái tài liệu tham khảo cho tương lai khi vận hành production có lượng người dùng thật lớn.
- Mọi Zone seed sẵn và Zone tạo mẫu vẫn giữ trạng thái `OPEN`/`FULL` để HR và người đánh giá có thể vào xem đầy đủ dữ liệu ngay lập tức.

---

## Thứ tự triển khai & Kiểm tra (Đã chốt: Backend trọn vẹn $\rightarrow$ Dashboard & Mobile APK $\rightarrow$ WebApp cuối)

1. **Bước 1 — Backend Phase 1 (Schema, Seed, Rank/Role & Upload/Duyệt ảnh xác thực Rank):**
   - Cập nhật `Backend/prisma/schema.prisma` cho cả 3 Phase (hoặc theo từng Phase) + cập nhật `Backend/prisma/seed.ts`.
   - Hoàn thiện `GamesModule`, `FilesController`, `UserGameProfilesModule`, `ZonesModule` (filter Rank/Role).
   - Test API bằng `curl` + `npm run lint`, `npm run build`.
2. **Bước 2 — Backend Phase 2 (Quick Match tự động):**
   - Hoàn thiện `QuickMatchModule` (Redis queue + lock, Socket.IO `ChatGateway`, `DeviceToken` + Expo Push Notification).
   - Test API & luồng ghép đội bằng `curl` + Socket client / Jest.
3. **Bước 3 — Backend Phase 3 (Uy tín theo `Group` & Leaderboard):**
   - Hoàn thiện `TeammateReview` (ràng buộc chung `GroupMember`, chống spam) + cập nhật `LeaderboardService`.
   - Test API bằng `curl` + tổng kiểm thử `Backend` (`npm run lint`, `npm run build`, `npm run test`, `npm run test:e2e` nếu có).
4. **Bước 4 — Admin `Dashboard/`:**
   - Thêm cấu hình `availableRanks`/`availableRoles` trong `GameManagement`.
5. **Bước 5 — Mobile `Frontend/` & Build lại APK:**
   - Tích hợp 3 Phase mới vào Mobile (`AddGameProfileScreen`, `ProfileScreen`, `PublicProfileScreen`, `CreateZoneScreen`, `DiscoverScreen`, `QuickMatch`, `ChatRoomScreen` đánh giá đồng đội, `expo-notifications`).
   - Kiểm tra `npm run lint`, `npm test` và build lại file `.apk` phát hành mới.
6. **Bước 6 — `WebApp/` & `LandingPage/` (Cuối cùng):**
   - Thiết kế lại giao diện chuyên nghiệp cho `WebApp/`, kết nối đầy đủ API đã chốt, deploy Vercel và gắn link chuyển sang trên `LandingPage/` (kèm link tải APK mới).
   - **Google Login trên `WebApp/`:** Dùng **Google Identity Services (`@react-oauth/google`)** lấy `credential` (`idToken`) qua popup ngay trên trang và gọi `POST /auth/google` (dùng chung endpoint với Mobile, không redirect/reload trang, cấu hình `VITE_GOOGLE_CLIENT_ID` và thêm domain local + Vercel vào *Authorized JavaScript origins* trên Google Cloud Console).
