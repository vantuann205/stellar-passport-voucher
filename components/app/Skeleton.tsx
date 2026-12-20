export function Bone({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded-full bg-(--ink)/10 ${className}`} aria-hidden />;
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`kt-sticker rounded-[28px] bg-white p-6 ${className}`}>{children}</div>;
}

export function CampaignListSkeleton() {
  return (
    <ul className="mt-10 grid gap-5 md:grid-cols-2" aria-busy="true" aria-label="Loading campaigns">
      {[0, 1, 2, 3].map((item) => (
        <li key={item} className="kt-sticker rounded-[28px] bg-white p-6">
          <div className="flex justify-between gap-3">
            <div className="w-full">
              <Bone className="h-3 w-24" />
              <Bone className="mt-3 h-8 w-3/4 rounded-2xl" />
            </div>
            <Bone className="h-8 w-20 shrink-0" />
          </div>
          <Bone className="mt-4 h-4 w-full rounded-2xl" />
          <Bone className="mt-2 h-4 w-2/3 rounded-2xl" />
          <Bone className="mt-5 h-3 w-full rounded-full" />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Bone className="h-14 rounded-2xl" />
            <Bone className="h-14 rounded-2xl" />
            <Bone className="h-14 rounded-2xl" />
          </div>
          <Bone className="mt-5 h-12 w-full rounded-full" />
        </li>
      ))}
    </ul>
  );
}

export function ClaimSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading eligibility">
      <Bone className="h-3 w-28" />
      <Bone className="mt-4 h-14 w-4/5 max-w-xl rounded-2xl" />
      <Bone className="mt-4 h-5 w-full max-w-lg rounded-2xl" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <Bone className="h-6 w-40 rounded-2xl" />
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Bone className="h-16 rounded-2xl" />
            <Bone className="h-16 rounded-2xl" />
            <Bone className="h-16 rounded-2xl" />
            <Bone className="h-16 rounded-2xl" />
          </div>
          <Bone className="mt-4 h-14 w-full rounded-2xl" />
          <Bone className="mt-5 h-12 w-40 rounded-full" />
        </Card>
        <Card className="bg-(--lilac-soft)">
          <Bone className="h-6 w-24 rounded-2xl" />
          <Bone className="mt-4 h-4 w-full rounded-2xl" />
          <Bone className="mt-6 h-12 w-32 rounded-2xl" />
          <Bone className="mt-3 h-4 w-2/3 rounded-2xl" />
        </Card>
      </div>
    </div>
  );
}

export function WalletSkeleton() {
  return (
    <Card className="mt-8 max-w-2xl" aria-busy="true" aria-label="Loading wallet">
      <div className="flex justify-between gap-3">
        <Bone className="h-8 w-40 rounded-2xl" />
        <Bone className="h-8 w-28" />
      </div>
      <Bone className="mt-4 h-16 w-full rounded-2xl" />
      <Bone className="mt-5 h-14 w-48 rounded-2xl" />
      <Bone className="mt-3 h-4 w-56 rounded-2xl" />
      <div className="mt-5 flex gap-3">
        <Bone className="h-12 w-40 rounded-full" />
        <Bone className="h-12 w-36 rounded-full" />
      </div>
    </Card>
  );
}

export function RedeemSkeleton() {
  return (
    <ul className="mt-8 grid gap-4" aria-busy="true" aria-label="Loading vouchers">
      {[0, 1].map((item) => (
        <li key={item} className="kt-sticker flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-white p-5">
          <div className="w-full max-w-sm">
            <Bone className="h-3 w-24" />
            <Bone className="mt-3 h-8 w-48 rounded-2xl" />
            <Bone className="mt-3 h-7 w-32" />
          </div>
          <Bone className="h-12 w-28 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

export function ConnectSkeleton() {
  return (
    <div className="mt-8" aria-busy="true" aria-label="Loading wallets">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4].map((item) => (
          <li key={item} className="kt-sticker flex items-center gap-3 rounded-[24px] bg-white p-4">
            <Bone className="h-12 w-12 shrink-0 rounded-2xl" />
            <div className="w-full">
              <Bone className="h-5 w-32 rounded-2xl" />
              <Bone className="mt-2 h-3 w-24" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <Card className="mt-10 max-w-2xl" aria-busy="true" aria-label="Loading form">
      <Bone className="h-12 w-full rounded-2xl" />
      <Bone className="mt-4 h-12 w-full rounded-2xl" />
      <Bone className="mt-4 h-24 w-full rounded-2xl" />
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Bone className="h-12 rounded-2xl" />
        <Bone className="h-12 rounded-2xl" />
        <Bone className="h-12 rounded-2xl" />
      </div>
      <Bone className="mt-4 h-28 w-full rounded-[22px]" />
      <Bone className="mt-4 h-12 w-48 rounded-full" />
    </Card>
  );
}
