# PassportPerks

Nền tảng voucher on-chain cho builder đã được xác minh trên **Stellar Passport**. Dự án phát hành chiến dịch, khóa ngân sách trong ký quỹ kiểu **Trustless Work**, và builder nhận hoặc đổi voucher bằng **Passkey Kit** (vân tay, Face ID hoặc PIN) mà không cần ví extension hay seed phrase.

Bản demo này chạy trọn luồng trên trình duyệt: tạo ví passkey, kiểm tra điểm Passport, claim, redeem một lần, và giải ngân đúng giá trị voucher. Số dư nằm trong `localStorage` của máy bạn cho đến khi nối SDK mainnet.

## Cách dùng

1. Mở trang chủ để xem luồng khóa ngân sách và giải ngân.
2. **Create passkey** để mở ví thông minh. Nếu máy không có authenticator, app mở ví demo và ghi rõ điều đó.
3. Vào **Campaigns**. Soroban Sprint và Horizon Drop đủ điều kiện với hồ sơ demo (72 điểm, GitHub đã xác minh, badge Hackathon builder). Meridian cần 80 điểm nên sẽ bị từ chối.
4. Bấm **Preview a fresh wallet** trên trang claim để xem ví mới (12 điểm) bị chặn.
5. **Redeem** đánh dấu voucher đã dùng và cộng USDC vào ví. Bấm lần nữa sẽ bị từ chối.
6. **Fund a campaign** để tự đặt điều kiện và xem khoản ký quỹ = giá trị × số lượng.

## Chạy local

Cần Node.js 20.9 trở lên.

```bash
npm install
npm run dev
```

Dev server lắng nghe cổng `4317`.

```bash
npm run build
npm start
```

Không cần biến môi trường cho bản demo.

## Bố cục

Giao diện giữ nhịp landing của template Next.js (hero, demo tương tác, bộ chọn tài sản, escrow pot, phone tour, sticker, bảng giá, FAQ). Toàn bộ nội dung, liên kết và luồng sản phẩm là PassportPerks.

```text
app/                     trang chủ, campaigns, claim, wallet, redeem
components/perks/        landing
components/app/          luồng issuer và builder
lib/rules.ts             cổng Passport
lib/passkey.ts           passkey hoặc ví demo
lib/store.ts             chiến dịch, voucher, escrow trên trình duyệt
```

## Giới hạn demo

Passkey Kit và Trustless Work chưa được gọi bằng khóa mainnet. Hợp đồng ví (`C…`) và escrow id dùng đúng dạng định danh để thay adapter sau. Phí mạng được mô tả là do relayer tài trợ.
