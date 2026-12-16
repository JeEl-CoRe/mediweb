import type { Metadata } from "next";
import { Cormorant, Lato, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
});

const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const splineSansMono = Spline_Sans_Mono({
  variable: "--font-spline-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "MediWeb HMC — Connected Hospital Care",
  description:
    "Role-isolated hospital management platform connecting patients, doctors, receptionists, and pharmacies across a 30 km hospital network.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${cormorant.variable} ${lato.variable} ${splineSansMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="relative min-h-full flex flex-col bg-soft-ice text-copy-primary font-sans selection:bg-[#E6F4F1] selection:text-[#003732]">
        {/* Ambient Soft Ice & Mint Mesh Canvas behind clear glass */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-[#F0F9FF] via-[#E6F4F1] to-[#E7F2FF]"
        >
          <div className="absolute -top-24 left-1/5 h-[520px] w-[520px] rounded-full bg-[#0D9488]/20 blur-3xl" />
          <div className="absolute top-1/3 right-[-6%] h-[480px] w-[480px] rounded-full bg-[#0284C7]/18 blur-3xl" />
          <div className="absolute -bottom-24 left-1/3 h-[560px] w-[560px] rounded-full bg-[#10B981]/20 blur-3xl" />
        </div>
        {children}
      </body>
    </html>
  );
}
