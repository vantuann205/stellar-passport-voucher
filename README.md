# PassportPerks

Nền tảng voucher on-chain cho builder đã được xác minh trên **Stellar Passport**. Dự án phát hành chiến dịch, khóa ngân sách trong ký quỹ kiểu **Trustless Work**, và builder nhận hoặc đổi voucher bằng **Passkey Kit** (vân tay, Face ID hoặc PIN) mà không cần ví extension hay seed phrase.

Ví là smart wallet Soroban trên testnet, triển khai bằng Passkey Kit. Chiến dịch, voucher và số dư giải ngân nằm trong Neon.

## Cách dùng

1. Mở trang chủ để xem luồng khóa ngân sách và giải ngân.
2. **Create passkey wallet** để Passkey Kit triển khai smart wallet Soroban trên testnet. Windows Hello hỏi PIN nếu máy không có vân tay hay Face ID. Không có ví demo thay thế.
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

Cần `DATABASE_URL` và `RELAYER_API_KEY` trong `.env.local`. Relayer testnet trả phí triển khai ví.

## Bố cục

Giao diện giữ nhịp landing của template Next.js (hero, demo tương tác, bộ chọn tài sản, escrow pot, phone tour, sticker, bảng giá, FAQ). Toàn bộ nội dung, liên kết và luồng sản phẩm là PassportPerks.

```text
app/                     trang chủ, campaigns, claim, wallet, redeem
components/perks/        landing
components/app/          luồng issuer và builder
lib/rules.ts             cổng Passport
lib/passkey.ts           Passkey Kit: tạo và mở smart wallet
lib/passkey-server.ts    gửi giao dịch qua relayer testnet
lib/store.ts             chiến dịch, voucher, escrow trên trình duyệt
```

## Giới hạn demo

Ví được Passkey Kit triển khai trên Stellar testnet. Mã hợp đồng là địa chỉ Soroban thật, ký bằng passkey của máy. Trustless Work vẫn chưa giữ USDC on-chain; ngân sách chiến dịch nằm trong Neon.
