import { BrandMark } from "@/components/brand-mark";
import { CompleteProfileForm } from "@/components/complete-profile-form";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full flex-col bg-surface">
      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center px-4 md:h-[68px] md:px-6">
        <BrandMark />
      </header>
      <div className="flex flex-1 justify-center px-4 pb-16 pt-6 md:pt-12">
        <div className="w-full max-w-[480px]">
          <CompleteProfileForm />
        </div>
      </div>
    </div>
  );
}
