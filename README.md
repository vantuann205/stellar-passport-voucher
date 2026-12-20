# PassportPerks

Hackathon demo: dự án khóa USDC testnet trong escrow **Trustless Work**, builder đủ **điểm on-chain** thì claim voucher, redeem thì USDC vào ví. Ký bằng **Passkey Kit** (Windows Hello) hoặc ví Stellar (MetaMask Snap, Freighter, …).

**Stellar Passport API chưa gắn.** Điểm hiện tại là proxy từ Horizon (payment, trustline USDC, XLM). Hướng tiếp theo: đọc stamp/points Passport thật rồi mới mở cổng claim.

Ví Passkey là smart wallet Soroban trên testnet. Chiến dịch, phiếu voucher và lịch sử giải ngân nằm trong Neon; ngân sách USDC nằm on-chain trong escrow.

## Cách dùng

1. Mở trang chủ để xem luồng khóa ngân sách và giải ngân.
2. **Create passkey wallet** để Passkey Kit triển khai smart wallet Soroban trên testnet. Windows Hello hỏi PIN nếu máy không có vân tay hay Face ID. Không có ví demo thay thế.
3. Vào **Campaigns**. Cổng mặc định 20+. Ví `G…` lấy điểm Horizon (0–100). Ví Passkey `C…` đang được gán 45.
4. **Claim** ký ví; escrow vẫn khóa. **Redeem** mở milestone Trustless Work rồi trả USDC vào đúng ví đã claim.
5. **Fund a campaign** khóa `giá × số suất` USDC từ ví đang connect vào escrow Trustless Work. Ví không đủ USDC thì drop không được tạo.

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

- Testnet only.
- Điểm không phải Stellar Passport: `G…` = 25 + tuổi (≥1 ngày, đang dùng `last_modified_time`) + payment + trustline USDC + XLM ≥ 2. Passkey `C…` = 45 cố định.
- GitHub / badge trên landing là hướng sản phẩm, **chưa kiểm tra lúc claim**.
- Trustless Work **có** khóa và release USDC on-chain. Phiếu voucher là hàng Neon, không phải NFT.
