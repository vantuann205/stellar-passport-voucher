import { AppLink } from "@/components/AppLink";
import { Frame } from "@/components/app/Frame";

export default function NotFound() {
  return (
    <Frame>
      <div className="kt-sticker max-w-xl rounded-[28px] bg-(--butter) p-8">
        <p className="text-sm font-extrabold tracking-[0.14em] uppercase">404</p>
        <h1 className="kt-display mt-3 text-5xl leading-none">That page is not a drop.</h1>
        <p className="mt-4 text-lg font-medium">The voucher, wallet, or campaign you asked for is not on this site.</p>
        <AppLink href="/campaigns" className="kt-btn mt-6 inline-block rounded-full bg-(--ink) px-5 py-3 font-extrabold text-(--paper)">
          See campaigns
        </AppLink>
      </div>
    </Frame>
  );
}
